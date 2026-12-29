// --- ストーリーモード BGM管理 ---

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
// 5話BGM（sound/BGM_3osyare.mp3、おしゃれな都会風）。扉絵〜メロ初セリフ直前と
// 試験会場到着〜最後にループ再生し、演奏中と5話終了後は止める。
// 結果後に物語へ戻ると再開する。
let storyEp5Bgm = null;
let storyEp5BgmFadeTimer = null;
function ensureStoryEp5Bgm() {
    if (!storyEp5Bgm) {
        storyEp5Bgm = new Audio('sound/BGM_3osyare.mp3');
        storyEp5Bgm.loop = true;
        storyEp5Bgm.preload = 'auto';
        storyEp5Bgm.volume = 0;
    }
    return storyEp5Bgm;
}
function fadeStoryEp5Bgm(targetVolume, durationMs, onDone) {
    const audio = ensureStoryEp5Bgm();
    if (storyEp5BgmFadeTimer) {
        clearInterval(storyEp5BgmFadeTimer);
        storyEp5BgmFadeTimer = null;
    }
    const startVolume = audio.volume;
    const startTime = performance.now();
    storyEp5BgmFadeTimer = setInterval(() => {
        const t = Math.min(1, (performance.now() - startTime) / durationMs);
        audio.volume = startVolume + (targetVolume - startVolume) * t;
        if (t >= 1) {
            clearInterval(storyEp5BgmFadeTimer);
            storyEp5BgmFadeTimer = null;
            if (onDone) onDone();
        }
    }, 50);
}
function startStoryEp5Bgm() {
    const audio = ensureStoryEp5Bgm();
    if (!audio.paused) {
        fadeStoryEp5Bgm(STORY_BGM_VOLUME, 1500);
        return;
    }
    const playPromise = audio.play();
    if (playPromise) playPromise.catch(() => {});
    fadeStoryEp5Bgm(STORY_BGM_VOLUME, 1500);
}
function stopStoryEp5Bgm(resetPosition) {
    if (!storyEp5Bgm || storyEp5Bgm.paused) return;
    fadeStoryEp5Bgm(0, 1500, () => {
        storyEp5Bgm.pause();
        if (resetPosition) storyEp5Bgm.currentTime = 0;
    });
}
// 5話・メロ登場区間BGM（sound/BGM_4henteko.mp3）。メロの初セリフから
// 試験会場到着まで、都会風BGMとクロスフェードで切り替える。
let storyEp5HentekoBgm = null;
let storyEp5HentekoBgmFadeTimer = null;
function ensureStoryEp5HentekoBgm() {
    if (!storyEp5HentekoBgm) {
        storyEp5HentekoBgm = new Audio('sound/BGM_4henteko.mp3');
        storyEp5HentekoBgm.loop = true;
        storyEp5HentekoBgm.preload = 'auto';
        storyEp5HentekoBgm.volume = 0;
    }
    return storyEp5HentekoBgm;
}
function fadeStoryEp5HentekoBgm(targetVolume, durationMs, onDone) {
    const audio = ensureStoryEp5HentekoBgm();
    if (storyEp5HentekoBgmFadeTimer) {
        clearInterval(storyEp5HentekoBgmFadeTimer);
        storyEp5HentekoBgmFadeTimer = null;
    }
    const startVolume = audio.volume;
    const startTime = performance.now();
    storyEp5HentekoBgmFadeTimer = setInterval(() => {
        const t = Math.min(1, (performance.now() - startTime) / durationMs);
        audio.volume = startVolume + (targetVolume - startVolume) * t;
        if (t >= 1) {
            clearInterval(storyEp5HentekoBgmFadeTimer);
            storyEp5HentekoBgmFadeTimer = null;
            if (onDone) onDone();
        }
    }, 50);
}
function startStoryEp5HentekoBgm() {
    const audio = ensureStoryEp5HentekoBgm();
    if (!audio.paused) {
        fadeStoryEp5HentekoBgm(STORY_BGM_VOLUME, 1500);
        return;
    }
    const playPromise = audio.play();
    if (playPromise) playPromise.catch(() => {});
    fadeStoryEp5HentekoBgm(STORY_BGM_VOLUME, 1500);
}
function stopStoryEp5HentekoBgm(resetPosition) {
    if (!storyEp5HentekoBgm || storyEp5HentekoBgm.paused) return;
    fadeStoryEp5HentekoBgm(0, 1500, () => {
        storyEp5HentekoBgm.pause();
        if (resetPosition) storyEp5HentekoBgm.currentTime = 0;
    });
}
function stopAllStoryBgm() {
    stopStoryBgm();
    stopStoryEp1Bgm(true);
    stopStorySuzumuaiBgm(true);
    stopStoryEp5Bgm(true);
    stopStoryEp5HentekoBgm(true);
}
