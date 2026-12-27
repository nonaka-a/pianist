// --- 1. 定数・状態管理 ---
const canvas = document.getElementById('piano-roll');
const ctx = canvas.getContext('2d');
const container = document.getElementById('canvas-container');

// 表示鍵盤: 基本は61鍵（C2〜C7）。譜面が範囲を超えたらその曲だけ広げる
const PIANO_MIN_NOTE = 21; // A0（入力・録音の有効範囲）
const PIANO_MAX_NOTE = 108; // C8
const BASE_START_NOTE = 36; // C2
const BASE_END_NOTE = 96;   // C7
const SPLIT_NOTE = 60;

const COLOR_MAP = {
    orange: { base: '#ffad54', dark: '#d9761c', light: '#ffe6c2' },
    cyan: { base: '#57d1f2', dark: '#1e96bd', light: '#d6f6ff' },
    green: { base: '#78dc8c', dark: '#37a354', light: '#dcfbe2' },
    red: { base: '#ff7d88', dark: '#cf4655', light: '#ffd9dd' },
    purple: { base: '#c48cf7', dark: '#884ec2', light: '#efe0ff' },
    yellow: { base: '#ffe261', dark: '#cca51b', light: '#fff6c7' }
};

let KEYBOARD_HEIGHT = 140;
let ROLL_HEIGHT = canvas.height - KEYBOARD_HEIGHT;
let TIME_WINDOW = 3000;

function isBlackKeyByNote(note) {
    return [1, 3, 6, 8, 10].includes(note % 12);
}

let noteLayout = [];
let noteLayoutByNote = new Map();
let noteGeometryCache = new Map();
let whiteKeyCount = 0;
let displayStartNote = BASE_START_NOTE;
let displayEndNote = BASE_END_NOTE;

// 静的描画キャッシュ（毎フレームの負荷を抑えるためオフスクリーン化）
const rollBgCanvas = document.createElement('canvas');
const rollBgCtx = rollBgCanvas.getContext('2d');
const whiteKeysBgCanvas = document.createElement('canvas');
const whiteKeysBgCtx = whiteKeysBgCanvas.getContext('2d');
const blackKeysBgCanvas = document.createElement('canvas');
const blackKeysBgCtx = blackKeysBgCanvas.getContext('2d');

// 背景の微小な浮遊光粒（超軽量・12個固定）
const dustParticles = [];
// リズムゲーム判定時の軽量エフェクト（上限24個）
const hitEffects = [];
const MAX_HIT_EFFECTS = 24;

function initDustParticles() {
    dustParticles.length = 0;
    const w = canvas.width || 800;
    const h = ROLL_HEIGHT || 400;
    for (let i = 0; i < 12; i++) {
        dustParticles.push({
            x: Math.random() * w,
            y: Math.random() * h,
            size: 1.2 + Math.random() * 1.4,
            speed: 0.008 + Math.random() * 0.012,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.08 + Math.random() * 0.14
        });
    }
}

function fillRoundRect(targetCtx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    if (typeof targetCtx.roundRect === 'function') {
        targetCtx.beginPath();
        targetCtx.roundRect(x, y, w, h, radius);
        targetCtx.fill();
        return;
    }
    targetCtx.beginPath();
    targetCtx.moveTo(x + radius, y);
    targetCtx.lineTo(x + w - radius, y);
    targetCtx.quadraticCurveTo(x + w, y, x + w, y + radius);
    targetCtx.lineTo(x + w, y + h - radius);
    targetCtx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    targetCtx.lineTo(x + radius, y + h);
    targetCtx.quadraticCurveTo(x, y + h, x, y + h - radius);
    targetCtx.lineTo(x, y + radius);
    targetCtx.quadraticCurveTo(x, y, x + radius, y);
    targetCtx.closePath();
    targetCtx.fill();
}

function rebuildStaticCaches() {
    const w = canvas.width;
    const h = canvas.height;
    if (w <= 0 || h <= 0 || whiteKeyCount === 0) return;

    const rh = Math.max(1, ROLL_HEIGHT);
    const kh = Math.max(1, KEYBOARD_HEIGHT);
    const whiteKeyWidth = w / whiteKeyCount;

    // 鍵盤座標の事前計算
    noteGeometryCache.clear();
    for (let i = 0; i < noteLayout.length; i++) {
        const item = noteLayout[i];
        if (!item.isBlack) {
            noteGeometryCache.set(item.note, {
                x: item.whiteIndex * whiteKeyWidth,
                w: whiteKeyWidth,
                isBlack: false
            });
        } else {
            const prevWhiteItem = noteLayoutByNote.get(item.note - 1);
            const prevX = prevWhiteItem ? prevWhiteItem.whiteIndex * whiteKeyWidth : 0;
            const blackWidth = whiteKeyWidth * 0.62;
            noteGeometryCache.set(item.note, {
                x: (prevX + whiteKeyWidth) - (blackWidth / 2),
                w: blackWidth,
                isBlack: true
            });
        }
    }

    // 1. ロール背景（夜空ブルー〜ラベンダー〜ローズ〜ピーチアンバーの優しいグラデーション）
    rollBgCanvas.width = w;
    rollBgCanvas.height = rh;

    const bgGrad = rollBgCtx.createLinearGradient(0, 0, 0, rh);
    bgGrad.addColorStop(0, '#27325c');
    bgGrad.addColorStop(0.42, '#433a6b');
    bgGrad.addColorStop(0.76, '#6e4c63');
    bgGrad.addColorStop(1, '#8c6352');
    rollBgCtx.fillStyle = bgGrad;
    rollBgCtx.fillRect(0, 0, w, rh);

    // 判定ライン中央付近から広がる柔らかなピーチゴールドの光だまり
    const glowRadius = Math.max(w, rh) * 0.65;
    const glowGrad = rollBgCtx.createRadialGradient(w * 0.5, rh * 0.96, 12, w * 0.5, rh * 0.96, glowRadius);
    glowGrad.addColorStop(0, 'rgba(255, 224, 170, 0.28)');
    glowGrad.addColorStop(0.48, 'rgba(255, 190, 160, 0.10)');
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    rollBgCtx.fillStyle = glowGrad;
    rollBgCtx.fillRect(0, 0, w, rh);

    // 左上から斜めに差す優しい光帯（事前描画なので毎フレーム負荷ゼロ）
    const beams = [
        { xTop: w * 0.05, wTop: w * 0.15, xBot: w * 0.23, wBot: w * 0.27, alpha: 0.055 },
        { xTop: w * 0.34, wTop: w * 0.10, xBot: w * 0.52, wBot: w * 0.21, alpha: 0.044 },
        { xTop: w * 0.68, wTop: w * 0.12, xBot: w * 0.80, wBot: w * 0.19, alpha: 0.036 }
    ];
    for (let i = 0; i < beams.length; i++) {
        const b = beams[i];
        rollBgCtx.fillStyle = `rgba(255, 244, 214, ${b.alpha})`;
        rollBgCtx.beginPath();
        rollBgCtx.moveTo(b.xTop, 0);
        rollBgCtx.lineTo(b.xTop + b.wTop, 0);
        rollBgCtx.lineTo(b.xBot + b.wBot, rh);
        rollBgCtx.lineTo(b.xBot, rh);
        rollBgCtx.closePath();
        rollBgCtx.fill();
    }

    // 黒鍵レーン（重くならないよう薄めのラベンダー陰）
    rollBgCtx.fillStyle = 'rgba(18, 16, 36, 0.16)';
    for (let i = 0; i < noteLayout.length; i++) {
        const item = noteLayout[i];
        if (!item.isBlack) continue;
        const geom = noteGeometryCache.get(item.note);
        rollBgCtx.fillRect(geom.x, 0, geom.w, rh);
    }

    // 白鍵ガイド線（下に行くほど繊細に浮かぶ縦グラデーション）
    const normalLineGrad = rollBgCtx.createLinearGradient(0, 0, 0, rh);
    normalLineGrad.addColorStop(0, 'rgba(255, 248, 255, 0)');
    normalLineGrad.addColorStop(0.35, 'rgba(255, 248, 255, 0.06)');
    normalLineGrad.addColorStop(1, 'rgba(255, 248, 255, 0.13)');

    const cLineGrad = rollBgCtx.createLinearGradient(0, 0, 0, rh);
    cLineGrad.addColorStop(0, 'rgba(255, 228, 150, 0.04)');
    cLineGrad.addColorStop(0.3, 'rgba(255, 228, 150, 0.18)');
    cLineGrad.addColorStop(1, 'rgba(255, 228, 150, 0.34)');

    rollBgCtx.lineWidth = 1;
    for (let i = 0; i < noteLayout.length; i++) {
        const item = noteLayout[i];
        if (item.isBlack) continue;
        const geom = noteGeometryCache.get(item.note);
        const x = Math.round(geom.x) + 0.5;
        rollBgCtx.strokeStyle = (item.note % 12 === 0) ? cLineGrad : normalLineGrad;
        rollBgCtx.beginPath();
        rollBgCtx.moveTo(x, 0);
        rollBgCtx.lineTo(x, rh);
        rollBgCtx.stroke();
    }

    // 判定ライン直上の薄い光帯
    const lineGlowH = Math.min(48, rh * 0.14);
    const lineGlow = rollBgCtx.createLinearGradient(0, rh - lineGlowH, 0, rh);
    lineGlow.addColorStop(0, 'rgba(255, 232, 168, 0)');
    lineGlow.addColorStop(1, 'rgba(255, 232, 168, 0.28)');
    rollBgCtx.fillStyle = lineGlow;
    rollBgCtx.fillRect(0, rh - lineGlowH, w, lineGlowH);

    // 判定ライン本体（パステルゴールド＋白芯）
    rollBgCtx.fillStyle = '#ffe394';
    rollBgCtx.fillRect(0, rh - 3, w, 3);
    rollBgCtx.fillStyle = 'rgba(255, 252, 240, 0.85)';
    rollBgCtx.fillRect(0, rh - 2, w, 1.5);

    // 2. 白鍵オフスクリーン（明るいミルクアイボリー＋落ち影）
    whiteKeysBgCanvas.width = w;
    whiteKeysBgCanvas.height = kh;
    whiteKeysBgCtx.fillStyle = '#221f30';
    whiteKeysBgCtx.fillRect(0, 0, w, kh);

    const whiteGrad = whiteKeysBgCtx.createLinearGradient(0, 0, 0, kh);
    whiteGrad.addColorStop(0, '#dcd8e6');
    whiteGrad.addColorStop(0.08, '#f6f4fa');
    whiteGrad.addColorStop(0.84, '#ffffff');
    whiteGrad.addColorStop(0.95, '#e8e2f0');
    whiteGrad.addColorStop(1, '#c8bed4');

    for (let i = 0; i < noteLayout.length; i++) {
        const item = noteLayout[i];
        if (item.isBlack) continue;
        const geom = noteGeometryCache.get(item.note);
        const keyW = Math.max(1, geom.w - 1);

        whiteKeysBgCtx.fillStyle = whiteGrad;
        whiteKeysBgCtx.fillRect(geom.x, 0, keyW, kh);

        // 右端の薄い区切り影
        whiteKeysBgCtx.fillStyle = 'rgba(42, 34, 58, 0.18)';
        whiteKeysBgCtx.fillRect(geom.x + keyW - 1, 0, 1, kh);
    }

    // 判定ライン直下の落ち影
    const topShadow = whiteKeysBgCtx.createLinearGradient(0, 0, 0, Math.min(12, kh * 0.12));
    topShadow.addColorStop(0, 'rgba(25, 20, 40, 0.34)');
    topShadow.addColorStop(1, 'rgba(25, 20, 40, 0)');
    whiteKeysBgCtx.fillStyle = topShadow;
    whiteKeysBgCtx.fillRect(0, 0, w, Math.min(12, kh * 0.12));

    // 上部の明るいライン
    whiteKeysBgCtx.fillStyle = 'rgba(255, 227, 148, 0.55)';
    whiteKeysBgCtx.fillRect(0, 0, w, 1);

    // 3. 黒鍵オフスクリーン（ディープネイビーチャコール＋擬似影・透明背景）
    blackKeysBgCanvas.width = w;
    blackKeysBgCanvas.height = kh;
    blackKeysBgCtx.clearRect(0, 0, w, kh);

    const blackKeyHeight = kh * 0.62;
    const blackGrad = blackKeysBgCtx.createLinearGradient(0, 0, 0, blackKeyHeight);
    blackGrad.addColorStop(0, '#1e1b2d');
    blackGrad.addColorStop(0.14, '#3e3857');
    blackGrad.addColorStop(0.78, '#262238');
    blackGrad.addColorStop(0.92, '#3a3452');
    blackGrad.addColorStop(1, '#151221');

    // shadowBlur の代わりに2段の半透明矩形で軽量な影を作る
    for (let i = 0; i < noteLayout.length; i++) {
        const item = noteLayout[i];
        if (!item.isBlack) continue;
        const geom = noteGeometryCache.get(item.note);
        blackKeysBgCtx.fillStyle = 'rgba(28, 22, 46, 0.14)';
        blackKeysBgCtx.fillRect(geom.x - 1, 2, geom.w + 5, blackKeyHeight + 5);
        blackKeysBgCtx.fillStyle = 'rgba(22, 18, 38, 0.24)';
        blackKeysBgCtx.fillRect(geom.x + 1, 1, geom.w + 2, blackKeyHeight + 2);
    }

    for (let i = 0; i < noteLayout.length; i++) {
        const item = noteLayout[i];
        if (!item.isBlack) continue;
        const geom = noteGeometryCache.get(item.note);

        blackKeysBgCtx.fillStyle = blackGrad;
        blackKeysBgCtx.fillRect(geom.x, 0, geom.w, blackKeyHeight);

        // 上部のエッジ光沢
        blackKeysBgCtx.fillStyle = 'rgba(255, 248, 255, 0.14)';
        blackKeysBgCtx.fillRect(geom.x + 1, 1, Math.max(0, geom.w - 2), 2);

        // 手前面のベベル光沢
        blackKeysBgCtx.fillStyle = 'rgba(235, 226, 255, 0.16)';
        blackKeysBgCtx.fillRect(geom.x + 2, blackKeyHeight - 5, Math.max(0, geom.w - 4), 2);

        // 細枠
        blackKeysBgCtx.strokeStyle = '#4e476b';
        blackKeysBgCtx.lineWidth = 1;
        blackKeysBgCtx.strokeRect(geom.x + 0.5, 0.5, Math.max(0, geom.w - 1), Math.max(0, blackKeyHeight - 1));
    }

    initDustParticles();
}

function spawnHitEffect(note, judge) {
    const geom = noteGeometryCache.get(note);
    if (!geom) return;
    if (hitEffects.length >= MAX_HIT_EFFECTS) {
        hitEffects.shift();
    }
    const isPerfect = judge.name === 'PERFECT';
    const particleCount = isPerfect ? 6 : (judge.name === 'GREAT' ? 3 : 1);
    const particles = [];
    for (let i = 0; i < particleCount; i++) {
        particles.push({
            ox: (Math.random() - 0.5) * geom.w * 1.9,
            vy: 55 + Math.random() * 65,
            size: 2.5 + Math.random() * 2
        });
    }
    hitEffects.push({
        x: geom.x,
        w: geom.w,
        color: judge.color,
        startTime: performance.now(),
        duration: isPerfect ? 380 : 300,
        isPerfect: isPerfect,
        particles: particles
    });
}

function buildNoteLayout(startNote, endNote) {
    // 両端は白鍵にそろえる（黒鍵で始まると位置計算がずれるため）
    while (isBlackKeyByNote(startNote)) startNote--;
    while (isBlackKeyByNote(endNote)) endNote++;
    displayStartNote = startNote;
    displayEndNote = endNote;
    noteLayout = [];
    noteLayoutByNote.clear();
    whiteKeyCount = 0;
    for (let n = startNote; n <= endNote; n++) {
        const isBlack = isBlackKeyByNote(n);
        const item = {
            note: n,
            isBlack: isBlack,
            whiteIndex: isBlack ? -1 : whiteKeyCount
        };
        noteLayout.push(item);
        noteLayoutByNote.set(n, item);
        if (!isBlack) whiteKeyCount++;
    }
    rebuildStaticCaches();
}
buildNoteLayout(BASE_START_NOTE, BASE_END_NOTE);

// 譜面の音域に合わせて表示範囲を決める（基本61鍵、超えた分だけ拡張）
function adjustDisplayRangeForEvents(events) {
    let min = BASE_START_NOTE;
    let max = BASE_END_NOTE;
    events.forEach(ev => {
        if (ev.type !== 'on') return;
        if (ev.note < min) min = ev.note;
        if (ev.note > max) max = ev.note;
    });
    buildNoteLayout(min, max);
}

function resetDisplayRange() {
    buildNoteLayout(BASE_START_NOTE, BASE_END_NOTE);
}

let isRecording = false;
let isPlaying = false;
let isPaused = false;
let pausedChartTime = 0;
let startTime = 0;
let playStartTime = 0;
let playbackSpeed = 1; // 再生速度（1 / 0.75 / 0.5 / 0.25）

let recordedEvents = [];
let currentlyPressedKeys = new Set();
let audioCtx = null;
let activeOscillators = new Map(); // 各ノート番号に対応する音源管理

let midiOutput = null;
let playbackIndex = 0;

let leftHandColor = 'cyan';
let rightHandColor = 'orange';

// モード: 'free'（自由えんそう）/ 'rhythm'（リズムゲーム）。タイトル画面で選択
let currentMode = 'free';
// PCキーボード演奏のオクターブ移動（←→キー）
let octaveShift = 0;
// キーボードで押下中のキー: e.code -> note
const keyboardHeld = new Map();

// --- リズムゲーム判定 ---
const JUDGE_WINDOWS = [
    { name: 'PERFECT', ms: 50, score: 1000, color: '#ffe270' },
    { name: 'GREAT', ms: 100, score: 700, color: '#6ad8ff' },
    { name: 'GOOD', ms: 160, score: 400, color: '#86e89b' }
];
const MISS_WINDOW = 160;
let gameFinishedNaturally = false;
let gameScore = 0;
let gameCombo = 0;
let gameMaxCombo = 0;
let judgeCounts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };

let savedScores = JSON.parse(localStorage.getItem('midi_piano_scores')) || [];

let audioBuffers = {}; // noteNumber -> AudioBuffer
let currentInstrument = localStorage.getItem('pianist_instrument') || 'acoustic_grand_piano';
const instrumentCache = {}; // 音色名 -> {noteNumber: AudioBuffer}
let isAudioLoaded = false;
const NOTE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

function noteToKeyName(noteNumber) {
    const octave = Math.floor(noteNumber / 12) - 1;
    const name = NOTE_NAMES[noteNumber % 12];
    return `${name}${octave}`;
}

// --- 2. UI要素取得・イベント設定 ---
const btnRecord = document.getElementById('btn-record');
const btnPlay = document.getElementById('btn-play');
const btnSave = document.getElementById('btn-save');
const btnList = document.getElementById('btn-list');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnTitleFullscreen = document.getElementById('btn-title-fullscreen');
const btnEpisodeFullscreen = document.getElementById('btn-episode-fullscreen');
const statusDiv = document.getElementById('status');
const selectLeftColor = document.getElementById('select-left-color');
const selectRightColor = document.getElementById('select-right-color');

const modalOverlay = document.getElementById('modal-overlay');
const btnCloseModal = document.getElementById('btn-close-modal');
const modalBody = document.getElementById('modal-body');

const titleOverlay = document.getElementById('title-overlay');
const btnModeRhythm = document.getElementById('btn-mode-rhythm');
const btnModeFree = document.getElementById('btn-mode-free');
const btnTitle = document.getElementById('btn-title');
const midiFileInput = document.getElementById('midi-file-input');
const songNameSpan = document.getElementById('song-name');
const elapsedDiv = document.getElementById('elapsed');
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const judgmentDiv = document.getElementById('judgment');
const resultOverlay = document.getElementById('result-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
document.getElementById('btn-resume').addEventListener('click', resumePlayback);
document.getElementById('btn-restart').addEventListener('click', restartPlayback);

btnRecord.addEventListener('click', toggleRecording);
btnPlay.addEventListener('click', togglePlayback);
btnSave.addEventListener('click', saveCurrentScore);
btnList.addEventListener('click', openScoreModal);
btnCloseModal.addEventListener('click', closeScoreModal);
btnFullscreen.addEventListener('click', toggleFullscreen);
if (btnTitleFullscreen) btnTitleFullscreen.addEventListener('click', toggleFullscreen);
if (btnEpisodeFullscreen) btnEpisodeFullscreen.addEventListener('click', toggleFullscreen);

let playAccompaniment = true; // falseなら伴奏は自動演奏（判定対象外）
// ストーリー演奏の難易度（かんたん／ノーマル）。初期値はかんたん、前回の選択を覚える
let storyPlayDifficulty = localStorage.getItem('pianist_story_difficulty') === 'normal' ? 'normal' : 'easy';
// 自動演奏（判定対象外）のノーツか。伴奏オフ時と、ストーリー「かんたん」の自動分
function isAutoPlayNote(ev) {
    return !!(ev && (ev.isEasyAuto || (ev.isAccompaniment && !playAccompaniment)));
}
const settingsOverlay = document.getElementById('settings-overlay');
const selectInstrument = document.getElementById('select-instrument');
if (![...selectInstrument.options].some(opt => opt.value === currentInstrument)) {
    currentInstrument = 'acoustic_grand_piano';
    localStorage.setItem('pianist_instrument', currentInstrument);
}
selectInstrument.value = currentInstrument;
selectInstrument.addEventListener('change', async (e) => {
    localStorage.setItem('pianist_instrument', e.target.value);
    e.target.blur();
    const loadingLabel = document.getElementById('instrument-loading');
    loadingLabel.style.display = 'inline';
    selectInstrument.disabled = true;
    await preloadPianoSounds(e.target.value);
    loadingLabel.style.display = 'none';
    selectInstrument.disabled = false;
    // 音色の試聴（ド・レ・ド）
    [60, 62, 60].forEach((note, i) => {
        setTimeout(() => {
            stopAllInternalTones();
            playInternalPianoTone(note, 0.7, 280);
            setTimeout(() => stopInternalPianoTone(note, true), 260);
        }, i * 340);
    });
});
document.getElementById('check-accompaniment').addEventListener('change', (e) => {
    playAccompaniment = e.target.checked;
});

// --- パーカッション（リズムゲーム演奏中のみ、WebAudio合成） ---
let percussionEnabled = localStorage.getItem('pianist_percussion') === '1';
const checkPercussion = document.getElementById('check-percussion');
if (checkPercussion) {
    checkPercussion.checked = percussionEnabled;
    checkPercussion.addEventListener('change', (e) => {
        percussionEnabled = e.target.checked;
        localStorage.setItem('pianist_percussion', percussionEnabled ? '1' : '0');
        if (percussionEnabled) startPercussionScheduler();
        else stopPercussionScheduler();
    });
}
let percussionTimer = null;
let percussionNextStep = 0;
let percussionSources = [];
let percussionNoiseBuffer = null;

function currentChartTimeMs() {
    return isPaused ? pausedChartTime : (performance.now() - playStartTime) * playbackSpeed;
}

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
document.getElementById('select-speed').addEventListener('change', (e) => {
    const newSpeed = parseFloat(e.target.value);
    if (isPlaying) {
        const nowMs = performance.now();
        const chartNow = (nowMs - playStartTime) * playbackSpeed;
        playStartTime = nowMs - chartNow / newSpeed;
    }
    playbackSpeed = newSpeed;
    if (isPlaying && !isPaused) startPercussionScheduler(); // 速度変更に追従
    e.target.blur(); // PCキーボード演奏と干渉しないように
});
document.getElementById('btn-settings').addEventListener('click', () => {
    settingsOverlay.style.display = 'flex';
});
document.getElementById('btn-pause-settings').addEventListener('click', () => {
    settingsOverlay.style.display = 'flex';
});
document.getElementById('btn-close-settings').addEventListener('click', () => {
    settingsOverlay.style.display = 'none';
});
settingsOverlay.addEventListener('click', (e) => {
    if (e.target === settingsOverlay) settingsOverlay.style.display = 'none';
});

modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeScoreModal();
});

selectLeftColor.addEventListener('change', (e) => { leftHandColor = e.target.value; });
selectRightColor.addEventListener('change', (e) => { rightHandColor = e.target.value; });

// --- PCキーボード演奏 ---
// 下段 z x c v b n m , . / が白鍵、中段 s d / g h j / l ; が黒鍵（z = 中央のド）
const KEY_TO_SEMITONE = {
    KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6,
    KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11, Comma: 12,
    KeyL: 13, Period: 14, Semicolon: 15, Slash: 16
};

// ストーリー進行を鍵盤入力で進めるための受け口（実体はストーリー側で登録）。
// 演奏中（判定入力）は呼ばない。
let storyNoteAdvance = null;
let storyNoteRelease = null;

// MIDI入力とキーボード入力の共通経路
function inputNoteOn(note, velocity) {
    if (note < PIANO_MIN_NOTE || note > PIANO_MAX_NOTE) return;
    if (isRecording) {
        recordedEvents.push({ note, type: 'on', time: performance.now() - startTime, velocity });
    }
    currentlyPressedKeys.add(note);
    if (currentMode === 'rhythm' && isPlaying) {
        judgeInput(note);
        playInternalPianoTone(note, velocity / 127);
    } else if (!isPlaying) {
        playInternalPianoTone(note, velocity / 127);
    }
    if (!isPlaying && storyNoteAdvance) storyNoteAdvance(note);
}

function inputNoteOff(note) {
    if (note < PIANO_MIN_NOTE || note > PIANO_MAX_NOTE) return;
    if (isRecording) {
        recordedEvents.push({ note, type: 'off', time: performance.now() - startTime });
    }
    currentlyPressedKeys.delete(note);
    if (storyNoteRelease) storyNoteRelease(note);
    if (!isPlaying || currentMode === 'rhythm') {
        stopInternalPianoTone(note);
    }
}

function releaseAllKeyboardNotes() {
    keyboardHeld.forEach((note) => inputNoteOff(note));
    keyboardHeld.clear();
}

window.addEventListener('keydown', (e) => {
    if (document.activeElement && (
        document.activeElement.tagName === 'INPUT' ||
        document.activeElement.tagName === 'TEXTAREA' ||
        document.activeElement.tagName === 'SELECT'
    )) {
        return;
    }
    // タイトル画面・譜面一覧表示中は演奏入力を受け付けない
    if (!titleOverlay.classList.contains('hidden')) return;
    // 話数選択画面では鍵盤入力で誤って始まらないようにする
    if (document.getElementById('episode-overlay').style.display === 'flex') return;
    if (modalOverlay.style.display === 'flex') return;
    if (document.getElementById('song-select-overlay').style.display === 'flex') return;
    if (document.getElementById('settings-overlay').style.display === 'flex') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // ノベル／演奏前後演出／結果画面では、ピアノキー入力を「次へ進む」操作として受ける
    if ((typeof storyActive !== 'undefined' && storyActive && storyOverlay.style.display === 'flex')
        || resultOverlay.style.display === 'flex'
        || document.getElementById('enso-overlay').style.display === 'flex') {
        const semitone = KEY_TO_SEMITONE[e.code];
        if (semitone !== undefined && !e.repeat && !keyboardHeld.has(e.code)) {
            const note = 60 + octaveShift * 12 + semitone;
            keyboardHeld.set(e.code, note);
            inputNoteOn(note, 96);
        }
        return;
    }

    if (e.code === 'Space') {
        e.preventDefault();
        if (document.activeElement) document.activeElement.blur();
        if (currentMode === 'free') {
            toggleRecording();
        } else if (!btnPlay.disabled) {
            togglePlayback();
        }
        return;
    }

    if (e.code === 'Enter') {
        e.preventDefault();
        if (document.activeElement) document.activeElement.blur();
        if (!btnPlay.disabled) {
            togglePlayback();
        }
        return;
    }

    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        releaseAllKeyboardNotes();
        octaveShift += (e.code === 'ArrowRight' ? 1 : -1);
        octaveShift = Math.max(-3, Math.min(3, octaveShift));
        statusDiv.textContent = `キーボード演奏: z = ${noteToKeyName(60 + octaveShift * 12)}（←→でオクターブ移動）`;
        return;
    }

    const semitone = KEY_TO_SEMITONE[e.code];
    if (semitone !== undefined && !e.repeat && !keyboardHeld.has(e.code)) {
        const note = 60 + octaveShift * 12 + semitone;
        keyboardHeld.set(e.code, note);
        inputNoteOn(note, 96);
    }
});

window.addEventListener('keyup', (e) => {
    const note = keyboardHeld.get(e.code);
    if (note !== undefined) {
        keyboardHeld.delete(e.code);
        inputNoteOff(note);
    }
});

window.addEventListener('blur', releaseAllKeyboardNotes);

function resizeCanvas() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    canvas.width = w;
    canvas.height = h;
    // 鍵盤の高さは画面高さに比例させる（小さい画面でも全部収まるように）
    KEYBOARD_HEIGHT = Math.round(Math.max(90, Math.min(170, h * 0.22)));
    ROLL_HEIGHT = canvas.height - KEYBOARD_HEIGHT;
    rebuildStaticCaches();
}
window.addEventListener('resize', resizeCanvas);
if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', resizeCanvas);
}
// 上部バーの折り返し等で表示領域が変わったら追従する
new ResizeObserver(resizeCanvas).observe(container);
resizeCanvas();

function decodeAudioDataPromise(arrayBuffer) {
    return new Promise((resolve, reject) => {
        audioCtx.decodeAudioData(arrayBuffer, resolve, (err) => {
            reject(err);
        });
    });
}

async function preloadPianoSounds(instrument = currentInstrument) {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    if (instrumentCache[instrument]) {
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
    const chunkSize = 12; // 12並列でフェッチ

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
    audioBuffers = buffers;
    currentInstrument = instrument;
    isAudioLoaded = true;
    updateStatusText(hasMidiInputs);
}

let hasMidiInputs = false;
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

// --- 3. MIDI セットアップ & 音源プリロード ---
window.addEventListener('DOMContentLoaded', () => {
    preloadPianoSounds();

    if (navigator.requestMIDIAccess) {
        navigator.requestMIDIAccess().then(onMIDISuccess, onMIDIFailure);
    } else {
        statusDiv.textContent = "お使いのブラウザはWeb MIDIに未対応です。";
        updateStatusText(false);
    }
});

// --- 4. MIDI メッセージ受信処理 ---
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

// --- 5. コントロール ---
function toggleRecording() {
    if (!isRecording) {
        recordedEvents = [];
        isRecording = true;
        isPlaying = false;
        startTime = performance.now();
        btnRecord.textContent = "録音停止";
        btnRecord.classList.add('recording');
        btnPlay.disabled = true;
        btnSave.disabled = true;
        statusDiv.textContent = "録音中...";
    } else {
        isRecording = false;
        btnRecord.textContent = "録音開始";
        btnRecord.classList.remove('recording');

        const hasEvents = recordedEvents.length > 0;
        btnPlay.disabled = !hasEvents;
        btnSave.disabled = !hasEvents;

        const hasInputs = navigator.requestMIDIAccess ? true : false;
        updateStatusText(hasInputs);
    }
}

// 60秒以上は「○分○秒」表記にする
function formatSeconds(sec) {
    sec = Math.round(sec);
    if (sec < 60) return `${sec}秒`;
    return `${Math.floor(sec / 60)}分${sec % 60}秒`;
}

function togglePlayback() {
    if (recordedEvents.length === 0) return;
    if (isPaused) { resumePlayback(); return; }

    if (!isPlaying) {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        isPlaying = true;
        playbackIndex = 0;
        computeNoteDurations(recordedEvents);
        if (currentMode === 'rhythm') {
            resetGameState();
            resultOverlay.style.display = 'none';
            // 最初のノーツが落ちてくる猶予（2秒の助走）
            playStartTime = performance.now() + 2000;
        } else {
            playStartTime = performance.now();
        }
        btnPlay.textContent = "停止";
        btnPlay.classList.add('playing');
        startPercussionScheduler();
        btnRecord.disabled = true;
        btnSave.disabled = true;
    } else if (currentMode === 'rhythm' && !gameFinishedNaturally) {
        // 一時停止：その場で止めて「さいかい」「最初にもどる」を出す
        isPaused = true;
        pausedChartTime = (performance.now() - playStartTime) * playbackSpeed;
        pauseOverlay.style.display = 'flex';
        stopPercussionScheduler();
        stopAllInternalTones();
        hitEffects.length = 0;
    } else {
        isPlaying = false;
        isPaused = false;
        pauseOverlay.style.display = 'none';
        elapsedDiv.style.display = 'none';
        btnPlay.textContent = currentMode === 'rhythm' ? "プレイ" : "再生";
        btnPlay.classList.remove('playing');
        btnRecord.disabled = false;
        btnSave.disabled = recordedEvents.length === 0;
        stopPercussionScheduler();
        allNotesOffEx();
        currentlyPressedKeys.clear();
        hitEffects.length = 0;
        stopAllInternalTones();
        if (currentMode === 'rhythm' && gameFinishedNaturally) {
            showResult();
        }
        gameFinishedNaturally = false;
    }
}

// 曲の切り替え・タイトル戻りなど、完全に止めたいとき用
function forceStopPlayback() {
    if (!isPlaying) return;
    isPaused = false;
    pauseOverlay.style.display = 'none';
    gameFinishedNaturally = false;
    isPlaying = false;
    elapsedDiv.style.display = 'none';
    btnPlay.textContent = currentMode === 'rhythm' ? "プレイ" : "再生";
    btnPlay.classList.remove('playing');
    btnRecord.disabled = false;
    btnSave.disabled = recordedEvents.length === 0;
    stopPercussionScheduler();
    allNotesOffEx();
    currentlyPressedKeys.clear();
    hitEffects.length = 0;
    stopAllInternalTones();
}

function resumePlayback() {
    if (!isPaused) return;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    isPaused = false;
    pauseOverlay.style.display = 'none';
    playStartTime = performance.now() - pausedChartTime / playbackSpeed;
    startPercussionScheduler();
}

function restartPlayback() {
    isPaused = false;
    pauseOverlay.style.display = 'none';
    isPlaying = false;
    togglePlayback();
}

function saveCurrentScore() {
    if (recordedEvents.length === 0) return;

    const scoreName = prompt("この譜面に名前をつけてください:", `新規の譜面 _ ${new Date().toLocaleTimeString()}`);

    if (scoreName === null || scoreName.trim() === "") return;

    const newScore = {
        id: Date.now().toString(),
        name: scoreName.trim(),
        events: recordedEvents
    };

    savedScores.push(newScore);
    localStorage.setItem('midi_piano_scores', JSON.stringify(savedScores));

    statusDiv.textContent = `譜面「${newScore.name}」を保存しました。`;
}

function openScoreModal() {
    renderScoreList();
    modalOverlay.style.display = 'flex';
}

function closeScoreModal() {
    modalOverlay.style.display = 'none';
}

function renderScoreList() {
    modalBody.innerHTML = '';

    if (savedScores.length === 0) {
        modalBody.innerHTML = '<div class="empty-message">保存された譜面はまだありません。</div>';
        return;
    }

    savedScores.forEach(score => {
        const item = document.createElement('div');
        item.className = 'score-item';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'score-name';
        nameSpan.textContent = score.name;
        nameSpan.addEventListener('click', () => {
            loadScore(score);
        });

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'btn-delete-score';
        deleteBtn.textContent = '×';
        deleteBtn.title = '削除';
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteScore(score.id, score.name);
        });

        item.appendChild(nameSpan);
        item.appendChild(deleteBtn);
        modalBody.appendChild(item);
    });
}

function loadScore(score) {
    if (isPlaying) forceStopPlayback();

    recordedEvents = score.events;
    adjustDisplayRangeForEvents(recordedEvents);

    btnPlay.disabled = false;
    btnSave.disabled = false;
    statusDiv.textContent = `譜面「${score.name}」を読み込みました。`;

    closeScoreModal();
}

function deleteScore(id, name) {
    if (!confirm(`譜面「${name}」を削除してもよろしいですか？`)) return;

    savedScores = savedScores.filter(score => score.id !== id);
    localStorage.setItem('midi_piano_scores', JSON.stringify(savedScores));

    renderScoreList();
    statusDiv.textContent = `譜面を削除しました。`;
}

function allNotesOffEx() {
    if (midiOutput) {
        for (let n = PIANO_MIN_NOTE; n <= PIANO_MAX_NOTE; n++) {
            midiOutput.send([0x80, n, 0]);
        }
    }
}

function updateFullscreenButtons() {
    const label = document.fullscreenElement ? "全画面解除" : "全画面表示";
    btnFullscreen.textContent = label;
    if (btnTitleFullscreen) btnTitleFullscreen.textContent = label;
    if (btnEpisodeFullscreen) btnEpisodeFullscreen.textContent = label;
}

function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().then(updateFullscreenButtons).catch(err => {
            console.error(`フルスクリーンエラー: ${err.message}`);
        });
    } else {
        document.exitFullscreen();
        updateFullscreenButtons();
    }
}

document.addEventListener('fullscreenchange', () => {
    updateFullscreenButtons();
    setTimeout(resizeCanvas, 100);
});

// --- 5b. モード切り替え（タイトル画面） ---
function setMode(mode) {
    // ストーリー「かんたん」の自動演奏印は単体モードへ持ち込まない
    recordedEvents.forEach(ev => { ev.isEasyAuto = false; });
    if (isPlaying) forceStopPlayback();
    if (isRecording) toggleRecording();
    releaseAllKeyboardNotes();
    currentMode = mode;
    if (!isPlaying) btnPlay.textContent = mode === 'rhythm' ? "プレイ" : "再生";
    document.body.classList.remove('mode-free', 'mode-rhythm', 'story-performance');
    document.body.classList.add(mode === 'rhythm' ? 'mode-rhythm' : 'mode-free');
    titleOverlay.classList.add('hidden');
    if (mode === 'rhythm') {
        statusDiv.textContent = '曲を選んでください';
        btnPlay.disabled = recordedEvents.length === 0;
        openSongSelect();
    } else {
        resetDisplayRange();
        updateStatusText(hasMidiInputs);
        btnPlay.disabled = recordedEvents.length === 0;
        btnSave.disabled = recordedEvents.length === 0;
    }
    // 上部バーの高さが変わるので、鍵盤が収まるよう再計算
    requestAnimationFrame(resizeCanvas);
}

btnModeRhythm.addEventListener('click', () => setMode('rhythm'));
btnModeFree.addEventListener('click', () => setMode('free'));
btnTitle.addEventListener('click', () => {
    document.body.classList.remove('story-performance');
    if (typeof storyActive !== 'undefined') { storyActive = false; storyWaitingResult = false; storyOverlay.style.display = 'none'; if (typeof stopAllStoryBgm === 'function') stopAllStoryBgm(); else if (typeof stopStoryBgm === 'function') stopStoryBgm(); }
    document.getElementById('episode-overlay').style.display = 'none';
    if (isPlaying) forceStopPlayback();
    if (isRecording) toggleRecording();
    releaseAllKeyboardNotes();
    titleOverlay.classList.remove('hidden');
});

// --- 5c. MIDIファイル読み込み（リズムゲーム用） ---
// 標準MIDIファイルを解析し、記録形式 {note, type, time(ms), velocity} に変換する
// meterHint: songs.json の {timeSignature: '3/4', pickupBeats: 1} 等（任意）。
// MIDI内に拍子メタがあればそちらを優先し、無ければ meterHint、それも無ければ 4/4。
// pickupBeats は曲頭から最初の小節頭までの拍数（弱起の長さ、四分音符単位）。
function parseMidiFile(arrayBuffer, meterHint) {
    const data = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);
    let pos = 0;

    function readString(len) {
        let s = '';
        for (let i = 0; i < len; i++) s += String.fromCharCode(bytes[pos + i]);
        pos += len;
        return s;
    }
    function readUint32() { const v = data.getUint32(pos); pos += 4; return v; }
    function readUint16() { const v = data.getUint16(pos); pos += 2; return v; }
    function readVLQ() {
        let value = 0;
        while (true) {
            const b = bytes[pos++];
            value = (value << 7) | (b & 0x7f);
            if (!(b & 0x80)) break;
        }
        return value;
    }

    if (readString(4) !== 'MThd') throw new Error('MIDIファイルではありません');
    const headerLen = readUint32();
    const format = readUint16();
    const trackCount = readUint16();
    const division = readUint16();
    pos += headerLen - 6;

    // SMPTE形式（divisionの最上位ビットが1）の場合は1tickあたりの秒数で換算
    let smpteMsPerTick = null;
    if (division & 0x8000) {
        const fps = 256 - (division >> 8);
        const ticksPerFrame = division & 0xff;
        smpteMsPerTick = 1000 / (fps * ticksPerFrame);
    }

    const tempoMap = []; // {tick, usPerQuarter}
    const timeSigMap = []; // {tick, numerator, denominator} 拍子（パーカッション用）
    const rawEvents = []; // {tick, note, type, velocity}

    for (let t = 0; t < trackCount; t++) {
        if (pos + 8 > bytes.length) break;
        const chunkType = readString(4);
        const chunkLen = readUint32();
        const chunkEnd = pos + chunkLen;
        if (chunkType !== 'MTrk') { pos = chunkEnd; continue; }

        let tick = 0;
        let runningStatus = 0;
        while (pos < chunkEnd) {
            tick += readVLQ();
            let status = bytes[pos];
            if (status & 0x80) {
                pos++;
                if (status < 0xf0) runningStatus = status;
            } else {
                status = runningStatus;
            }

            if (status === 0xff) {
                // メタイベント
                const metaType = bytes[pos++];
                const len = readVLQ();
                if (metaType === 0x51 && len === 3) {
                    const usPerQuarter = (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
                    tempoMap.push({ tick, usPerQuarter });
                } else if (metaType === 0x58 && len >= 2) {
                    timeSigMap.push({ tick, numerator: bytes[pos], denominator: Math.pow(2, bytes[pos + 1]) });
                }
                pos += len;
            } else if (status === 0xf0 || status === 0xf7) {
                // SysEx
                const len = readVLQ();
                pos += len;
            } else {
                const command = status & 0xf0;
                const d1 = bytes[pos++];
                const d2 = (command === 0xc0 || command === 0xd0) ? 0 : bytes[pos++];
                if (command === 0x90 && d2 > 0) {
                    rawEvents.push({ tick, note: d1, type: 'on', velocity: d2, track: t });
                } else if (command === 0x80 || (command === 0x90 && d2 === 0)) {
                    rawEvents.push({ tick, note: d1, type: 'off', track: t });
                }
            }
        }
        pos = chunkEnd;
    }

    // tick -> ms 変換（テンポマップを区間ごとに積算）
    tempoMap.sort((a, b) => a.tick - b.tick);
    if (tempoMap.length === 0 || tempoMap[0].tick > 0) {
        tempoMap.unshift({ tick: 0, usPerQuarter: 500000 }); // 既定 BPM120
    }
    // 各テンポ区間の開始時刻(ms)を事前計算
    const segments = [];
    let segStartMs = 0;
    for (let i = 0; i < tempoMap.length; i++) {
        const seg = tempoMap[i];
        if (i > 0) {
            const prev = tempoMap[i - 1];
            segStartMs += smpteMsPerTick !== null
                ? (seg.tick - prev.tick) * smpteMsPerTick
                : (seg.tick - prev.tick) * (prev.usPerQuarter / 1000) / division;
        }
        segments.push({ tick: seg.tick, usPerQuarter: seg.usPerQuarter, startMs: segStartMs });
    }
    function tickToMs(tick) {
        let seg = segments[0];
        for (const s of segments) {
            if (s.tick <= tick) seg = s; else break;
        }
        if (smpteMsPerTick !== null) {
            return seg.startMs + (tick - seg.tick) * smpteMsPerTick;
        }
        return seg.startMs + (tick - seg.tick) * (seg.usPerQuarter / 1000) / division;
    }

    // パーカッション用の8分音符グリッド（テンポマップ・拍子に追従）
    // SMPTE形式では拍が取れないのでグリッドなし
    let beatGrid = null;
    if (smpteMsPerTick === null && division > 0) {
        timeSigMap.sort((a, b) => a.tick - b.tick);
        if (timeSigMap.length === 0 || timeSigMap[0].tick > 0) {
            // MIDIに拍子メタが無い曲は songs.json の timeSignature、それも無ければ 4/4
            let hintSig = { tick: 0, numerator: 4, denominator: 4 };
            const m = meterHint && typeof meterHint.timeSignature === 'string'
                ? meterHint.timeSignature.match(/^(\d+)\s*\/\s*(\d+)$/) : null;
            if (m) hintSig = { tick: 0, numerator: parseInt(m[1], 10), denominator: parseInt(m[2], 10) };
            timeSigMap.unshift(hintSig);
        }
        const maxTick = rawEvents.reduce((m, ev) => Math.max(m, ev.tick), 0);
        const stepTicks = division / 2; // 8分音符
        beatGrid = [];
        let sigIndex = 0;
        let stepIndex = 0;
        // 弱起: 最初の小節頭は pickupBeats 拍先。その分だけ小節内の位置をずらす
        const pickupBeats = meterHint && isFinite(meterHint.pickupBeats) ? Math.max(0, meterHint.pickupBeats) : 0;
        let barlineStep = Math.round(pickupBeats * 2); // 8分音符ステップ換算
        for (let tick = 0; tick <= maxTick; tick += stepTicks) {
            while (sigIndex + 1 < timeSigMap.length && timeSigMap[sigIndex + 1].tick <= tick) {
                sigIndex++;
                barlineStep = stepIndex; // 拍子が変わる位置を小節頭とする
            }
            const sig = timeSigMap[sigIndex];
            const stepsPerBar = Math.max(1, Math.round(sig.numerator * 8 / sig.denominator));
            const stepInBar = ((stepIndex - barlineStep) % stepsPerBar + stepsPerBar) % stepsPerBar;
            beatGrid.push({ time: tickToMs(tick), stepInBar, stepsPerBar, numerator: sig.numerator, denominator: sig.denominator });
            stepIndex++;
        }
    }

    const events = rawEvents
        .filter(ev => ev.note >= PIANO_MIN_NOTE && ev.note <= PIANO_MAX_NOTE)
        .map(ev => {
            const out = { note: ev.note, type: ev.type, time: tickToMs(ev.tick), track: ev.track };
            if (ev.type === 'on') out.velocity = ev.velocity;
            return out;
        })
        .sort((a, b) => (a.time - b.time) || (a.type === 'off' ? -1 : 1));
    events.beatGrid = beatGrid;

    return events;
}

// 伴奏ノーツに印を付ける。
// 複数トラックなら平均音高が一番高いトラックをメロディ、それ以外を伴奏とする。
// 1トラックだけなら中央のド未満を伴奏とみなす。
function markAccompaniment(events) {
    const trackStats = new Map();
    events.forEach(ev => {
        if (ev.type !== 'on') return;
        const st = trackStats.get(ev.track) || { sum: 0, count: 0 };
        st.sum += ev.note; st.count++;
        trackStats.set(ev.track, st);
    });
    let melodyTrack = null;
    let bestAvg = -Infinity;
    trackStats.forEach((st, track) => {
        const avg = st.sum / st.count;
        if (avg > bestAvg) { bestAvg = avg; melodyTrack = track; }
    });
    const multiTrack = trackStats.size >= 2;
    events.forEach(ev => {
        if (ev.type !== 'on') return;
        ev.isAccompaniment = multiTrack ? ev.track !== melodyTrack : ev.note < SPLIT_NOTE;
    });
}

// MIDIデータを譜面として読み込む（ファイル選択・曲ストック共通）
function loadMidiData(arrayBuffer, displayName, meterHint) {
    const events = parseMidiFile(arrayBuffer, meterHint);
    if (events.length === 0) {
        statusDiv.textContent = '音符が見つかりませんでした。別のMIDIファイルを試してください';
        return false;
    }
    if (isPlaying) forceStopPlayback();
    recordedEvents = events;
    markAccompaniment(events);
    adjustDisplayRangeForEvents(events);
    const noteCount = events.filter(ev => ev.type === 'on').length;
    const durationSec = events[events.length - 1].time / 1000;
    songNameSpan.textContent = displayName;
    songNameSpan.title = displayName;
    btnPlay.disabled = false;
    statusDiv.textContent = `${noteCount}音 / 約${formatSeconds(durationSec)}`;
    return true;
}

midiFileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
        loadMidiData(await file.arrayBuffer(), file.name);
    } catch (err) {
        console.error(err);
        statusDiv.textContent = 'MIDIファイルの読み込みに失敗しました';
    }
});

// --- 5e. 曲ストック（songs/songs.json） ---
const songSelectOverlay = document.getElementById('song-select-overlay');
const songListDiv = document.getElementById('song-list');
let songCatalog = null; // songs.json の中身（キャッシュ）

// songs.json を読み込んでキャッシュする（曲選択・ストーリーの拍子情報で共用）
async function loadSongCatalog() {
    if (songCatalog) return songCatalog;
    const response = await fetch('songs/songs.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    songCatalog = await response.json();
    return songCatalog;
}

async function openSongSelect() {
    songSelectOverlay.style.display = 'flex';
    if (songCatalog) {
        renderSongList();
        return;
    }
    songListDiv.innerHTML = '<div class="empty-message">曲リストを読み込み中...</div>';
    try {
        await loadSongCatalog();
        renderSongList();
    } catch (err) {
        console.error(err);
        songListDiv.innerHTML = '<div class="empty-message">曲リストを読み込めませんでした。<br>GitHub Pagesやローカルサーバー経由で開いてください。<br>（file:// で直接開くと読み込めません）</div>';
    }
}

function renderSongList() {
    songListDiv.innerHTML = '';
    if (!songCatalog || songCatalog.length === 0) {
        songListDiv.innerHTML = '<div class="empty-message">曲が登録されていません</div>';
        return;
    }
    songCatalog.forEach(song => {
        const item = document.createElement('div');
        item.className = 'song-item';
        const left = document.createElement('div');
        const title = document.createElement('div');
        title.className = 'song-title';
        title.textContent = song.title || song.file;
        left.appendChild(title);
        const metaText = [song.composer, song.description].filter(Boolean).join(' / ');
        if (metaText) {
            const meta = document.createElement('div');
            meta.className = 'song-meta';
            meta.textContent = metaText;
            left.appendChild(meta);
        }
        item.appendChild(left);
        if (song.difficulty) {
            const diff = document.createElement('span');
            diff.className = 'song-difficulty';
            diff.textContent = song.difficulty;
            item.appendChild(diff);
        }
        item.addEventListener('click', () => selectSong(song));
        songListDiv.appendChild(item);
    });
}

async function selectSong(song) {
    songSelectOverlay.style.display = 'none';
    statusDiv.textContent = `「${song.title || song.file}」を読み込み中...`;
    try {
        const response = await fetch('songs/' + encodeURIComponent(song.file));
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        loadMidiData(await response.arrayBuffer(), song.title || song.file, song);
    } catch (err) {
        console.error(err);
        statusDiv.textContent = '曲ファイルの読み込みに失敗しました';
    }
}

document.getElementById('btn-songs').addEventListener('click', openSongSelect);
document.getElementById('btn-close-song-select').addEventListener('click', () => {
    songSelectOverlay.style.display = 'none';
});
songSelectOverlay.addEventListener('click', (e) => {
    if (e.target === songSelectOverlay) songSelectOverlay.style.display = 'none';
});

// --- 5d. リズムゲーム判定ロジック ---
function resetGameState() {
    gameScore = 0;
    gameCombo = 0;
    gameMaxCombo = 0;
    judgeCounts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
    recordedEvents.forEach(ev => { ev.judged = false; ev.result = null; });
    updateHud();
}

function updateHud() {
    hudScore.textContent = gameScore.toLocaleString();
    hudCombo.textContent = gameCombo >= 2 ? `${gameCombo} COMBO` : '';
}

function showJudgment(name, color) {
    judgmentDiv.textContent = name;
    judgmentDiv.style.color = color;
    judgmentDiv.classList.remove('show');
    void judgmentDiv.offsetWidth; // アニメーション再始動
    judgmentDiv.classList.add('show');
}

// プレイヤーの入力を譜面ノーツと照合する
function judgeInput(note) {
    const now = (performance.now() - playStartTime) * playbackSpeed;
    let best = null;
    let bestDiff = Infinity;
    for (const ev of recordedEvents) {
        if (ev.type !== 'on' || ev.judged || ev.note !== note) continue;
        if (isAutoPlayNote(ev)) continue;
        const diff = Math.abs(ev.time - now);
        if (diff < bestDiff) { bestDiff = diff; best = ev; }
        if (ev.time - now > MISS_WINDOW) break; // 時刻順なので以降は対象外
    }
    if (!best || bestDiff > MISS_WINDOW) return; // 余分な入力は判定しない
    const judge = JUDGE_WINDOWS.find(j => bestDiff <= j.ms);
    best.judged = true;
    best.result = judge.name;
    judgeCounts[judge.name]++;
    gameScore += judge.score;
    gameCombo++;
    gameMaxCombo = Math.max(gameMaxCombo, gameCombo);
    spawnHitEffect(note, judge);
    showJudgment(judge.name, judge.color);
    updateHud();
}

// 判定ラインを過ぎた未判定ノーツをMISSにする
function checkMisses(currentPlayTime) {
    let changed = false;
    for (const ev of recordedEvents) {
        if (ev.time > currentPlayTime - MISS_WINDOW) break;
        if (ev.type === 'on' && !ev.judged && isAutoPlayNote(ev)) {
            ev.judged = true;
            ev.result = 'SKIP';
        } else if (ev.type === 'on' && !ev.judged) {
            ev.judged = true;
            ev.result = 'MISS';
            judgeCounts.MISS++;
            gameCombo = 0;
            changed = true;
            showJudgment('MISS', '#bfb4c4');
        }
    }
    if (changed) updateHud();
}

// リザルト演出：数値を順にカウントアップし、最後にランクが浮かび上がる。
// 演出中のクリック／タップ／鍵盤入力は「全表示」へのスキップで、閉じる操作とは分ける。
let resultAnimation = null;
let resultClosing = false;

function finishResultAnimation() {
    if (!resultAnimation) return false;
    const anim = resultAnimation;
    resultAnimation = null;
    cancelAnimationFrame(anim.rafId);
    anim.applyFinal();
    return true;
}

function showResult() {
    const total = judgeCounts.PERFECT + judgeCounts.GREAT + judgeCounts.GOOD + judgeCounts.MISS;
    if (total === 0) return;
    finishResultAnimation();
    const accuracy = (judgeCounts.PERFECT * 1.0 + judgeCounts.GREAT * 0.7 + judgeCounts.GOOD * 0.4) / total;
    let rank, color;
    if (accuracy >= 0.95) { rank = 'S'; color = '#ffd54f'; }
    else if (accuracy >= 0.85) { rank = 'A'; color = '#4fc3f7'; }
    else if (accuracy >= 0.70) { rank = 'B'; color = '#81c784'; }
    else if (accuracy >= 0.50) { rank = 'C'; color = '#ffb74d'; }
    else { rank = 'D'; color = '#9e9e9e'; }
    const resultModeDiv = document.getElementById('result-mode');
    if (typeof storyActive !== 'undefined' && storyActive && storyWaitingResult) {
        resultModeDiv.textContent = storyPlayDifficulty === 'easy' ? 'かんたん' : 'ノーマル';
        resultModeDiv.style.display = 'block';
    } else {
        resultModeDiv.style.display = 'none';
    }
    const rankDiv = document.getElementById('result-rank');
    rankDiv.textContent = rank;
    rankDiv.style.color = color;
    rankDiv.style.textShadow = `0 0 30px ${color}55`;

    const scoreDiv = document.getElementById('result-score');
    const items = [
        { el: scoreDiv, row: scoreDiv, value: gameScore, duration: 550, format: (v) => Math.round(v).toLocaleString() },
        { el: document.getElementById('result-perfect'), value: judgeCounts.PERFECT, duration: 220 },
        { el: document.getElementById('result-great'), value: judgeCounts.GREAT, duration: 220 },
        { el: document.getElementById('result-good'), value: judgeCounts.GOOD, duration: 220 },
        { el: document.getElementById('result-miss'), value: judgeCounts.MISS, duration: 220 },
        { el: document.getElementById('result-maxcombo'), value: gameMaxCombo, duration: 300 },
    ];
    items.forEach((item) => {
        if (!item.row) item.row = item.el.closest('.result-row');
        if (!item.format) item.format = (v) => String(Math.round(v));
        item.el.textContent = item.format(0);
        item.row.classList.add('result-pending');
        item.row.classList.remove('result-active');
    });

    const startDelay = 150;
    const gap = 60;
    const rankDuration = 1200;
    let cursor = startDelay;
    items.forEach((item) => {
        item.start = cursor;
        cursor += item.duration + gap;
    });
    const rankStart = cursor;
    const totalDuration = rankStart + rankDuration;

    const applyFinal = () => {
        items.forEach((item) => {
            item.el.textContent = item.format(item.value);
            item.row.classList.remove('result-pending', 'result-active');
        });
        rankDiv.style.opacity = '1';
        rankDiv.style.transform = 'none';
        resultOverlay.classList.remove('is-animating');
        resultOverlay.classList.add('is-complete');
    };

    rankDiv.style.opacity = '0';
    rankDiv.style.transform = 'none';
    resultOverlay.classList.remove('is-complete');
    resultOverlay.classList.add('is-animating');
    resultOverlay.style.display = 'flex';

    const easeOut = (t) => 1 - Math.pow(1 - t, 3);
    const startedAt = performance.now();
    const anim = { rafId: 0, applyFinal };
    resultAnimation = anim;
    const tick = (now) => {
        if (resultAnimation !== anim) return;
        const elapsed = now - startedAt;
        items.forEach((item) => {
            if (elapsed < item.start) return;
            item.row.classList.remove('result-pending');
            const t = Math.min(1, (elapsed - item.start) / item.duration);
            item.row.classList.toggle('result-active', t < 1);
            item.el.textContent = item.format(item.value * easeOut(t));
        });
        if (elapsed >= rankStart) {
            const t = Math.min(1, (elapsed - rankStart) / rankDuration);
            rankDiv.style.opacity = String(Math.min(1, t / 0.85));
        }
        if (elapsed >= totalDuration) {
            resultAnimation = null;
            applyFinal();
            return;
        }
        anim.rafId = requestAnimationFrame(tick);
    };
    anim.rafId = requestAnimationFrame(tick);
}

async function closeResult() {
    // 演出中は閉じずに全表示へスキップする
    if (finishResultAnimation()) return;
    if (resultClosing) return;
    resultClosing = true;
    try {
        if (typeof storyActive !== 'undefined' && storyActive && storyWaitingResult) {
            storyWaitingResult = false;
            document.body.classList.remove('story-performance');
            await showEnsoEndSequence();
            storyIndex++;
            showStoryStep();
            await fadeWhiteOut();
        } else {
            resultOverlay.style.display = 'none';
        }
    } finally {
        resultClosing = false;
    }
}

// 閉じるボタンも含め、リザルト画面のクリック／タップはここで受ける（1回だけ処理）
resultOverlay.addEventListener('click', () => { closeResult(); });

// --- 6. 新・高品位アコースティックピアノ合成エンジン (ユニゾン・動的フィルター・アタックノイズ) ---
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
            
            const timeConstant = tone.isSample ? 0.18 : 0.045;
            const stopDelay = tone.isSample ? 800 : 200;
            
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

function getKeyGeometry(layoutItem, whiteKeyWidth) {
    const cached = noteGeometryCache.get(layoutItem.note);
    if (cached) return cached;
    if (!layoutItem.isBlack) {
        return { x: layoutItem.whiteIndex * whiteKeyWidth, w: whiteKeyWidth, isBlack: false };
    } else {
        const prevWhiteItem = noteLayoutByNote.get(layoutItem.note - 1);
        const prevX = prevWhiteItem ? prevWhiteItem.whiteIndex * whiteKeyWidth : 0;
        const blackWidth = whiteKeyWidth * 0.62;
        return { x: (prevX + whiteKeyWidth) - (blackWidth / 2), w: blackWidth, isBlack: true };
    }
}

function drawDustParticles(now) {
    const rh = ROLL_HEIGHT;
    const w = canvas.width;
    if (rh <= 0 || w <= 0) return;

    for (let i = 0; i < dustParticles.length; i++) {
        const p = dustParticles[i];
        p.y -= p.speed * 16;
        if (p.y < -5) {
            p.y = rh + 2;
            p.x = Math.random() * w;
        }
        const twinkle = 0.6 + 0.4 * Math.sin(now * 0.0018 + p.phase);
        ctx.fillStyle = (i % 2 === 0) ? '#fff3c4' : '#d6f0ff';
        ctx.globalAlpha = Math.min(0.45, (p.alpha + 0.1) * twinkle);
        ctx.fillRect(p.x, p.y, p.size + 0.8, p.size + 0.8);
    }
    ctx.globalAlpha = 1;
}

function drawHitEffects(now) {
    if (hitEffects.length === 0) return;
    const rh = ROLL_HEIGHT;
    const pillarMaxH = Math.min(180, rh * 0.42);

    for (let i = hitEffects.length - 1; i >= 0; i--) {
        const fx = hitEffects[i];
        const progress = (now - fx.startTime) / fx.duration;
        if (progress >= 1) {
            hitEffects.splice(i, 1);
            continue;
        }
        const inv = 1 - progress;
        const ease = 1 - inv * inv;

        // 縦方向にすっと消える光柱
        const pillarH = pillarMaxH * (0.45 + 0.55 * ease);
        ctx.fillStyle = fx.color;
        ctx.globalAlpha = inv * inv * (fx.isPerfect ? 0.34 : 0.22);
        ctx.fillRect(fx.x, rh - pillarH, fx.w, pillarH);

        // 判定ライン上の細い光の広がり
        const flareW = fx.w + fx.w * 2.2 * ease;
        const flareX = fx.x + fx.w * 0.5 - flareW * 0.5;
        ctx.fillStyle = '#fff5dc';
        ctx.globalAlpha = inv * (fx.isPerfect ? 0.85 : 0.55);
        ctx.fillRect(flareX, rh - 3, flareW, 3);

        // 微小な光の粒（PERFECT / GREAT）
        if (fx.particles.length > 0) {
            ctx.fillStyle = fx.color;
            ctx.globalAlpha = inv * 0.9;
            const cx = fx.x + fx.w * 0.5;
            for (let j = 0; j < fx.particles.length; j++) {
                const pt = fx.particles[j];
                const px = cx + pt.ox * ease;
                const py = rh - 6 - pt.vy * ease;
                ctx.fillRect(px, py, pt.size, pt.size);
            }
        }
    }
    ctx.globalAlpha = 1;
}

function computeNoteDurations(events) {
    const open = new Map();
    for (const ev of events) {
        if (ev.type === 'on') {
            if (!open.has(ev.note)) open.set(ev.note, []);
            open.get(ev.note).push(ev);
        } else {
            const stack = open.get(ev.note);
            if (stack && stack.length) {
                const onEv = stack.shift();
                onEv.durationMs = ev.time - onEv.time;
            }
        }
    }
}

// --- 7. メイン描画・再生ループ ---
function draw() {
    requestAnimationFrame(draw);

    const now = performance.now();
    let currentPlayTime = 0;

    if (isPlaying) {
        currentPlayTime = isPaused ? pausedChartTime : (now - playStartTime) * playbackSpeed;
        const elapsedSec = Math.max(0, Math.floor(currentPlayTime / 1000));
        const elapsedText = formatSeconds(elapsedSec);
        if (elapsedDiv.textContent !== elapsedText) elapsedDiv.textContent = elapsedText;
        elapsedDiv.style.display = 'block';

        while (!isPaused && playbackIndex < recordedEvents.length) {
            const ev = recordedEvents[playbackIndex];
            if (ev.time <= currentPlayTime) {
                // リズムゲームでは電子ピアノに答えを演奏させないため内蔵音源のみ
                const useMidiOut = midiOutput && currentMode !== 'rhythm';
                if (ev.type === 'on') {
                    if (useMidiOut) {
                        midiOutput.send([0x90, ev.note, ev.velocity || 80]);
                    } else {
                        playInternalPianoTone(ev.note, (ev.velocity || 80) / 127, (ev.durationMs || 0) / playbackSpeed);
                    }
                } else {
                    if (useMidiOut) {
                        midiOutput.send([0x80, ev.note, 0]);
                    } else {
                        stopInternalPianoTone(ev.note);
                    }
                }
                playbackIndex++;
            } else {
                break;
            }
        }

        if (currentMode === 'rhythm') {
            if (!isPaused) checkMisses(currentPlayTime);
            // 鍵盤表示はプレイヤーの入力をそのまま出す（currentlyPressedKeysを上書きしない）
        } else {
            currentlyPressedKeys.clear();
            let activeStatus = new Map();
            for (let ev of recordedEvents) {
                if (ev.time > currentPlayTime) break;
                if (ev.type === 'on') { activeStatus.set(ev.note, true); }
                else { activeStatus.delete(ev.note); }
            }
            activeStatus.forEach((val, note) => currentlyPressedKeys.add(note));
        }

        if (!isPaused && recordedEvents.length > 0 && currentPlayTime > recordedEvents[recordedEvents.length - 1].time + 2000) {
            gameFinishedNaturally = true;
            togglePlayback();
        }
    }

    if (rollBgCanvas.width === 0 || whiteKeysBgCanvas.width === 0) return;

    // 1. ロール背景（キャッシュを一括転写）
    ctx.drawImage(rollBgCanvas, 0, 0);

    // 2. 浮遊する微細な光粒
    drawDustParticles(now);

    // 3. ノーツ描画（判定ラインより下にはみ出させない）
    const whiteKeyWidth = canvas.width / whiteKeyCount;
    const noteOnTracks = new Map();
    const timeBase = isPlaying ? currentPlayTime : (isRecording ? (now - startTime) : 0);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, ROLL_HEIGHT);
    ctx.clip();

    for (let i = 0; i < recordedEvents.length; i++) {
        const ev = recordedEvents[i];
        if (ev.type === 'on') {
            noteOnTracks.set(ev.note, ev);
        } else if (ev.type === 'off') {
            const onEv = noteOnTracks.get(ev.note);
            if (onEv !== undefined) {
                drawNoteSegment(ev.note, onEv.time, ev.time, timeBase, whiteKeyWidth, onEv);
                noteOnTracks.delete(ev.note);
            }
        }
    }
    noteOnTracks.forEach((onEv, note) => {
        drawNoteSegment(note, onEv.time, timeBase, timeBase, whiteKeyWidth, onEv);
    });

    // 4. 判定時の軽量エフェクト
    drawHitEffects(now);
    ctx.restore();

    // 5. 白鍵背景（キャッシュ転写）
    ctx.drawImage(whiteKeysBgCanvas, 0, ROLL_HEIGHT);

    // 6. 押下中の白鍵のみ重ねて描画
    currentlyPressedKeys.forEach(note => {
        const geom = noteGeometryCache.get(note);
        if (!geom || geom.isBlack) return;
        const handColorKey = isLeftHandPressed(note, currentPlayTime) ? leftHandColor : rightHandColor;
        const theme = COLOR_MAP[handColorKey];
        const keyW = Math.max(1, geom.w - 1);

        ctx.fillStyle = theme.base;
        ctx.fillRect(geom.x, ROLL_HEIGHT, keyW, KEYBOARD_HEIGHT);

        // 上端の発光ラインと手前側の陰影
        ctx.fillStyle = theme.light;
        ctx.fillRect(geom.x, ROLL_HEIGHT, keyW, 5);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.fillRect(geom.x, ROLL_HEIGHT + KEYBOARD_HEIGHT - 12, keyW, 12);
        ctx.fillStyle = theme.dark;
        ctx.fillRect(geom.x, ROLL_HEIGHT + KEYBOARD_HEIGHT - 3, keyW, 3);
        ctx.fillStyle = 'rgba(30, 22, 16, 0.28)';
        ctx.fillRect(geom.x + keyW - 1, ROLL_HEIGHT, 1, KEYBOARD_HEIGHT);
    });

    // 7. 黒鍵背景（擬似影込みキャッシュ転写：押下白鍵より上に描く）
    ctx.drawImage(blackKeysBgCanvas, 0, ROLL_HEIGHT);

    // 8. 押下中の黒鍵のみ重ねて描画
    const blackKeyHeight = KEYBOARD_HEIGHT * 0.62;
    currentlyPressedKeys.forEach(note => {
        const geom = noteGeometryCache.get(note);
        if (!geom || !geom.isBlack) return;
        const handColorKey = isLeftHandPressed(note, currentPlayTime) ? leftHandColor : rightHandColor;
        const theme = COLOR_MAP[handColorKey];

        ctx.fillStyle = theme.dark;
        ctx.fillRect(geom.x, ROLL_HEIGHT, geom.w, blackKeyHeight);
        ctx.fillStyle = theme.base;
        ctx.fillRect(geom.x + 2, ROLL_HEIGHT + 2, Math.max(0, geom.w - 4), Math.max(0, blackKeyHeight - 9));
        ctx.fillStyle = theme.light;
        ctx.fillRect(geom.x + 2, ROLL_HEIGHT, Math.max(0, geom.w - 4), 4);
        ctx.strokeStyle = theme.light;
        ctx.lineWidth = 1;
        ctx.strokeRect(geom.x + 0.5, ROLL_HEIGHT + 0.5, Math.max(0, geom.w - 1), Math.max(0, blackKeyHeight - 1));
    });
}

// 実際の手で色分けする。譜面ノーツはトラック情報（伴奏=左手、メロディ=右手）、
// 押下中の鍵盤は直近の譜面ノーツの手に合わせる。情報がなければ鍵盤位置で区切る。
function isLeftHandNote(note, onEv) {
    if (currentMode === 'rhythm' && onEv && typeof onEv.isAccompaniment === 'boolean') {
        return onEv.isAccompaniment;
    }
    return note < SPLIT_NOTE;
}
function isLeftHandPressed(note, currentPlayTime) {
    if (currentMode === 'rhythm' && isPlaying) {
        let best = null, bestDist = Infinity;
        for (const ev of recordedEvents) {
            if (ev.type !== 'on' || ev.note !== note) continue;
            const dist = Math.abs(ev.time - currentPlayTime);
            if (dist < bestDist) { bestDist = dist; best = ev; }
        }
        if (best && bestDist < 2000 && typeof best.isAccompaniment === 'boolean') {
            return best.isAccompaniment;
        }
    }
    return note < SPLIT_NOTE;
}

function drawNoteSegment(note, onTime, offTime, currentTime, whiteKeyWidth, onEv) {
    if (offTime < currentTime - 50 || onTime > currentTime + TIME_WINDOW) return;

    const layoutItem = noteLayoutByNote.get(note);
    if (!layoutItem) return;

    const geom = getKeyGeometry(layoutItem, whiteKeyWidth);

    const yTop = ROLL_HEIGHT - ((offTime - currentTime) / TIME_WINDOW * ROLL_HEIGHT);
    const yBottom = ROLL_HEIGHT - ((onTime - currentTime) / TIME_WINDOW * ROLL_HEIGHT);
    const height = yBottom - yTop;

    // 短いノーツでも下端が判定タイミングに合うよう上に厚みを持たせる
    const renderHeight = Math.max(height, 10);
    const drawY = Math.min(yTop, yBottom - renderHeight);
    const drawX = geom.x + 1.5;
    const drawW = Math.max(3, geom.w - 3);

    const isLeftHand = isLeftHandNote(note, onEv);
    const selectedColorName = isLeftHand ? leftHandColor : rightHandColor;
    const colorTheme = COLOR_MAP[selectedColorName];

    // 判定ライン接近度（0〜1）：近いほど外光と先端が明るく光る
    const distToLine = ROLL_HEIGHT - yBottom;
    const glowZone = ROLL_HEIGHT * 0.28;
    const proximity = distToLine <= 0
        ? 1
        : (distToLine < glowZone ? 1 - distToLine / glowZone : 0);

    // 伴奏自動演奏（スキップ）
    if (currentMode === 'rhythm' && onEv && isAutoPlayNote(onEv)) {
        ctx.fillStyle = 'rgba(205, 192, 174, 0.16)';
        fillRoundRect(ctx, drawX, drawY, drawW, renderHeight, 4);
        ctx.fillStyle = 'rgba(240, 228, 208, 0.26)';
        ctx.fillRect(drawX + 1, drawY + renderHeight - 2, Math.max(0, drawW - 2), 2);
        return;
    }

    // MISSノーツ
    if (currentMode === 'rhythm' && onEv && onEv.result === 'MISS') {
        ctx.fillStyle = 'rgba(108, 98, 92, 0.36)';
        fillRoundRect(ctx, drawX, drawY, drawW, renderHeight, 4);
        return;
    }

    // 判定済みノーツ（薄いアイボリーの光で余韻を残す）
    if (currentMode === 'rhythm' && onEv && onEv.judged) {
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = colorTheme.light;
        fillRoundRect(ctx, drawX - 1.5, drawY - 1, drawW + 3, renderHeight + 2, 5);
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(250, 240, 218, 0.34)';
        fillRoundRect(ctx, drawX, drawY, drawW, renderHeight, 4);
        return;
    }

    // --- 通常ノーツ（擬似グロー＋ベベル立体感＋ガラス光沢＋先端白芯） ---
    // 1. 外側の柔らかい擬似グロー（shadowBlur不使用で軽量）
    ctx.globalAlpha = 0.14 + proximity * 0.22;
    ctx.fillStyle = colorTheme.light;
    fillRoundRect(ctx, drawX - 2, drawY - 1.5, drawW + 4, renderHeight + 3, 6);
    ctx.globalAlpha = 1;

    // 2. 外枠（立体感のベース・陰影）
    ctx.fillStyle = layoutItem.isBlack ? '#1f1815' : colorTheme.dark;
    fillRoundRect(ctx, drawX, drawY, drawW, renderHeight, 4);

    // 3. 内側本体面（白鍵は明るく、黒鍵は深みのある宝石色に差別化）
    const innerX = drawX + 1;
    const innerY = drawY + 1;
    const innerW = Math.max(1, drawW - 2);
    const innerH = Math.max(1, renderHeight - 2);

    ctx.fillStyle = layoutItem.isBlack ? colorTheme.dark : colorTheme.base;
    ctx.fillRect(innerX, innerY, innerW, innerH);

    // 4. 立体ベベル（右側の薄い陰影と左側の光沢面）
    const sideW = Math.max(1, innerW * 0.24);
    ctx.fillStyle = 'rgba(20, 14, 12, 0.18)';
    ctx.fillRect(innerX + innerW - sideW, innerY, sideW, innerH);

    ctx.fillStyle = layoutItem.isBlack ? 'rgba(255, 246, 228, 0.16)' : 'rgba(255, 250, 238, 0.28)';
    ctx.fillRect(innerX + Math.max(0, innerW * 0.12), innerY, Math.max(1, innerW * 0.26), innerH);

    // 長いノーツは中央に繊細な光スジを通して上質感を追加
    if (innerH > 26 && innerW >= 6) {
        ctx.fillStyle = 'rgba(255, 248, 232, 0.18)';
        ctx.fillRect(innerX + innerW * 0.5 - 0.5, innerY + 4, 1, Math.max(0, innerH - 10));
    }

    // 上端の細いエッジハイライト
    ctx.fillStyle = 'rgba(255, 248, 232, 0.28)';
    ctx.fillRect(innerX, innerY, innerW, 1);

    // 5. 先端（判定ライン側）の明るいキャップと白芯
    const capH = Math.min(5, innerH);
    ctx.fillStyle = colorTheme.light;
    ctx.fillRect(innerX, innerY + innerH - capH, innerW, capH);

    ctx.globalAlpha = 0.55 + proximity * 0.45;
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(innerX, innerY + innerH - 2, innerW, 2);
    ctx.globalAlpha = 1;
}
requestAnimationFrame(draw);

// --- 8. ストーリーモード（ノベル＋リズムゲーム） ---
// オープニング〜だい1しょう 1話：ケンとバンのケンカ
// セリフは「Pianist 物語メモ（編集可）」の文面そのまま。
// 演奏は既存のリズムゲームの仕組み（判定・結果画面）を使う。
const STORY_EP1_STEPS = [
    { speaker: 'ナレーション', cinematic: true, cinematicTitle: true, bg: 1, text: 'ピアニスト' },
    { speaker: 'ナレーション', cinematic: true, bg: 1, text: 'それは人々の心をいやす\nまほうの音色をあつかう者。' },
    { speaker: 'ナレーション', cinematic: true, bg: 1, text: 'かれらは人々のなやみを聞き、\nいやしの音色で人々をすくう。' },
    { speaker: 'ナレーション', cinematic: true, bg: 2, text: 'この小さな町にも、\n一人のみならいピアニストの少女がいる。' },
    { speaker: 'ナレーション', cinematic: true, bg: 3, text: '名前は「ピノ」' },
    { speaker: 'ナレーション', cinematic: true, bg: 3, text: 'かのじょの夢は、いつか世界中の人々の心をいやす\nさいこうのピアニストになることだ。' },
    { speaker: 'ナレーション', cinematic: true, bg: 3, text: '先生にピアノをならいながら、\n今日もれんしゅうにはげんでいる。' },
    { bg: 3, speaker: 'ピノ', emotion: 'default', text: '「よし！いちにんまえのピアニストめざして、ピアノがんばるぞ！」' },
    { bg: 3, speaker: 'ナレーション', text: 'さて、今日もかのじょたちのお店に、なやめるお客がやって来たようだ。' },
    { bg: 4, type: 'title', chapter: 'だい1しょう：みならいピアニスト　ピノ', title: 'だい1話：ケンとバンのケンカ' },
    { bg: 5, stopBgm: true, se: 'sound/door_bell_chiming.mp3', speaker: 'ト書き', cast: { 'ピノ': 'default' }, text: 'カランコロン、ドアの鐘が鳴る。' },
    { bg: 5, speaker: '先生', cast: { 'ピノ': 'default' }, text: '「いらっしゃい。\nあら、あなたはピノのお友達の」' },
    { bg: 5, speaker: 'ケン', cast: { 'ピノ': 'worried', 'ケン': 'worried' }, text: '「ピノ。ボク、どうしたらいいんだろう…」' },
    { bg: 5, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'ケン': 'worried' }, text: '「ケン、どうしたの？」' },
    { bg: 5, speaker: 'ケン', cast: { 'ピノ': 'worried', 'ケン': 'sad' }, text: '「…バンとケンカしちゃった。\nなかなおりしたいのに、うまく言い出せなくて…」' },
    { bg: 5, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'ケン': 'sad' }, text: '「そっか…」' },
    { bg: 5, speaker: '先生', cast: { 'ピノ': 'surprised', 'ケン': 'sad' }, text: '「ピノ、ピアニストのでばんよ！」' },
    { bg: 5, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'ケン': 'surprised' }, text: '「はい！今からバンのとこ行こう！2人に聞いてほしい曲があるの」' },
    { bg: 5, speaker: 'ケン', cast: { 'ピノ': 'default', 'ケン': 'sad' }, text: '「うん…」' },
    { bg: 6, speaker: 'バン', cast: { 'ピノ': 'worried', 'ケン': 'sad', 'バン': 'angry' }, text: '「ピノ！と…ケンか。なにしにきたんだよ」' },
    { bg: 6, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'ケン': 'sad', 'バン': 'angry' }, text: '「ケン！バン！今から私がピアノをひくから、2人は聞いてて」' },
    { bg: 6, type: 'play', cast: { 'ピノ': 'default', 'ケン': 'sad', 'バン': 'angry' }, text: '♪ えんそう：やさしいきょく ♪', songFile: 'mary.mid', songTitle: 'メリーさんのひつじ' },
    { bg: 6, light: true, speaker: 'ケン', cast: { 'ピノ': 'default', 'ケン': 'surprised', 'バン': 'surprised' }, text: '「なんてキレイな音なんだろ」' },
    { bg: 6, light: true, speaker: 'バン', cast: { 'ピノ': 'default', 'ケン': 'default', 'バン': 'default' }, text: '「ね！ほんとに！なんかモヤモヤがなくなったかも」' },
    { bg: 6, light: true, speaker: 'ケンとバン', speakers: ['ケン', 'バン'], cast: { 'ピノ': 'default', 'ケン': 'shy', 'バン': 'shy' }, text: '………' },
    { bg: 6, light: true, speaker: 'バン', cast: { 'ピノ': 'default', 'ケン': 'shy', 'バン': 'sad' }, text: '「……ごめん、ケン」' },
    { bg: 6, light: true, speaker: 'ケン', cast: { 'ピノ': 'default', 'ケン': 'sad', 'バン': 'shy' }, text: '「ううん！ぼくも、ごめん！」' },
    { bg: 6, light: true, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, finalLine: true, endText: 'だい1話　おわり', text: '「よかった。なかなおりできたね」' }
];
// だい2話：おじいちゃんと星空
// 背景：店=1_1BG.jpg（bg:5）、おじいちゃんの家は演奏前=2_1BG.jpg星なし（bg:7）、演奏後=2_2BG.jpg星あり（bg:8）。
const STORY_EP2_STEPS = [
    { bg: 4, type: 'title', chapter: 'だい1しょう：みならいピアニスト　ピノ', title: 'だい2話：おじいちゃんと星空' },
    { bg: 5, speaker: 'ケン', cast: { 'ピノ': 'default', 'ケン': 'default' }, text: '「ふーん、じゃあピノはまだ『みならい』ピアニストなんだね。」' },
    { bg: 5, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'ケン': 'default' }, text: '「そうなの。いちにんまえになるには、『しけん』に　ごうかく　しないといけないんだって」' },
    { bg: 5, se: 'sound/door_bell_chiming.mp3', speaker: 'ト書き', cast: { 'ピノ': 'default', 'ケン': 'default' }, text: 'カランコロン、ドアの鐘が鳴る。' },
    { bg: 5, speaker: '先生', cast: { 'ピノ': 'default', 'ケン': 'default' }, text: '「あら、今度はバンじゃない。いらっしゃい」' },
    { bg: 5, speaker: 'バン', cast: { 'ピノ': 'default', 'バン': 'worried' }, text: '「ピノ、おねがいがあるんだ」' },
    { bg: 5, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'バン': 'worried' }, text: '「なあに、バン？」' },
    { bg: 5, speaker: 'バン', cast: { 'ピノ': 'worried', 'バン': 'sad' }, text: '「じつはボクのおじいちゃん、さいきん元気がなくて…\nおじいちゃんは星空が大好きだから見せてあげたいけど。さいきんずっと星が見えなくてさ…」' },
    { bg: 5, speaker: '先生', cast: { 'ピノ': 'surprised', 'バン': 'worried' }, text: '「なるほど。\nピアノできらきら星をひいたら、空に星がもどってくるかもしれないわね」' },
    { bg: 5, speaker: 'バン', cast: { 'ピノ': 'default', 'バン': 'worried' }, text: '「ほんと？ ピノ！おねがいできる？」' },
    { bg: 5, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'バン': 'default' }, text: '「うん！まかせて！\nじゃあ、おじいちゃんの家に行こう！」' },
    { bg: 7, blackoutBefore: true, speaker: 'おじいちゃん', cast: { 'ピノ': 'default', 'バン': 'default', 'おじいちゃん': 'sad' }, text: '「バン、ピノちゃん。どうしたんじゃ、こんな夜に」' },
    { bg: 7, speaker: 'バン', cast: { 'ピノ': 'default', 'バン': 'default', 'おじいちゃん': 'sad' }, text: '「おじいちゃんに、星空を見せたくて」' },
    { bg: 7, speaker: 'おじいちゃん', cast: { 'ピノ': 'worried', 'バン': 'worried', 'おじいちゃん': 'sad' }, text: '「星空か……見れたらうれしいが\nさいきんは、空を見ても星が見えんのう」' },
    { bg: 7, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'バン': 'default', 'おじいちゃん': 'sad' }, text: '「おじいちゃん、わたしにまかせて！\n聞いててください。きらきら星をひきますね」' },
    { bg: 7, type: 'play', cast: { 'ピノ': 'default', 'バン': 'default', 'おじいちゃん': 'sad' }, text: '♪ えんそう：きらきら星 ♪', songFile: 'twinkle.mid', songTitle: 'きらきら星' },
    { bg: 8, light: true, speaker: 'おじいちゃん', cast: { 'ピノ': 'default', 'バン': 'surprised', 'おじいちゃん': 'surprised' }, text: '「おお…星が…星がいっぱいじゃ。\nこんなにきれいな星空を見たのはひさしぶりじゃな…ははは」' },
    { bg: 8, light: true, speaker: 'バン', cast: { 'ピノ': 'default', 'バン': 'default', 'おじいちゃん': 'default' }, text: '「やった！ おじいちゃん、わらった！」' },
    { bg: 8, light: true, speaker: 'おじいちゃん', cast: { 'ピノ': 'shy', 'バン': 'default', 'おじいちゃん': 'default' }, text: '「ありがとう、バン。ピノちゃんも」' },
    { bg: 8, light: true, speaker: 'ピノ', emotion: 'shy', cast: { 'ピノ': 'shy', 'バン': 'default', 'おじいちゃん': 'default' }, text: '「いえいえ！どういたしまして」' },
    { bg: 8, light: true, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, finalLine: true, endText: 'だい2話　おわり', text: '「よかった。星も、おじいちゃんの元気も、もどってきたね」' }
];
let currentStorySteps = STORY_EP1_STEPS;
// スプライトシート（json/pino_sprite_sheet.json と同じ並び）
const PINO_SPRITE = {
    src: 'images/pino_sprite_sheet.png',
    frameW: 469,
    frameH: 602,
    cols: 3,
    rows: 2,
    frames: {
        default: { x: 0, y: 0 },
        worried: { x: 469, y: 0 },
        surprised: { x: 938, y: 0 },
        sad: { x: 0, y: 602 },
        angry: { x: 469, y: 602 },
        shy: { x: 938, y: 602 }
    }
};
// ケン（5種・angryなし）／バン（6種）のスプライトシート
// json/ken_sprite_sheet.json・json/ban_sprite_sheet.json と同じ並び
const KEN_SPRITE = {
    src: 'images/ken_sprite_sheet.png',
    frameW: 244,
    frameH: 580,
    cols: 5,
    rows: 1,
    frames: {
        default: { x: 0, y: 0 },
        worried: { x: 244, y: 0 },
        surprised: { x: 488, y: 0 },
        sad: { x: 732, y: 0 },
        shy: { x: 976, y: 0 }
    }
};
const BAN_SPRITE = {
    src: 'images/ban_sprite_sheet.png',
    frameW: 222,
    frameH: 580,
    cols: 6,
    rows: 1,
    frames: {
        default: { x: 0, y: 0 },
        worried: { x: 222, y: 0 },
        surprised: { x: 444, y: 0 },
        sad: { x: 666, y: 0 },
        angry: { x: 888, y: 0 },
        shy: { x: 1110, y: 0 }
    }
};
// おじいちゃん（3種：笑／驚き／悲しい）
// json/ojichan_sprite_sheet.json と同じ並び
const OJICHAN_SPRITE = {
    src: 'images/ojichan_sprite_sheet.png',
    frameW: 386,
    frameH: 580,
    cols: 3,
    rows: 1,
    frames: {
        default: { x: 0, y: 0 },
        surprised: { x: 386, y: 0 },
        sad: { x: 772, y: 0 }
    }
};
const STORY_SPRITES = { 'ピノ': PINO_SPRITE, 'ケン': KEN_SPRITE, 'バン': BAN_SPRITE, 'おじいちゃん': OJICHAN_SPRITE };
const storyOverlay = document.getElementById('story-overlay');
const storyBgDiv = document.getElementById('story-bg');
const storyLightDiv = document.getElementById('story-light');
const storyBgLayers = storyBgDiv.querySelectorAll('.story-bg-layer');
let storyCurrentBg = 0;

// ストーリー背景を先読みしておく（ディゾルブ時に遅れないように）
const preloadStoryBg = () => {
    ['images/opening1.jpeg', 'images/opening2.jpeg', 'images/opening3.jpeg', 'images/title_BG.jpeg', 'images/1_1BG.jpg', 'images/1_2BG.jpg', 'images/2_1BG.jpg', 'images/2_2BG.jpg', 'images/ken_sprite_sheet.png', 'images/ban_sprite_sheet.png', 'images/ojichan_sprite_sheet.png', 'images/enso_front.png', 'images/enso_end.png', 'images/light_notes.png'].forEach((src) => {
        const img = new Image();
        img.src = src;
    });
    ['sound/door_bell_chiming.mp3'].forEach((src) => {
        const audio = new Audio(src);
        audio.preload = 'auto';
    });
    ['mp4/enso_front.mp4', 'mp4/enso_end.mp4'].forEach((src) => {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.src = src;
    });
};
if ('requestIdleCallback' in window) {
    requestIdleCallback(preloadStoryBg);
} else {
    setTimeout(preloadStoryBg, 1000);
}

// 背景をディゾルブで切り替える（0 = 背景なしへフェードアウト）
// ズーム/PAN（is-moving）はフェードアウトが終わるまで外さない。
// 先に外すと拡大した画像が一瞬で元のサイズに戻ってガクッと見えるため。
const storyBgMotionTimers = Array(storyBgLayers.length).fill(null);
function setStoryBackground(bg) {
    const next = bg || 0;
    if (next === storyCurrentBg) return;
    storyCurrentBg = next;
    storyBgLayers.forEach((layer, i) => {
        if (i + 1 === next) {
            if (storyBgMotionTimers[i]) {
                clearTimeout(storyBgMotionTimers[i]);
                storyBgMotionTimers[i] = null;
            }
            layer.classList.add('is-moving');
            layer.classList.add('is-active');
        } else if (layer.classList.contains('is-active')) {
            layer.classList.remove('is-active');
            if (storyBgMotionTimers[i]) clearTimeout(storyBgMotionTimers[i]);
            storyBgMotionTimers[i] = setTimeout(() => {
                storyBgMotionTimers[i] = null;
                if (!layer.classList.contains('is-active')) {
                    layer.classList.remove('is-moving');
                }
            }, 1600);
        }
    });
    storyBgDiv.classList.toggle('has-bg', next !== 0);
}

// ストーリー開始・終了時に背景状態をリセットする（次回の動きを最初からに）
function resetStoryBackground() {
    storyCurrentBg = 0;
    storyBgLayers.forEach((layer, i) => {
        if (storyBgMotionTimers[i]) {
            clearTimeout(storyBgMotionTimers[i]);
            storyBgMotionTimers[i] = null;
        }
        layer.classList.remove('is-active', 'is-moving');
    });
    storyBgDiv.classList.remove('has-bg');
    void storyBgDiv.offsetWidth;
}

// オープニングBGM（sound/BGM_1.mp3）。ストーリー開始の操作を起点に再生し、
// 第1章本編が始まるところ（背景が消えるところ）でフェードアウトする。
const STORY_BGM_VOLUME = 0.35;
let storyBgm = null;
let storyBgmFadeTimer = null;
function ensureStoryBgm() {
    if (!storyBgm) {
        storyBgm = new Audio('sound/BGM_1.mp3');
        storyBgm.loop = true;
        storyBgm.preload = 'auto';
        storyBgm.volume = 0;
    }
    return storyBgm;
}
function fadeStoryBgm(targetVolume, durationMs, onDone) {
    const audio = ensureStoryBgm();
    if (storyBgmFadeTimer) {
        clearInterval(storyBgmFadeTimer);
        storyBgmFadeTimer = null;
    }
    const startVolume = audio.volume;
    const startTime = performance.now();
    storyBgmFadeTimer = setInterval(() => {
        const t = Math.min(1, (performance.now() - startTime) / durationMs);
        audio.volume = startVolume + (targetVolume - startVolume) * t;
        if (t >= 1) {
            clearInterval(storyBgmFadeTimer);
            storyBgmFadeTimer = null;
            if (onDone) onDone();
        }
    }, 50);
}
function startStoryBgm() {
    const audio = ensureStoryBgm();
    audio.currentTime = 0;
    const playPromise = audio.play();
    if (playPromise) playPromise.catch(() => {});
    fadeStoryBgm(STORY_BGM_VOLUME, 1500);
}
function stopStoryBgm() {
    if (!storyBgm || storyBgm.paused) return;
    fadeStoryBgm(0, 1500, () => {
        storyBgm.pause();
        storyBgm.currentTime = 0;
    });
}
// BGM_1を途中から再開する（2話・演奏後の星あり空の場面用）。
// 再生中なら音量を戻すだけなので、ステップが進んでも頭に戻らない。
function resumeStoryBgm() {
    const audio = ensureStoryBgm();
    if (!audio.paused) {
        fadeStoryBgm(STORY_BGM_VOLUME, 1500);
        return;
    }
    const playPromise = audio.play();
    if (playPromise) playPromise.catch(() => {});
    fadeStoryBgm(STORY_BGM_VOLUME, 1500);
}

// 1話BGM（sound/BGM_2nichijo.mp3）。本編開始からループ再生し、
// 演奏中と1話終了後は止める。結果後に物語へ戻ると再開する。
let storyEp1Bgm = null;
let storyEp1BgmFadeTimer = null;
function ensureStoryEp1Bgm() {
    if (!storyEp1Bgm) {
        storyEp1Bgm = new Audio('sound/BGM_2nichijo.mp3');
        storyEp1Bgm.loop = true;
        storyEp1Bgm.preload = 'auto';
        storyEp1Bgm.volume = 0;
    }
    return storyEp1Bgm;
}
function fadeStoryEp1Bgm(targetVolume, durationMs, onDone) {
    const audio = ensureStoryEp1Bgm();
    if (storyEp1BgmFadeTimer) {
        clearInterval(storyEp1BgmFadeTimer);
        storyEp1BgmFadeTimer = null;
    }
    const startVolume = audio.volume;
    const startTime = performance.now();
    storyEp1BgmFadeTimer = setInterval(() => {
        const t = Math.min(1, (performance.now() - startTime) / durationMs);
        audio.volume = startVolume + (targetVolume - startVolume) * t;
        if (t >= 1) {
            clearInterval(storyEp1BgmFadeTimer);
            storyEp1BgmFadeTimer = null;
            if (onDone) onDone();
        }
    }, 50);
}
function startStoryEp1Bgm() {
    const audio = ensureStoryEp1Bgm();
    if (!audio.paused) {
        fadeStoryEp1Bgm(STORY_BGM_VOLUME, 1500);
        return;
    }
    const playPromise = audio.play();
    if (playPromise) playPromise.catch(() => {});
    fadeStoryEp1Bgm(STORY_BGM_VOLUME, 1500);
}
function stopStoryEp1Bgm(resetPosition) {
    if (!storyEp1Bgm || storyEp1Bgm.paused) return;
    fadeStoryEp1Bgm(0, 1500, () => {
        storyEp1Bgm.pause();
        if (resetPosition) storyEp1Bgm.currentTime = 0;
    });
}
// 2話・おじいちゃんの家BGM（sound/suzumuai.mp3）。星なし空の場面に
// 移動したら日常BGMからクロスフェードする。演奏後（星あり空）はBGM_1。
let storySuzumuaiBgm = null;
let storySuzumuaiBgmFadeTimer = null;
function ensureStorySuzumuaiBgm() {
    if (!storySuzumuaiBgm) {
        storySuzumuaiBgm = new Audio('sound/suzumuai.mp3');
        storySuzumuaiBgm.loop = true;
        storySuzumuaiBgm.preload = 'auto';
        storySuzumuaiBgm.volume = 0;
    }
    return storySuzumuaiBgm;
}
function fadeStorySuzumuaiBgm(targetVolume, durationMs, onDone) {
    const audio = ensureStorySuzumuaiBgm();
    if (storySuzumuaiBgmFadeTimer) {
        clearInterval(storySuzumuaiBgmFadeTimer);
        storySuzumuaiBgmFadeTimer = null;
    }
    const startVolume = audio.volume;
    const startTime = performance.now();
    storySuzumuaiBgmFadeTimer = setInterval(() => {
        const t = Math.min(1, (performance.now() - startTime) / durationMs);
        audio.volume = startVolume + (targetVolume - startVolume) * t;
        if (t >= 1) {
            clearInterval(storySuzumuaiBgmFadeTimer);
            storySuzumuaiBgmFadeTimer = null;
            if (onDone) onDone();
        }
    }, 50);
}
function startStorySuzumuaiBgm() {
    const audio = ensureStorySuzumuaiBgm();
    if (!audio.paused) {
        fadeStorySuzumuaiBgm(STORY_BGM_VOLUME, 1500);
        return;
    }
    const playPromise = audio.play();
    if (playPromise) playPromise.catch(() => {});
    fadeStorySuzumuaiBgm(STORY_BGM_VOLUME, 1500);
}
function stopStorySuzumuaiBgm(resetPosition) {
    if (!storySuzumuaiBgm || storySuzumuaiBgm.paused) return;
    fadeStorySuzumuaiBgm(0, 1500, () => {
        storySuzumuaiBgm.pause();
        if (resetPosition) storySuzumuaiBgm.currentTime = 0;
    });
}
function stopAllStoryBgm() {
    stopStoryBgm();
    stopStoryEp1Bgm(true);
    stopStorySuzumuaiBgm(true);
}
const storyChapterDiv = document.getElementById('story-chapter');
const storyCinematicDiv = document.getElementById('story-cinematic');
const storyCinematicChapterDiv = document.getElementById('story-cinematic-chapter');
const storyCinematicTextDiv = document.getElementById('story-cinematic-text');
const storyCinematicHintDiv = document.getElementById('story-cinematic-hint');
const storyStageDiv = document.getElementById('story-stage');
const storyPinoDiv = document.getElementById('story-pino');
const storyCharDivs = {
    'ピノ': storyPinoDiv,
    'ケン': document.getElementById('story-ken'),
    'バン': document.getElementById('story-ban'),
    'おじいちゃん': document.getElementById('story-ojichan')
};
const storyEndTextDiv = document.getElementById('story-end-text');
const storyNameDiv = document.getElementById('story-name');
const storyTextDiv = document.getElementById('story-text');
const storyNextDiv = document.getElementById('story-next');
let storyActive = false;
let storyIndex = 0;
let storyWaitingResult = false;
let storyPlayFailed = false;
let storyFadeTimers = [];
const blackoutDiv = document.getElementById('blackout');
let storyBlackoutTransition = false;
let storyBlackoutApplied = false;

function clearStoryTimers() {
    while (storyFadeTimers.length > 0) {
        clearTimeout(storyFadeTimers.pop());
    }
}

function setCharEmotion(name, emotion) {
    const sprite = STORY_SPRITES[name];
    const div = storyCharDivs[name];
    if (!sprite || !div) return;
    // ケンにはangryがないのでworriedで代替。その他はdefaultへ
    const frame = sprite.frames[emotion]
        || (emotion === 'angry' ? sprite.frames.worried : null)
        || sprite.frames.default;
    // background-size をシート全体に合わせ、位置を割合で指定する
    const posX = sprite.cols > 1 ? (frame.x / sprite.frameW) / (sprite.cols - 1) * 100 : 0;
    const posY = sprite.rows > 1 ? (frame.y / sprite.frameH) / (sprite.rows - 1) * 100 : 0;
    div.style.backgroundImage = `url(${sprite.src})`;
    div.style.backgroundSize = `${sprite.cols * 100}% ${sprite.rows * 100}%`;
    div.style.backgroundPosition = `${posX}% ${posY}%`;
}

function setPinoEmotion(emotion) {
    setCharEmotion('ピノ', emotion);
}

// 会話シーンの立ち絵：ピノ左固定、その他は右。
// castにいるキャラを表示し、話していない側は少し暗くする。
// ト書き（地の文）では全員そのまま、画面外の話者（先生）では全員少し暗く。
function showStoryCast(step) {
    const cast = step.cast || {};
    const isNarration = step.speaker === 'ナレーション' || step.speaker === 'ト書き';
    let hasOther = false;
    Object.keys(storyCharDivs).forEach((name) => {
        const div = storyCharDivs[name];
        if (Object.prototype.hasOwnProperty.call(cast, name)) {
            setCharEmotion(name, cast[name] || 'default');
            div.classList.add('is-visible');
            div.classList.toggle('is-dim', !isNarration && step.speaker !== name && !(step.speakers && step.speakers.includes(name)));
            if (name !== 'ピノ') hasOther = true;
        } else {
            div.classList.remove('is-visible', 'is-dim');
        }
    });
    storyStageDiv.classList.toggle('has-other', hasOther);
    // その話の最後のセリフ：ピノ中央・大きめ、右に終幕文字
    storyStageDiv.classList.toggle('is-final', step.finalLine === true);
    storyEndTextDiv.textContent = step.finalLine ? (step.endText || '') : '';
    storyEndTextDiv.classList.toggle('is-visible', step.finalLine === true);
}

function hideStoryCast() {
    Object.values(storyCharDivs).forEach((div) => div.classList.remove('is-visible', 'is-dim'));
    storyStageDiv.classList.remove('has-other', 'is-final');
    storyEndTextDiv.classList.remove('is-visible');
}

function showStoryStep() {
    const step = currentStorySteps[storyIndex];
    // 場面転換（1話：店→広場／blackoutBefore指定）はキャラ含めて一旦暗転する
    if (((step.bg === 6 && storyCurrentBg === 5) || step.blackoutBefore === true) && !storyBlackoutApplied) {
        storyBlackoutApplied = true;
        storyBlackoutTransition = true;
        blackoutDiv.classList.add('is-active');
        setTimeout(() => {
            if (!storyActive) {
                blackoutDiv.classList.remove('is-active');
                storyBlackoutApplied = false;
                storyBlackoutTransition = false;
                return;
            }
            // 暗転中に背景を即時切替（ディゾルブを見せない）
            storyBgDiv.classList.add('is-instant');
            showStoryStep();
            setTimeout(() => {
                storyBgDiv.classList.remove('is-instant');
                blackoutDiv.classList.remove('is-active');
                setTimeout(() => {
                    storyBlackoutApplied = false;
                    storyBlackoutTransition = false;
                }, 650);
            }, 60);
        }, 650);
        return;
    }
    clearStoryTimers();
    storyOverlay.style.display = 'flex';
    storyPlayFailed = false;
    setStoryBackground(step.bg || 0);
    // 演奏後、光の楽譜オーバーレイを背景の上に漂わせる（light指定のステップのみ）
    storyLightDiv.classList.toggle('is-visible', step.light === true);
    // 効果音（se指定のステップ表示時に再生）
    if (step.se) {
        const seAudio = new Audio(step.se);
        seAudio.volume = 0.8;
        const sePromise = seAudio.play();
        if (sePromise) sePromise.catch(() => {});
    }
    if (step.stopBgm) {
        stopStoryBgm();
        startStoryEp1Bgm();
    } else if (!step.bg) {
        stopStoryBgm();
    }
    if (step.type === 'end') {
        stopStoryBgm();
        stopStoryEp1Bgm(true);
        stopStorySuzumuaiBgm(true);
    } else if (currentStorySteps === STORY_EP2_STEPS && step.bg === 8) {
        // 演奏後（星あり空）は BGM_1 に切り替える
        stopStoryEp1Bgm(false);
        stopStorySuzumuaiBgm(false);
        resumeStoryBgm();
    } else if (currentStorySteps === STORY_EP2_STEPS && step.bg === 7) {
        // おじいちゃんの家（星なし空）は suzumuai にクロスフェード
        stopStoryBgm();
        stopStoryEp1Bgm(false);
        startStorySuzumuaiBgm();
    } else if ((step.bg >= 5 && step.bg <= 8) && !step.stopBgm) {
        stopStorySuzumuaiBgm(false);
        startStoryEp1Bgm();
    }

    const isCinematic = step.type === 'title' || step.cinematic === true || step.type === 'end';
    if (isCinematic) {
        storyOverlay.classList.add('mode-cinematic');
        storyChapterDiv.textContent = '';
        hideStoryCast();

        const displayText = step.type === 'title' ? step.title : step.text;
        storyCinematicChapterDiv.textContent = step.chapter || '';
        storyCinematicTextDiv.textContent = displayText;
        storyCinematicTextDiv.classList.toggle('is-title', step.type === 'title' || step.type === 'end' || step.cinematicTitle === true);
        storyCinematicHintDiv.textContent = step.type === 'end' ? 'クリックで もどる' : 'クリックで スキップ';

        // フェード演出を再始動
        storyCinematicDiv.classList.remove('is-visible', 'is-fading-out');
        void storyCinematicDiv.offsetWidth;

        const fadeInTimer = setTimeout(() => {
            if (!storyActive || storyOverlay.style.display !== 'flex') return;
            storyCinematicDiv.classList.add('is-visible');
        }, 40);
        storyFadeTimers.push(fadeInTimer);

        if (step.type !== 'end') {
            const fadeMs = 1500;
            const gapMs = 450;
            const holdMs = ((step.type === 'title' || step.cinematicTitle === true)
                ? 2600
                : Math.min(5600, Math.max(2400, 1100 + displayText.length * 90))) + 1000;

            const fadeOutTimer = setTimeout(() => {
                if (!storyActive || storyOverlay.style.display !== 'flex') return;
                storyCinematicDiv.classList.remove('is-visible');
                storyCinematicDiv.classList.add('is-fading-out');
            }, 40 + fadeMs + holdMs);
            storyFadeTimers.push(fadeOutTimer);

            const nextTimer = setTimeout(() => {
                if (!storyActive || storyOverlay.style.display !== 'flex') return;
                storyIndex++;
                if (storyIndex >= currentStorySteps.length) {
                    endStoryToTitle('episode');
                    return;
                }
                showStoryStep();
            }, 40 + fadeMs + holdMs + fadeMs + gapMs);
            storyFadeTimers.push(nextTimer);
        }
        return;
    }

    storyOverlay.classList.remove('mode-cinematic');
    storyCinematicDiv.classList.remove('is-visible', 'is-fading-out');
    storyTextDiv.classList.remove('story-title-text');

    if (step.type === 'play') {
        storyChapterDiv.textContent = 'えんそう';
        if (step.cast) showStoryCast({ ...step, speaker: 'ピノ' });
        else {
            setPinoEmotion('default');
            storyPinoDiv.classList.add('is-visible');
            storyPinoDiv.classList.remove('is-dim');
        }
        storyNameDiv.textContent = '';
        storyTextDiv.textContent = '';
        storyNextDiv.textContent = 'クリックで えんそうスタート ♪';
        return;
    }

    storyChapterDiv.textContent = '';
    if (step.cast) {
        showStoryCast(step);
    } else if (step.speaker === 'ピノ') {
        hideStoryCast();
        setPinoEmotion(step.emotion || 'default');
        storyPinoDiv.classList.add('is-visible');
    } else {
        hideStoryCast();
    }
    const isNarration = step.speaker === 'ナレーション' || step.speaker === 'ト書き';
    storyNameDiv.textContent = isNarration ? '' : step.speaker;
    storyTextDiv.textContent = isNarration ? step.text : step.text.replace(/^「([\s\S]*)」$/, '$1');
    storyTextDiv.classList.toggle('story-narration', isNarration);
    storyNextDiv.textContent = step.finalLine ? 'クリックで もどる' : 'クリックで つぎへ ▼';
}

// 演奏前後の動画演出（ホワイトアウトで繋ぐ。クリックでスキップ）
const ensoOverlay = document.getElementById('enso-overlay');
const ensoVideo = document.getElementById('enso-video');
const ensoImage = document.getElementById('enso-image');
const ensoSongTitle = document.getElementById('enso-song-title');
const whiteoutDiv = document.getElementById('whiteout');
// 演奏前後演出・曲名カードで鍵盤入力を受けたときの動作（スキップ／選択確定）
let ensoNoteAction = null;
const WHITEOUT_MS = 700;

function waitMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fadeWhiteIn() {
    whiteoutDiv.classList.add('is-active');
    await waitMs(WHITEOUT_MS);
}

async function fadeWhiteOut() {
    whiteoutDiv.classList.remove('is-active');
    await waitMs(WHITEOUT_MS);
}

function hideEnsoOverlay() {
    ensoVideo.pause();
    ensoOverlay.classList.remove('is-visible', 'is-video', 'is-fallback', 'is-song-title');
    ensoOverlay.style.display = 'none';
}

// 動画をセットして表示する（ホワイトアウト中に呼ぶ想定）
function setupEnsoVideo(videoSrc, fallbackSrc) {
    ensoOverlay.classList.remove('is-fallback', 'is-song-title');
    ensoOverlay.classList.add('is-video');
    ensoImage.src = fallbackSrc;
    if (ensoVideo.getAttribute('src') !== videoSrc) {
        ensoVideo.src = videoSrc;
    }
    ensoVideo.currentTime = 0;
    ensoVideo.muted = false;
    ensoVideo.volume = 1;
    ensoOverlay.style.display = 'flex';
    ensoOverlay.classList.add('is-visible');
}

// 動画の再生完了（またはスキップ）を待つ。
// earlyWhiteoutSec > 0 のときは、終わり切るその秒数前に解決する
// （呼び出し側がホワイトアウトを始めるため、動画自体は止めない）。
// 読み込めない場合は静止画を約2.6秒表示して進む。
function waitEnsoVideo(earlyWhiteoutSec = 0) {
    return new Promise((resolve) => {
        let finished = false;
        let fallbackTimer = null;
        let safetyTimer = null;
        const cleanup = () => {
            ensoNoteAction = null;
            ensoOverlay.removeEventListener('click', onSkip);
            ensoVideo.removeEventListener('ended', finish);
            ensoVideo.removeEventListener('timeupdate', onTimeUpdate);
            ensoVideo.removeEventListener('error', onError);
            if (fallbackTimer) clearTimeout(fallbackTimer);
            if (safetyTimer) clearTimeout(safetyTimer);
        };
        const finish = () => {
            if (finished) return;
            finished = true;
            cleanup();
            resolve();
        };
        const onSkip = () => finish();
        const onTimeUpdate = () => {
            if (earlyWhiteoutSec > 0 && ensoVideo.duration &&
                ensoVideo.duration - ensoVideo.currentTime <= earlyWhiteoutSec) {
                finish();
            }
        };
        const showFallback = () => {
            if (finished) return;
            ensoOverlay.classList.remove('is-video');
            ensoOverlay.classList.add('is-fallback');
            fallbackTimer = setTimeout(finish, 2600);
        };
        const onError = () => showFallback();
        ensoNoteAction = finish;
        ensoOverlay.addEventListener('click', onSkip);
        ensoVideo.addEventListener('ended', finish);
        ensoVideo.addEventListener('timeupdate', onTimeUpdate);
        ensoVideo.addEventListener('error', onError);
        // 万一再生が始まらなくても詰まらないように
        safetyTimer = setTimeout(() => {
            if (ensoVideo.readyState < 2) showFallback();
            else finish();
        }, 12000);
        const playPromise = ensoVideo.play();
        if (playPromise && playPromise.catch) {
            playPromise.catch(() => {
                // 音あり自動再生がブロックされたら、mutedで開始してから音を有効化する
                ensoVideo.muted = true;
                const retryPromise = ensoVideo.play();
                if (retryPromise && retryPromise.catch) {
                    retryPromise.then(() => { ensoVideo.muted = false; }).catch(() => showFallback());
                }
            });
        }
    });
}

// ストーリー「かんたん」の自動演奏印を付ける。
// 左手（伴奏）は全部自動。右手は同時発音ごとに高い音から最大2音だけ判定対象に残し、
// 残らなかった音はガイド音として自動で鳴らす（判定なし・控えめ表示）。
function applyStoryDifficulty(difficulty) {
    recordedEvents.forEach(ev => { ev.isEasyAuto = false; });
    if (difficulty !== 'easy') return;
    const rightOns = [];
    recordedEvents.forEach(ev => {
        if (ev.type !== 'on') return;
        if (ev.isAccompaniment) ev.isEasyAuto = true;
        else rightOns.push(ev);
    });
    let group = [];
    const flushGroup = () => {
        if (group.length > 2) {
            group.slice().sort((a, b) => b.note - a.note).slice(2)
                .forEach(ev => { ev.isEasyAuto = true; });
        }
        group = [];
    };
    rightOns.forEach(ev => {
        if (group.length && ev.time - group[0].time > 1) flushGroup();
        group.push(ev);
    });
    flushGroup();
}

// 曲タイトルカード（title_BG＋曲名）を表示して、かんたん／ノーマルの選択を待つ
function waitSongTitleCard(songTitle) {
    return new Promise((resolve) => {
        ensoVideo.pause();
        ensoOverlay.classList.remove('is-video', 'is-fallback');
        ensoOverlay.classList.add('is-song-title');
        ensoSongTitle.textContent = songTitle || '';
        ensoOverlay.style.display = 'flex';
        ensoOverlay.classList.add('is-visible');
        const btnEasy = document.getElementById('btn-enso-easy');
        const btnNormal = document.getElementById('btn-enso-normal');
        btnEasy.classList.toggle('is-selected', storyPlayDifficulty === 'easy');
        btnNormal.classList.toggle('is-selected', storyPlayDifficulty === 'normal');
        const choose = (difficulty) => (e) => {
            if (e) e.stopPropagation();
            ensoNoteAction = null;
            btnEasy.removeEventListener('click', onEasy);
            btnNormal.removeEventListener('click', onNormal);
            storyPlayDifficulty = difficulty;
            localStorage.setItem('pianist_story_difficulty', difficulty);
            resolve(difficulty);
        };
        const onEasy = choose('easy');
        const onNormal = choose('normal');
        // 鍵盤入力では、前回選んだ難易度（枠表示中）で確定する
        ensoNoteAction = () => choose(storyPlayDifficulty)(null);
        btnEasy.addEventListener('click', onEasy);
        btnNormal.addEventListener('click', onNormal);
    });
}

// 演奏前：ホワイトアウト → enso_front.mp4 → ホワイトアウト → 曲タイトル → クリックで演奏へ
async function showEnsoFrontSequence(songTitle) {
    await fadeWhiteIn();
    storyOverlay.style.display = 'none';
    setupEnsoVideo('mp4/enso_front.mp4', 'images/enso_front.png');
    await fadeWhiteOut();
    await waitEnsoVideo(0);
    await fadeWhiteIn();
    const titlePromise = waitSongTitleCard(songTitle);
    await fadeWhiteOut();
    const difficulty = await titlePromise;
    applyStoryDifficulty(difficulty);
    hideEnsoOverlay();
}

// 演奏後：ホワイトアウト → enso_end.mp4（終わり切る前にホワイトアウト）
// 戻った先（ノベル）の表示と fadeWhiteOut は呼び出し側で行う
async function showEnsoEndSequence() {
    await fadeWhiteIn();
    resultOverlay.style.display = 'none';
    setupEnsoVideo('mp4/enso_end.mp4', 'images/enso_end.png');
    await fadeWhiteOut();
    await waitEnsoVideo(WHITEOUT_MS / 1000 + 0.2);
    await fadeWhiteIn();
    hideEnsoOverlay();
}

// 話数選択画面。本文ができたら available を true にする。
const STORY_EPISODES = [
    { id: 1, label: 'だい1話', title: 'ケンとバンのケンカ', available: true },
    { id: 2, label: 'だい2話', title: 'おじいちゃんと星空', available: true }
];
const episodeOverlay = document.getElementById('episode-overlay');
const episodeMessageDiv = document.getElementById('episode-message');
let episodeTransition = false;
const BLACKOUT_MS = 650;

async function fadeBlackIn() {
    blackoutDiv.classList.add('is-active');
    await waitMs(BLACKOUT_MS);
}

async function fadeBlackOut() {
    blackoutDiv.classList.remove('is-active');
    await waitMs(BLACKOUT_MS);
}

// タイトル →（暗転）→ 話数選択
async function openEpisodeSelect() {
    if (episodeTransition || storyStarting || storyActive) return;
    if (episodeOverlay.style.display === 'flex') return;
    episodeTransition = true;
    titleOverlay.style.pointerEvents = 'none';
    try {
        await fadeBlackIn();
        episodeMessageDiv.textContent = '';
        episodeOverlay.style.display = 'flex';
        titleOverlay.classList.add('hidden');
        await fadeBlackOut();
    } finally {
        titleOverlay.style.pointerEvents = '';
        episodeTransition = false;
    }
}

// 話数選択 →（暗転）→ タイトル
async function closeEpisodeSelectToTitle() {
    if (episodeTransition) return;
    episodeTransition = true;
    episodeOverlay.style.pointerEvents = 'none';
    try {
        await fadeBlackIn();
        episodeOverlay.style.display = 'none';
        titleOverlay.classList.remove('hidden');
        await fadeBlackOut();
    } finally {
        episodeOverlay.style.pointerEvents = '';
        episodeTransition = false;
    }
}

function selectStoryEpisode(episodeId) {
    if (episodeTransition || storyStarting || storyActive) return;
    const episode = STORY_EPISODES.find((ep) => ep.id === episodeId);
    if (!episode || !episode.available) {
        episodeMessageDiv.textContent = 'じゅんびちゅう';
        episodeMessageDiv.classList.remove('is-visible');
        void episodeMessageDiv.offsetWidth;
        episodeMessageDiv.classList.add('is-visible');
        return;
    }
    startStory(episodeId);
}

let storyStarting = false;
async function startStory(episodeId = 1) {
    if (storyStarting || storyActive || episodeTransition) return;
    storyStarting = true;
    titleOverlay.style.pointerEvents = 'none';
    try {
        // まずホワイトアウトして、白の中で画面を切り替える
        await fadeWhiteIn();
        clearStoryTimers();
        if (isPlaying) forceStopPlayback();
        if (isRecording) toggleRecording();
        releaseAllKeyboardNotes();
        storyActive = true;
        storyWaitingResult = false;
        storyIndex = 0;
        currentStorySteps = episodeId === 2 ? STORY_EP2_STEPS : STORY_EP1_STEPS;
        resetStoryBackground();
        episodeOverlay.style.display = 'none';
        titleOverlay.classList.add('hidden');
        // 白が明け始めるタイミングでBGMとオープニングを開始する
        // （fadeWhiteOutは白を外してから待つので、先に呼んでから開始処理を走らせる）
        const whiteOutPromise = fadeWhiteOut();
        // 1話はオープニングBGM、2話は章タイトルからなので日常BGM
        if (episodeId === 2) startStoryEp1Bgm();
        else startStoryBgm();
        showStoryStep();
        await whiteOutPromise;
    } finally {
        titleOverlay.style.pointerEvents = '';
        storyStarting = false;
    }
}

let storyEnding = false;
async function endStoryWithWhiteout() {
    if (storyEnding) return;
    storyEnding = true;
    await fadeWhiteIn();
    endStoryToTitle('episode');
    await fadeWhiteOut();
    storyEnding = false;
}

// destination: 'episode' = 話数選択画面へ戻る（見終わったとき）。
// それ以外（途中の「タイトル」ボタン等）は従来通りタイトル画面へ。
function endStoryToTitle(destination) {
    clearStoryTimers();
    blackoutDiv.classList.remove('is-active');
    storyBlackoutApplied = false;
    storyBlackoutTransition = false;
    storyActive = false;
    storyWaitingResult = false;
    document.body.classList.remove('story-performance');
    storyOverlay.classList.remove('mode-cinematic');
    storyCinematicDiv.classList.remove('is-visible', 'is-fading-out');
    hideStoryCast();
    storyLightDiv.classList.remove('is-visible');
    resetStoryBackground();
    stopAllStoryBgm();
    storyOverlay.style.display = 'none';
    if (destination === 'episode') {
        episodeMessageDiv.textContent = '';
        episodeOverlay.style.display = 'flex';
        titleOverlay.classList.add('hidden');
    } else {
        episodeOverlay.style.display = 'none';
        titleOverlay.classList.remove('hidden');
    }
}

let storyPlayStarting = false;
async function storyPlaySong(step) {
    if (storyPlayStarting) return;
    storyPlayStarting = true;
    clearStoryTimers();
    stopStoryBgm();
    stopStoryEp1Bgm(false);
    stopStorySuzumuaiBgm(false);
    storyNextDiv.textContent = 'よみこみ中…';
    try {
        const response = await fetch('songs/' + encodeURIComponent(step.songFile));
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const buffer = await response.arrayBuffer();
        // songs.json から拍子情報（timeSignature / pickupBeats）を引く。失敗しても演奏は続行
        let meterHint = null;
        try {
            const catalog = await loadSongCatalog();
            meterHint = catalog.find(song => song.file === step.songFile) || null;
        } catch (e) { /* 拍子情報なしで続行（4/4扱い） */ }
        // 既存のリズムゲームとして演奏する
        currentMode = 'rhythm';
        document.body.classList.remove('mode-free');
        document.body.classList.add('mode-rhythm', 'story-performance');
        if (!loadMidiData(buffer, step.songTitle, meterHint)) throw new Error('load failed');
        storyWaitingResult = true;
        await showEnsoFrontSequence(step.songTitle);
        storyPlayStarting = false;
        togglePlayback();
    } catch (err) {
        storyPlayStarting = false;
        console.error(err);
        document.body.classList.remove('story-performance');
        storyPlayFailed = true;
        storyTextDiv.textContent = '曲を読み込めませんでした。\nGitHub Pagesやローカルサーバー経由で開いてください。';
        storyNextDiv.textContent = 'クリックで つぎへ ▼';
    }
}

function advanceStory() {
    if (!storyActive || storyEnding || storyOverlay.style.display !== 'flex') return;
    if (storyBlackoutTransition) return;
    clearStoryTimers();
    const step = currentStorySteps[storyIndex];
    if (step.type === 'play' && !storyPlayFailed) {
        storyPlaySong(step);
        return;
    }
    if (step.type === 'end' || step.finalLine) {
        endStoryWithWhiteout();
        return;
    }
    storyIndex++;
    if (storyIndex >= currentStorySteps.length) {
        endStoryWithWhiteout();
        return;
    }
    showStoryStep();
}

document.getElementById('btn-mode-story').addEventListener('click', openEpisodeSelect);
document.querySelectorAll('.episode-card').forEach((card) => {
    card.addEventListener('click', () => selectStoryEpisode(Number(card.dataset.episode)));
});
document.getElementById('btn-episode-title').addEventListener('click', closeEpisodeSelectToTitle);
storyOverlay.addEventListener('click', (e) => {
    if (e.target.id === 'btn-story-title') return;
    advanceStory();
});
document.getElementById('btn-story-title').addEventListener('click', endStoryToTitle);
window.addEventListener('keydown', (e) => {
    if (!storyActive || storyOverlay.style.display !== 'flex') return;
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') {
        e.preventDefault();
        advanceStory();
    }
});

// 鍵盤（MIDI／PCキーボードのピアノキー）でストーリーを進める。
// 演奏中は inputNoteOn 側で呼ばれないので判定入力のまま。
// 和音・連打で一気に進まないよう、短時間の連続入力と押しっぱなしの同音をガードする。
(() => {
    const heldNotes = new Set();
    let lastAdvanceAt = 0;
    storyNoteRelease = (note) => { heldNotes.delete(note); };
    storyNoteAdvance = (note) => {
        if (heldNotes.has(note)) return;
        heldNotes.add(note);
        const now = performance.now();
        if (now - lastAdvanceAt < 400) return;
        if (ensoOverlay.style.display === 'flex') {
            if (!ensoNoteAction) return;
            lastAdvanceAt = now;
            ensoNoteAction();
            return;
        }
        if (resultOverlay.style.display === 'flex') {
            lastAdvanceAt = now;
            closeResult();
            return;
        }
        if (storyActive && storyOverlay.style.display === 'flex') {
            lastAdvanceAt = now;
            advanceStory();
        }
    };
})();
