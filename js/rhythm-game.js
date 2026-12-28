// --- リズムゲーム判定ロジック・リザルト演出 ---

let missCheckIndex = 0;
let judgmentAnim = null;

function resetGameState() {
    gameScore = 0;
    gameCombo = 0;
    gameMaxCombo = 0;
    missCheckIndex = 0;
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
    if (typeof judgmentDiv.animate === 'function') {
        if (judgmentAnim) judgmentAnim.cancel();
        judgmentDiv.classList.remove('show');
        judgmentAnim = judgmentDiv.animate([
            { opacity: 1, transform: 'translate(-50%, -50%) scale(1.22)', offset: 0 },
            { opacity: 1, transform: 'translate(-50%, -50%) scale(1.0)', offset: 0.3 },
            { opacity: 0, transform: 'translate(-50%, -58%) scale(1.0)', offset: 1 }
        ], { duration: 450, easing: 'ease-out', fill: 'forwards' });
    } else {
        judgmentDiv.classList.remove('show');
        void judgmentDiv.offsetWidth;
        judgmentDiv.classList.add('show');
    }
}

// プレイヤーの入力を譜面ノーツと照合する
function judgeInput(note) {
    const now = (performance.now() - playStartTime) * playbackSpeed;
    let best = null;
    let bestDiff = Infinity;
    let idx = lowerBoundByTime(recordedEvents, now - MISS_WINDOW);
    for (; idx < recordedEvents.length; idx++) {
        const ev = recordedEvents[idx];
        if (ev.time - now > MISS_WINDOW) break; // 時刻順なので以降は対象外
        if (ev.type !== 'on' || ev.judged || ev.note !== note) continue;
        if (isAutoPlayNote(ev)) continue;
        const diff = Math.abs(ev.time - now);
        if (diff < bestDiff) { bestDiff = diff; best = ev; }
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
    const cutoff = currentPlayTime - MISS_WINDOW;
    while (missCheckIndex < recordedEvents.length) {
        const ev = recordedEvents[missCheckIndex];
        if (ev.time > cutoff) break;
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
        missCheckIndex++;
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

// 現在の判定カウントからランクと色を出す（判定対象が無ければ null）
function computeRank() {
    const total = judgeCounts.PERFECT + judgeCounts.GREAT + judgeCounts.GOOD + judgeCounts.MISS;
    if (total === 0) return null;
    const accuracy = (judgeCounts.PERFECT * 1.0 + judgeCounts.GREAT * 0.7 + judgeCounts.GOOD * 0.4) / total;
    if (accuracy >= 0.90) return { rank: 'S', color: '#ffd54f' };
    if (accuracy >= 0.78) return { rank: 'A', color: '#4fc3f7' };
    if (accuracy >= 0.60) return { rank: 'B', color: '#81c784' };
    if (accuracy >= 0.40) return { rank: 'C', color: '#ffb74d' };
    return { rank: 'D', color: '#9e9e9e' };
}

function showResult() {
    const computed = computeRank();
    if (!computed) return;
    const { rank, color } = computed;
    recordBestRank(currentSongFile, rank);
    finishResultAnimation();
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
