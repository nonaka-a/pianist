// --- ストーリー 第2話：おじいちゃんと星空 ---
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

STORY_EPISODE_STEPS[2] = STORY_EP2_STEPS;
