// --- 鍵盤レイアウト・静的描画キャッシュ・メイン描画ループ ---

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

function lowerBoundByTime(items, targetTime, timeKey = 'time') {
    let lo = 0;
    let hi = items.length;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (items[mid][timeKey] < targetTime) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}

function buildNoteSegmentIndex(events) {
    const segments = [];
    const noteOnTracks = new Map();
    let maxDurationMs = 0;

    for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (ev.type === 'on') {
            noteOnTracks.set(ev.note, ev);
        } else if (ev.type === 'off') {
            const onEv = noteOnTracks.get(ev.note);
            if (onEv !== undefined) {
                const dur = Math.max(0, ev.time - onEv.time);
                if (dur > maxDurationMs) maxDurationMs = dur;
                segments.push({ note: ev.note, onTime: onEv.time, offTime: ev.time, onEv });
                noteOnTracks.delete(ev.note);
            }
        }
    }
    noteOnTracks.forEach((onEv, note) => {
        segments.push({ note, onTime: onEv.time, offTime: Infinity, onEv });
    });

    segments.sort((a, b) => a.onTime - b.onTime);
    events.noteSegments = segments;
    events.maxDurationMs = maxDurationMs;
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
    buildNoteSegmentIndex(events);
}

// 画面全体が不透明なオーバーレイで覆われている間は裏のCanvas描画を休止する
function isCanvasCoveredByOverlay() {
    if (!titleOverlay.classList.contains('hidden')) return true;
    if (episodeOverlay.style.display === 'flex') return true;
    if (storyOverlay.style.display === 'flex') return true;
    if (ensoOverlay.style.display === 'flex') return true;
    return false;
}

// --- メイン描画・再生ループ ---
function draw() {
    requestAnimationFrame(draw);

    if (!isPlaying && isCanvasCoveredByOverlay()) return;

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
    const timeBase = isPlaying ? currentPlayTime : (isRecording ? (now - startTime) : 0);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, ROLL_HEIGHT);
    ctx.clip();

    if (!isRecording && Array.isArray(recordedEvents.noteSegments)) {
        const segments = recordedEvents.noteSegments;
        const minOnTime = timeBase - 50 - (recordedEvents.maxDurationMs || 0);
        const maxOnTime = timeBase + TIME_WINDOW;
        let idx = lowerBoundByTime(segments, minOnTime, 'onTime');
        for (; idx < segments.length; idx++) {
            const seg = segments[idx];
            if (seg.onTime > maxOnTime) break;
            const endTime = seg.offTime === Infinity ? timeBase : seg.offTime;
            drawNoteSegment(seg.note, seg.onTime, endTime, timeBase, whiteKeyWidth, seg.onEv);
        }
    } else {
        const noteOnTracks = new Map();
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
    }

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
        let idx = lowerBoundByTime(recordedEvents, currentPlayTime - 2000);
        for (; idx < recordedEvents.length; idx++) {
            const ev = recordedEvents[idx];
            if (ev.time > currentPlayTime + 2000) break;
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
