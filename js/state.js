// --- 1. 定数・共通状態・DOM参照・ユーティリティ ---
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
let hasMidiInputs = false;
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
    { name: 'PERFECT', ms: 70, score: 1000, color: '#ffe270' },
    { name: 'GREAT', ms: 130, score: 700, color: '#6ad8ff' },
    { name: 'GOOD', ms: 200, score: 400, color: '#86e89b' }
];
const MISS_WINDOW = 200;
let gameFinishedNaturally = false;
let gameScore = 0;
let gameCombo = 0;
let gameMaxCombo = 0;
let judgeCounts = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };

let savedScores = JSON.parse(localStorage.getItem('midi_piano_scores')) || [];

// --- 曲ごとのベスト評価（リズムゲーム／ストーリー演奏共通） ---
// songs.json の file 名をキーに、最高ランク（D<C<B<A<S）を保存する。
// 外部MIDIファイルや自由えんそうの録音は対象外（currentSongFile が null）。
let currentSongFile = null;
const BEST_RANKS_KEY = 'pianist_best_ranks';
const RANK_ORDER = { D: 0, C: 1, B: 2, A: 3, S: 4 };
let bestRanks = {};
try {
    const parsed = JSON.parse(localStorage.getItem(BEST_RANKS_KEY));
    if (parsed && typeof parsed === 'object') {
        Object.keys(parsed).forEach((file) => {
            if (parsed[file] in RANK_ORDER) bestRanks[file] = parsed[file];
        });
    }
} catch (e) { bestRanks = {}; }

function getBestRank(songFile) {
    return (songFile && bestRanks[songFile]) || null;
}

function recordBestRank(songFile, rank) {
    if (!songFile || !(rank in RANK_ORDER)) return;
    const prev = bestRanks[songFile];
    if (prev && RANK_ORDER[prev] >= RANK_ORDER[rank]) return;
    bestRanks[songFile] = rank;
    try {
        localStorage.setItem(BEST_RANKS_KEY, JSON.stringify(bestRanks));
    } catch (e) { /* 保存できなくても演奏は続行 */ }
}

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

let playAccompaniment = true; // falseなら伴奏は自動演奏（判定対象外）
// ストーリー演奏の難易度（かんたん／ノーマル）。初期値はかんたん、前回の選択を覚える
let storyPlayDifficulty = localStorage.getItem('pianist_story_difficulty') === 'normal' ? 'normal' : 'easy';
// 自動演奏（判定対象外）のノーツか。伴奏オフ時と、ストーリー「かんたん」の自動分
function isAutoPlayNote(ev) {
    return !!(ev && (ev.isEasyAuto || (ev.isAccompaniment && !playAccompaniment)));
}

let percussionEnabled = localStorage.getItem('pianist_percussion') === '1';
// ループ再生（リズムゲームのみ）。自然終了したら結果画面を出さず最初から再開
let loopEnabled = localStorage.getItem('pianist_loop') === '1';

function currentChartTimeMs() {
    return isPaused ? pausedChartTime : (performance.now() - playStartTime) * playbackSpeed;
}

// ストーリー進行を鍵盤入力で進めるための受け口（実体はストーリー側で登録）。
// 演奏中（判定入力）は呼ばない。
let storyNoteAdvance = null;
let storyNoteRelease = null;

let storyActive = false;
let storyWaitingResult = false;

// 60秒以上は「○分○秒」表記にする
function formatSeconds(sec) {
    sec = Math.round(sec);
    if (sec < 60) return `${sec}秒`;
    return `${Math.floor(sec / 60)}分${sec % 60}秒`;
}

function waitMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// --- UI要素取得 ---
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
const settingsOverlay = document.getElementById('settings-overlay');
const selectInstrument = document.getElementById('select-instrument');
const checkPercussion = document.getElementById('check-percussion');
const checkLoop = document.getElementById('check-loop');
const loopIndicator = document.getElementById('loop-indicator');
const songSelectOverlay = document.getElementById('song-select-overlay');
const songListDiv = document.getElementById('song-list');
const storyOverlay = document.getElementById('story-overlay');
const ensoOverlay = document.getElementById('enso-overlay');
const episodeOverlay = document.getElementById('episode-overlay');
const blackoutDiv = document.getElementById('blackout');
const whiteoutDiv = document.getElementById('whiteout');
