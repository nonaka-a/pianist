// --- ストーリー共通設定・立ち絵スプライト定義・アセット先読み ---

// 話数選択画面の登録一覧。新しい話を追加するときはここに登録し、
// js/story/episodes/epX.js を追加して index.html で読み込む。
const STORY_EPISODES = [
    { id: 1, label: 'だい1話', title: 'ケンとバンのケンカ', available: true },
    { id: 2, label: 'だい2話', title: 'おじいちゃんと星空', available: true },
    { id: 3, label: 'だい3話', title: 'クリスマス会', available: true },
    { id: 4, label: 'だい4話', title: '発車しないれっしゃ', available: true },
    { id: 5, label: 'だい5話', title: 'いざ！しけんへ', available: true },
    { id: 6, label: 'だい6話', title: 'メロとタクト', available: true },
    { id: 7, label: 'だい7話', title: 'いちにんまえのピアニスト', available: true }
];

// 各話ファイル（js/story/episodes/epX.js）がここに台本配列を登録する
const STORY_EPISODE_STEPS = {};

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
// うんてんしゅ（2種：笑い／悲しみ）
// json/untenshu_sprite_sheet.json と同じ並び
const UNTENSHA_SPRITE = {
    src: 'images/untenshu_sprite_sheet.png',
    frameW: 256,
    frameH: 580,
    cols: 2,
    rows: 1,
    frames: {
        default: { x: 0, y: 0 },
        sad: { x: 256, y: 0 }
    }
};
// メロ（7種：通常／びっくり／オロオロ／泣き／決意／照れ／めがねおだんご慌て）
// json/melo_sprite_sheet.json と同じ並び
const MELO_SPRITE = {
    src: 'images/melo_sprite_sheet.png',
    frameW: 396,
    frameH: 580,
    cols: 7,
    rows: 1,
    frames: {
        default: { x: 0, y: 0 },
        surprised: { x: 396, y: 0 },
        flustered: { x: 792, y: 0 },
        sad: { x: 1188, y: 0 },
        determined: { x: 1584, y: 0 },
        shy: { x: 1980, y: 0 },
        panic_glasses: { x: 2376, y: 0 }
    }
};
// タクト（6種：通常笑い／意地悪笑い／おどろき／焦り困り／怒り／照れ）
// json/takuto_sprite_sheet.json と同じ並び
const TAKUTO_SPRITE = {
    src: 'images/takuto_sprite_sheet.png',
    frameW: 325,
    frameH: 580,
    cols: 6,
    rows: 1,
    frames: {
        default: { x: 0, y: 0 },
        smirk: { x: 325, y: 0 },
        surprised: { x: 650, y: 0 },
        flustered: { x: 975, y: 0 },
        angry: { x: 1300, y: 0 },
        shy: { x: 1625, y: 0 }
    }
};
const STORY_SPRITES = { 'ピノ': PINO_SPRITE, 'ケン': KEN_SPRITE, 'バン': BAN_SPRITE, 'おじいちゃん': OJICHAN_SPRITE, 'うんてんしゅ': UNTENSHA_SPRITE, 'メロ': MELO_SPRITE, 'タクト': TAKUTO_SPRITE };

// ストーリー背景を先読みしておく（ディゾルブ時に遅れないように）
// 動画（MP4）はストーリー開始時に先読みし、非ストーリー時の負荷を抑える
let storyVideosPreloaded = false;
function preloadStoryVideos() {
    if (storyVideosPreloaded) return;
    storyVideosPreloaded = true;
    ['mp4/enso_front.mp4', 'mp4/enso_end.mp4'].forEach((src) => {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.src = src;
    });
}

const preloadStoryBg = () => {
    ['images/opening1.jpeg', 'images/opening2.jpeg', 'images/opening3.jpeg', 'images/title_BG.jpeg', 'images/1_1BG.jpg', 'images/1_2BG.jpg', 'images/2_1BG.jpg', 'images/2_2BG.jpg', 'images/3_1BG.jpg', 'images/4_1BG.jpg', 'images/5_1BG.jpg', 'images/5_2BG.jpg', 'images/5_3BG.jpg', 'images/6_1BG.jpg', 'images/pino_santa.png', 'images/ken_sprite_sheet.png', 'images/ban_sprite_sheet.png', 'images/ojichan_sprite_sheet.png', 'images/untenshu_sprite_sheet.png', 'images/melo_sprite_sheet.png', 'images/takuto_sprite_sheet.png', 'images/BGpng/enso_front.png', 'images/BGpng/enso_end.png', 'images/light_notes.png'].forEach((src) => {
        const img = new Image();
        img.src = src;
    });
    ['sound/door_bell_chiming.mp3', 'sound/kansei1.mp3'].forEach((src) => {
        const audio = new Audio(src);
        audio.preload = 'auto';
    });
};
if ('requestIdleCallback' in window) {
    requestIdleCallback(preloadStoryBg);
} else {
    setTimeout(preloadStoryBg, 1000);
}
