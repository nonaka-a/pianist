// --- ストーリーモード（ノベル進行・演出・演奏連動・話数選択） ---

let currentStorySteps = STORY_EP1_STEPS;

const storyBgDiv = document.getElementById('story-bg');
const storyLightDiv = document.getElementById('story-light');
const storyBgLayers = storyBgDiv.querySelectorAll('.story-bg-layer');
let storyCurrentBg = 0;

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
    'おじいちゃん': document.getElementById('story-ojichan'),
    'うんてんしゅ': document.getElementById('story-untenshu'),
    'メロ': document.getElementById('story-melo'),
    'タクト': document.getElementById('story-takuto')
};
const storyEndTextDiv = document.getElementById('story-end-text');
const storyNameDiv = document.getElementById('story-name');
const storyTextDiv = document.getElementById('story-text');
const storyNextDiv = document.getElementById('story-next');
let storyIndex = 0;
// 5〜7話のBGM区間（'osyare' = BGM_3osyare、'henteko' = BGM_4henteko、
// 'bgm1' = BGM_1。7話の合格発表以降）。
// 台本ステップの bgm マーカーで切り替わる。
let storyEp5BgmMode = 'osyare';
let storyPlayFailed = false;
let storyFadeTimers = [];
let storyBlackoutTransition = false;
let storyBlackoutApplied = false;
let storyWhiteoutApplied = false;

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
    // 名前が分からない間「？」表記のキャラ（5話のメロ）は立ち絵側の名前で明暗判定する
    const speakerName = step.speaker === '？' ? (step.speakerChar || 'メロ') : step.speaker;
    let hasOther = false;
    Object.keys(storyCharDivs).forEach((name) => {
        const div = storyCharDivs[name];
        if (Object.prototype.hasOwnProperty.call(cast, name)) {
            setCharEmotion(name, cast[name] || 'default');
            div.classList.add('is-visible');
            div.classList.toggle('is-dim', !isNarration && speakerName !== name && !(step.speakers && step.speakers.includes(name)));
            if (name !== 'ピノ') hasOther = true;
        } else {
            div.classList.remove('is-visible', 'is-dim');
        }
    });
    // サンタ衣装のピノ（3話ラストのみ、単体画像で表示）
    if (step.santa === true && Object.prototype.hasOwnProperty.call(cast, 'ピノ')) {
        storyPinoDiv.style.backgroundImage = 'url(images/pino_santa.png)';
        storyPinoDiv.style.backgroundSize = 'contain';
        storyPinoDiv.style.backgroundPosition = 'center bottom';
    }
    storyStageDiv.classList.toggle('has-other', hasOther);
    // centerOther指定のステップだけ、相手キャラを画面中央に表示する（ピノは左のまま）
    storyStageDiv.classList.toggle('center-other', step.centerOther === true && hasOther);
    // centerChar指定のステップだけ、そのキャラを中央に大きく表示する
    // （他の相手キャラは右の通常位置のまま。6話タクトの自己紹介）
    Object.keys(storyCharDivs).forEach((name) => {
        storyCharDivs[name].classList.toggle('is-center', step.centerChar === name && Object.prototype.hasOwnProperty.call(cast, name));
    });
    storyStageDiv.classList.toggle('center-char', !!step.centerChar && Object.prototype.hasOwnProperty.call(cast, step.centerChar));
    // その話の最後のセリフ：ピノ中央・大きめ、右に終幕文字
    storyStageDiv.classList.toggle('is-final', step.finalLine === true);
    storyEndTextDiv.textContent = step.finalLine ? (step.endText || '') : '';
    storyEndTextDiv.classList.toggle('is-visible', step.finalLine === true);
}

function hideStoryCast() {
    Object.values(storyCharDivs).forEach((div) => div.classList.remove('is-visible', 'is-dim', 'is-center'));
    storyStageDiv.classList.remove('has-other', 'is-final', 'center-other', 'center-char');
    storyEndTextDiv.classList.remove('is-visible');
}

let storySceneTransitionApplied = false;
function showStoryStep() {
    const step = currentStorySteps[storyIndex];
    // 場面転換（7話：ホール→お店）。ホワイトアウト→背景ズームをholdMs見せて
    // →nextBgへディゾルブ→次のステップへ自動で進む。転換中はクリックで進めない。
    if (step.type === 'sceneTransition' && !storySceneTransitionApplied) {
        storySceneTransitionApplied = true;
        storyBlackoutTransition = true;
        clearStoryTimers();
        storyOverlay.style.display = 'flex';
        storyOverlay.classList.add('mode-cinematic');
        storyCinematicDiv.classList.remove('is-visible', 'is-fading-out');
        hideStoryCast();
        storyLightDiv.classList.remove('is-visible');
        (async () => {
            await fadeWhiteIn();
            if (!storyActive) return;
            // 白い間に背景を即時切替する。ディゾルブ（1.5秒）のままだと
            // ホワイトアウト明け（0.7秒）に前の背景（ホール）が一瞬見えてしまう
            storyBgDiv.classList.add('is-instant');
            setStoryBackground(step.bg || 2);
            void storyBgDiv.offsetWidth;
            await fadeWhiteOut();
            storyBgDiv.classList.remove('is-instant');
            await waitMs(step.holdMs || 4000);
            if (!storyActive) return;
            setStoryBackground(step.nextBg || 5);
            await waitMs(1600);
            if (!storyActive) return;
            storyIndex++;
            storySceneTransitionApplied = false;
            storyBlackoutTransition = false;
            showStoryStep();
        })();
        return;
    }
    // whiteoutBefore指定（7話ラストのナレーション）は一旦ホワイトアウトしてから表示する。
    // 白い間に背景を即時切替し、光オーバーレイも即座に消す
    // （ディゾルブ／フェードが残ると前の場面が一瞬見えてしまうため）。
    if (step.whiteoutBefore === true && !storyWhiteoutApplied) {
        storyWhiteoutApplied = true;
        storyBlackoutTransition = true;
        clearStoryTimers();
        (async () => {
            await fadeWhiteIn();
            if (!storyActive) {
                storyWhiteoutApplied = false;
                storyBlackoutTransition = false;
                return;
            }
            if (step.light !== true) {
                storyLightDiv.style.transition = 'none';
                storyLightDiv.classList.remove('is-visible');
                void storyLightDiv.offsetWidth;
                storyLightDiv.style.transition = '';
            }
            storyBgDiv.classList.add('is-instant');
            showStoryStep();
            void storyBgDiv.offsetWidth;
            await fadeWhiteOut();
            storyBgDiv.classList.remove('is-instant');
            storyWhiteoutApplied = false;
            storyBlackoutTransition = false;
        })();
        return;
    }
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
            // 暗転中に光オーバーレイを即座に消す（1.6秒のフェードが
            // 暗転明けの次の場面に残って見えないように）
            if (step.light !== true) {
                storyLightDiv.style.transition = 'none';
                storyLightDiv.classList.remove('is-visible');
                void storyLightDiv.offsetWidth;
                storyLightDiv.style.transition = '';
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
        stopStoryEp5Bgm(true);
        stopStoryEp5HentekoBgm(true);
    } else if (currentStorySteps === STORY_EP5_STEPS || currentStorySteps === STORY_EP6_STEPS || currentStorySteps === STORY_EP7_STEPS) {
        // 5〜7話BGM：都会風（BGM_3osyare）とメロ登場区間（BGM_4henteko）を
        // 台本の bgm マーカーでクロスフェード切替。演奏後はその区間のBGMで再開する。
        // 7話の合格発表以降は bgm:'bgm1' でBGM_1に切り替える
        if (step.bgm) storyEp5BgmMode = step.bgm;
        stopStoryEp1Bgm(false);
        stopStorySuzumuaiBgm(false);
        if (storyEp5BgmMode === 'bgm1') {
            stopStoryEp5Bgm(false);
            stopStoryEp5HentekoBgm(false);
            resumeStoryBgm();
        } else if (storyEp5BgmMode === 'henteko') {
            stopStoryBgm();
            stopStoryEp5Bgm(false);
            startStoryEp5HentekoBgm();
        } else {
            stopStoryBgm();
            stopStoryEp5HentekoBgm(false);
            startStoryEp5Bgm();
        }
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
    } else if ((step.bg >= 5 && step.bg <= 14) && !step.stopBgm) {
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
const ensoVideo = document.getElementById('enso-video');
const ensoImage = document.getElementById('enso-image');
const ensoSongTitle = document.getElementById('enso-song-title');
// 演奏前後演出・曲名カードで鍵盤入力を受けたときの動作（スキップ／選択確定）
let ensoNoteAction = null;
const WHITEOUT_MS = 700;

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
    ensoVideo.removeAttribute('src');
    ensoVideo.load();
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
// skipFrontVideo指定時は動画を省略し、ホワイトアウトから直接曲タイトルへつなぐ
async function showEnsoFrontSequence(songTitle, skipFrontVideo = false) {
    await fadeWhiteIn();
    storyOverlay.style.display = 'none';
    if (!skipFrontVideo) {
        setupEnsoVideo('mp4/enso_front.mp4', 'images/BGpng/enso_front.png');
        await fadeWhiteOut();
        await waitEnsoVideo(0);
        await fadeWhiteIn();
    }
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
    setupEnsoVideo('mp4/enso_end.mp4', 'images/BGpng/enso_end.png');
    await fadeWhiteOut();
    await waitEnsoVideo(WHITEOUT_MS / 1000 + 0.2);
    await fadeWhiteIn();
    hideEnsoOverlay();
}

// 話数選択画面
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
        preloadStoryVideos();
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
        preloadStoryVideos();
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
        preloadStoryVideos();
        currentStorySteps = STORY_EPISODE_STEPS[episodeId] || STORY_EP1_STEPS;
        resetStoryBackground();
        episodeOverlay.style.display = 'none';
        titleOverlay.classList.add('hidden');
        // 白が明け始めるタイミングでBGMとオープニングを開始する
        // （fadeWhiteOutは白を外してから待つので、先に呼んでから開始処理を走らせる）
        const whiteOutPromise = fadeWhiteOut();
        // 1話はオープニングBGM、5〜7話は都会風BGM、それ以外は章タイトルからなので日常BGM
        if (episodeId === 1) startStoryBgm();
        else if (episodeId === 5 || episodeId === 6 || episodeId === 7) {
            storyEp5BgmMode = 'osyare';
            stopStoryEp5HentekoBgm(true);
            startStoryEp5Bgm();
        }
        else startStoryEp1Bgm();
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
    storyWhiteoutApplied = false;
    storySceneTransitionApplied = false;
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
    stopStoryEp5Bgm(false);
    stopStoryEp5HentekoBgm(false);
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
        if (!loadMidiData(buffer, step.songTitle, meterHint, step.songFile)) throw new Error('load failed');
        storyWaitingResult = true;
        await showEnsoFrontSequence(step.songTitle, step.skipFrontVideo === true);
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
