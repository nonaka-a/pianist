// --- オーディオ・Web MIDI・ピアノ合成エンジン・パーカッション ---

function decodeAudioDataPromise(arrayBuffer) {
    return new Promise((resolve, reject) => {
        audioCtx.decodeAudioData(arrayBuffer, resolve, (err) => {
            reject(err);
        });
    });
}

const MAX_CACHED_INSTRUMENTS = 3;
const instrumentCacheOrder = [];

async function preloadPianoSounds(instrument = currentInstrument) {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    if (instrumentCache[instrument]) {
        const idx = instrumentCacheOrder.indexOf(instrument);
        if (idx !== -1) instrumentCacheOrder.splice(idx, 1);
        instrumentCacheOrder.push(instrument);
        audioBuffers = instrumentCache[instrument];
        currentInstrument = instrument;
        isAudioLoaded = true;
        updateStatusText(hasMidiInputs);
        return;
    }
    statusDiv.textContent = "音源をロード中 (0%)...";

    const buffers = {};
    const notesToLoad = [];
    for (let n = PIANO_MIN_NOTE; n <= PIANO_MAX_NOTE; n++) {
        notesToLoad.push(n);
    }

    let loadedCount = 0;
    const totalCount = notesToLoad.length;
    const chunkSize = 6; // Androidタブレットでのデコード負荷を抑えつつ並列フェッチ

    for (let i = 0; i < totalCount; i += chunkSize) {
        const chunk = notesToLoad.slice(i, i + chunkSize);
        await Promise.all(chunk.map(async (note) => {
            try {
                const keyName = noteToKeyName(note);
                const url = `https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/${instrument}-mp3/${keyName}.mp3`;
                const response = await fetch(url);
                const arrayBuffer = await response.arrayBuffer();
                const audioBuffer = await decodeAudioDataPromise(arrayBuffer);
                buffers[note] = audioBuffer;
            } catch (e) {
                console.error(`Failed to load note ${note}:`, e);
            }
            loadedCount++;
            statusDiv.textContent = `音源をロード中 (${Math.round(loadedCount / totalCount * 100)}%)...`;
        }));
    }

    instrumentCache[instrument] = buffers;
    instrumentCacheOrder.push(instrument);
    while (instrumentCacheOrder.length > MAX_CACHED_INSTRUMENTS) {
        const oldest = instrumentCacheOrder.shift();
        if (oldest && oldest !== instrument) {
            delete instrumentCache[oldest];
        }
    }
    audioBuffers = buffers;
    currentInstrument = instrument;
    isAudioLoaded = true;
    updateStatusText(hasMidiInputs);
}

function updateStatusText(hasInputs) {
    hasMidiInputs = hasInputs;
    if (!isAudioLoaded) return;
    let statusText = hasInputs ? "MIDI準備完了" : "MIDIキーボード未接続 (PCキー/画面再生可能)";
    if (midiOutput) {
        statusText += ` (出力先: ${midiOutput.name})`;
    } else {
        statusText += " (PC本体からピアノ音を出力)";
    }
    statusDiv.textContent = statusText;
}

function onMIDISuccess(midiAccess) {
    const inputs = midiAccess.inputs.values();
    let hasInputs = false;
    for (let input of inputs) {
        input.onmidimessage = handleMIDIMessage;
        hasInputs = true;
    }

    const outputs = midiAccess.outputs.values();
    midiOutput = outputs.next().value || null;

    updateStatusText(hasInputs);
}

function onMIDIFailure() {
    updateStatusText(false);
}

// --- MIDI メッセージ受信処理 ---
function handleMIDIMessage(event) {
    const command = event.data[0] & 0xf0;
    const note = event.data[1];
    const velocity = event.data[2];

    if (command === 0x90 && velocity > 0) {
        inputNoteOn(note, velocity);
    }
    else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
        inputNoteOff(note);
    }
}

function allNotesOffEx() {
    if (midiOutput) {
        for (let n = PIANO_MIN_NOTE; n <= PIANO_MAX_NOTE; n++) {
            midiOutput.send([0x80, n, 0]);
        }
    }
}

// --- パーカッション（リズムゲーム演奏中のみ、WebAudio合成） ---
let percussionTimer = null;
let percussionNextStep = 0;
let percussionSources = [];
let percussionNoiseBuffer = null;

function startPercussionScheduler() {
    stopPercussionScheduler();
    if (!percussionEnabled || !isPlaying || isPaused || currentMode !== 'rhythm') return;
    const grid = recordedEvents.beatGrid;
    if (!grid || grid.length === 0) return;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const nowChart = currentChartTimeMs();
    percussionNextStep = grid.findIndex(step => step.time > nowChart + 30);
    if (percussionNextStep < 0) return;
    schedulePercussionAhead();
    percussionTimer = setInterval(schedulePercussionAhead, 100);
}

function stopPercussionScheduler() {
    if (percussionTimer !== null) {
        clearInterval(percussionTimer);
        percussionTimer = null;
    }
    percussionSources.forEach(node => {
        try { node.stop(); } catch (e) { /* 終了済み */ }
        try { node.disconnect(); } catch (e) { /* 終了済み */ }
    });
    percussionSources = [];
}

function schedulePercussionAhead() {
    if (!percussionEnabled || !isPlaying || isPaused || currentMode !== 'rhythm') {
        stopPercussionScheduler();
        return;
    }
    const grid = recordedEvents.beatGrid;
    if (!grid) { stopPercussionScheduler(); return; }
    const horizonChart = currentChartTimeMs() + 350 * playbackSpeed;
    while (percussionNextStep < grid.length && grid[percussionNextStep].time <= horizonChart) {
        const step = grid[percussionNextStep];
        // 譜面時刻 -> 実時刻 -> AudioContext時刻
        const targetPerf = playStartTime + step.time / playbackSpeed;
        const delaySec = (targetPerf - performance.now()) / 1000;
        if (delaySec > -0.05) {
            playPercussionStep(step, audioCtx.currentTime + Math.max(0, delaySec));
        }
        percussionNextStep++;
    }
    if (percussionNextStep >= grid.length) stopPercussionScheduler();
}

function getPercussionNoiseBuffer() {
    if (!percussionNoiseBuffer) {
        const len = Math.floor(audioCtx.sampleRate * 0.5);
        percussionNoiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const data = percussionNoiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return percussionNoiseBuffer;
}

function playPercussionKick(when, velocity) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, when);
    osc.frequency.exponentialRampToValueAtTime(48, when + 0.11);
    gain.gain.setValueAtTime(velocity, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(when);
    osc.stop(when + 0.18);
    percussionSources.push(osc);
}

function playPercussionNoise(when, velocity, filterType, frequency, duration) {
    const source = audioCtx.createBufferSource();
    source.buffer = getPercussionNoiseBuffer();
    const filter = audioCtx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(velocity, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    source.start(when, Math.random() * 0.2);
    source.stop(when + duration + 0.02);
    percussionSources.push(source);
}

// 8分音符ステップごとのシンプルな基本ビート（音量は控えめ）
function playPercussionStep(step, when) {
    const i = step.stepInBar;
    const n = step.stepsPerBar;
    // ハイハット: 全ステップ。拍の頭を少し強く、裏拍は弱く
    playPercussionNoise(when, i % 2 === 0 ? 0.045 : 0.025, 'highpass', 7000, 0.05);
    if (n === 8) { // 4/4
        if (i === 0 || i === 4) playPercussionKick(when, 0.20);
        if (i === 2 || i === 6) playPercussionNoise(when, 0.11, 'bandpass', 1800, 0.12);
    } else if (n === 6 && step.denominator === 4) { // 3/4: 頭にキック、2・3拍目に弱めスネア（ワルツ）
        if (i === 0) playPercussionKick(when, 0.18);
        if (i === 2 || i === 4) playPercussionNoise(when, 0.06, 'bandpass', 1800, 0.10);
    } else if (n === 6) { // 6/8: 頭にキック、後半頭にスネア
        if (i === 0) playPercussionKick(when, 0.18);
        if (i === 3) playPercussionNoise(when, 0.07, 'bandpass', 1800, 0.10);
    } else if (n === 3) { // 3/8: 小節頭にキックのみ（エリーゼ等）
        if (i === 0) playPercussionKick(when, 0.16);
    } else if (n === 4) { // 2/4
        if (i === 0) playPercussionKick(when, 0.19);
        if (i === 2) playPercussionNoise(when, 0.10, 'bandpass', 1800, 0.12);
    } else {
        if (i === 0) playPercussionKick(when, 0.18);
        if (i === Math.floor(n / 2)) playPercussionNoise(when, 0.09, 'bandpass', 1800, 0.12);
    }
    // 終了済みノードを溜め込まない
    if (percussionSources.length > 64) percussionSources.splice(0, percussionSources.length - 64);
}

// --- 新・高品位アコースティックピアノ合成エンジン (ユニゾン・動的フィルター・アタックノイズ) ---
// 外部ファイルを一切使わず、ブラウザの計算だけで「太く硬いアタック」と「まろやかなグランドピアノの響き」を完全に両立させます。
let noiseBuffer = null;
function getNoiseBuffer(audioCtx) {
    if (noiseBuffer) return noiseBuffer;
    const bufferSize = audioCtx.sampleRate * 0.1; // 0.1秒分
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
    return noiseBuffer;
}

function playInternalPianoTone(note, velocity = 0.6, durationMs = 0) {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    let overlapCount = 0;
    if (activeOscillators.has(note)) {
        overlapCount = activeOscillators.get(note).count || 1;
        stopInternalPianoTone(note, true);
    }

    const now = audioCtx.currentTime;
    const nodes = [];

    if (audioBuffers[note]) {
        // サンプリング音源の再生
        const bufferSource = audioCtx.createBufferSource();
        bufferSource.buffer = audioBuffers[note];

        const masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(velocity, now);
        if (durationMs > 250) {
            // サンプルの減衰を補って、音符の終わりまで音量を保つ
            const sustainSec = Math.min(durationMs / 1000, 6);
            masterGain.gain.exponentialRampToValueAtTime(velocity * 3.2, now + sustainSec);
        }

        bufferSource.connect(masterGain);
        masterGain.connect(audioCtx.destination);

        if (durationMs > 250 && bufferSource.buffer.duration > 1.5) {
            // サンプルの後半をループして、音切りまで鳴り続けるようにする
            bufferSource.loop = true;
            bufferSource.loopStart = 0.9;
            bufferSource.loopEnd = Math.min(2.1, bufferSource.buffer.duration - 0.1);
        }
        bufferSource.start(now);
        nodes.push(bufferSource, masterGain);

        activeOscillators.set(note, { masterGain, nodes, isSample: true, count: overlapCount + 1 });
    } else {
        // 高品質シンセサイザーのフォールバック
        const baseFreq = Math.pow(2, (note - 69) / 12) * 440;

        // マスターゲイン設定
        const masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(0, now);
        masterGain.gain.linearRampToValueAtTime(velocity * 0.45, now + 0.005); // 高速アタック
        if (durationMs > 350) {
            const sustainSec = Math.min(durationMs / 1000, 6);
            masterGain.gain.exponentialRampToValueAtTime(velocity * 0.30, now + 0.5);
            masterGain.gain.exponentialRampToValueAtTime(velocity * 0.16, now + sustainSec);
            masterGain.gain.exponentialRampToValueAtTime(0.0001, now + sustainSec + 2.5);
        } else {
            masterGain.gain.exponentialRampToValueAtTime(velocity * 0.15, now + 0.5); // 減衰
            masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 5.5);
        }
        masterGain.connect(audioCtx.destination);
        nodes.push(masterGain);

        // 動的ローパスフィルター (アタック直後の明るさの減衰をシミュレート)
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        const startCutoff = Math.min(10000, baseFreq * 8);
        const endCutoff = Math.max(150, baseFreq * 1.5);
        filter.frequency.setValueAtTime(startCutoff, now);
        filter.frequency.exponentialRampToValueAtTime(endCutoff, now + 0.4);
        filter.Q.setValueAtTime(1.0, now);
        filter.connect(masterGain);
        nodes.push(filter);

        // 複弦（ユニゾン）効果を再現するオシレーター構成
        const oscConfigs = [
            { type: 'triangle', detune: 0, vol: 0.35, freqMul: 1.0 },
            { type: 'sine', detune: -4, vol: 0.35, freqMul: 1.0 },
            { type: 'sine', detune: +4, vol: 0.35, freqMul: 1.0 }
        ];

        // 低・中音域には高次倍音をブレンドしてふくよかさを出す
        if (note < 70) {
            oscConfigs.push({ type: 'sine', detune: 2, vol: 0.15, freqMul: 2.0 });
            oscConfigs.push({ type: 'sine', detune: -2, vol: 0.08, freqMul: 3.0 });
        } else {
            oscConfigs.push({ type: 'sine', detune: 0, vol: 0.1, freqMul: 2.0 });
        }

        oscConfigs.forEach(cfg => {
            const osc = audioCtx.createOscillator();
            const oscGain = audioCtx.createGain();

            osc.type = cfg.type;
            osc.frequency.setValueAtTime(baseFreq * cfg.freqMul, now);
            osc.detune.setValueAtTime(cfg.detune, now);

            oscGain.gain.setValueAtTime(cfg.vol, now);

            // 倍音やデチューン成分は早めに減衰させ、自然に基音が残るようにする
            if (cfg.freqMul > 1.0 || Math.abs(cfg.detune) > 0) {
                oscGain.gain.exponentialRampToValueAtTime(cfg.vol * 0.1, now + 0.5);
                oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.0);
            } else {
                oscGain.gain.exponentialRampToValueAtTime(cfg.vol * 0.2, now + 0.8);
                oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 5.0);
            }

            osc.connect(oscGain);
            oscGain.connect(filter);
            osc.start(now);
            osc.stop(now + 5.5);
            nodes.push(osc, oscGain);
        });

        // 木製ハンマーが弦を叩く「コトッ」というアタック音（ホワイトノイズのバンドパス処理）
        try {
            const nBuffer = getNoiseBuffer(audioCtx);
            const noiseSource = audioCtx.createBufferSource();
            noiseSource.buffer = nBuffer;

            const noiseFilter = audioCtx.createBiquadFilter();
            noiseFilter.type = 'bandpass';
            // キー周波数に少し追従させつつ、中低域を狙う
            const noiseFreq = Math.min(800, Math.max(200, baseFreq * 0.8));
            noiseFilter.frequency.setValueAtTime(noiseFreq, now);
            noiseFilter.Q.setValueAtTime(4.0, now);

            const noiseGain = audioCtx.createGain();
            noiseGain.gain.setValueAtTime(velocity * 0.35, now);
            noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025); // 25msで急減衰

            noiseSource.connect(noiseFilter);
            noiseFilter.connect(noiseGain);
            // アタックノイズは元のダイナミックなフィルターを通さず、直接masterGainに接続
            noiseGain.connect(masterGain);

            noiseSource.start(now);
            nodes.push(noiseSource, noiseFilter, noiseGain);
        } catch (e) {
            console.error("Noise synthesis failed", e);
        }

        activeOscillators.set(note, { masterGain, nodes, isSample: false, count: overlapCount + 1 });
    }
}

function stopInternalPianoTone(note, force = false) {
    const tone = activeOscillators.get(note);
    if (tone && !force && tone.count > 1) {
        tone.count--;
        return;
    }
    if (tone) {
        const now = audioCtx.currentTime;
        try {
            tone.masterGain.gain.cancelScheduledValues(now);
            tone.masterGain.gain.setValueAtTime(tone.masterGain.gain.value, now);

            const timeConstant = tone.isSample ? (force ? 0.04 : 0.18) : (force ? 0.02 : 0.045);
            const stopDelay = tone.isSample ? (force ? 180 : 800) : (force ? 90 : 200);

            tone.masterGain.gain.setTargetAtTime(0, now, timeConstant);

            setTimeout(() => {
                tone.nodes.forEach(node => {
                    try { node.stop(); } catch (e) { }
                    try { node.disconnect(); } catch (e) { }
                });
            }, stopDelay);
        } catch (e) { }
        activeOscillators.delete(note);
    }
}

function stopAllInternalTones() {
    activeOscillators.forEach((tone, note) => {
        tone.nodes.forEach(node => {
            try { node.stop(); } catch (e) { }
            try { node.disconnect(); } catch (e) { }
        });
    });
    activeOscillators.clear();
}
