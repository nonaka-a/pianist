// --- 録音・再生制御・譜面保存・設定・モード切替・キーボード入力 ---

// --- コントロールイベント ---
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

if (checkPercussion) {
    checkPercussion.addEventListener('change', (e) => {
        percussionEnabled = e.target.checked;
        localStorage.setItem('pianist_percussion', percussionEnabled ? '1' : '0');
        if (percussionEnabled) startPercussionScheduler();
        else stopPercussionScheduler();
    });
}

// ループ再生オンのマーク（ステータスの右）。表示条件のうち
// 自由演奏・ストーリー演奏での非表示はCSS側（mode-free / story-performance）で担保する
function updateLoopIndicator() {
    if (loopIndicator) loopIndicator.style.display = loopEnabled ? 'inline' : 'none';
}

if (checkLoop) {
    checkLoop.addEventListener('change', (e) => {
        loopEnabled = e.target.checked;
        localStorage.setItem('pianist_loop', loopEnabled ? '1' : '0');
        updateLoopIndicator();
    });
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
    if (episodeOverlay.style.display === 'flex') return;
    if (modalOverlay.style.display === 'flex') return;
    if (songSelectOverlay.style.display === 'flex') return;
    if (settingsOverlay.style.display === 'flex') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // ノベル／演奏前後演出／結果画面では、ピアノキー入力を「次へ進む」操作として受ける
    if ((typeof storyActive !== 'undefined' && storyActive && storyOverlay.style.display === 'flex')
        || resultOverlay.style.display === 'flex'
        || ensoOverlay.style.display === 'flex') {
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

// --- 録音・再生コントロール ---
function toggleRecording() {
    if (!isRecording) {
        recordedEvents = [];
        currentSongFile = null;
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
            // 最初のノーツが落ちてくる猶予（3秒の助走）
            playStartTime = performance.now() + 3000;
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
        const finishedNaturally = gameFinishedNaturally;
        gameFinishedNaturally = false;
        if (currentMode === 'rhythm' && finishedNaturally && loopEnabled
            && !(typeof storyActive !== 'undefined' && storyActive)) {
            // ループ再生（リズムゲームのみ・ストーリー演奏は除く）:
            // 結果画面を出さず、リードイン含め通常の開始と同じ流れで最初から
            // 結果画面は出ないが、ベスト評価だけは記録する
            const loopRank = computeRank();
            if (loopRank) recordBestRank(currentSongFile, loopRank.rank);
            togglePlayback();
        } else if (currentMode === 'rhythm' && finishedNaturally) {
            showResult();
        }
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

// --- 自由えんそう譜面保存モーダル ---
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
    currentSongFile = null;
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

// --- 全画面表示 ---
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

// --- モード切り替え（タイトル画面） ---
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
    episodeOverlay.style.display = 'none';
    if (isPlaying) forceStopPlayback();
    if (isRecording) toggleRecording();
    releaseAllKeyboardNotes();
    titleOverlay.classList.remove('hidden');
});
