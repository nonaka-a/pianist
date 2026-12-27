// --- ストーリー 第1話：ケンとバンのケンカ ---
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

STORY_EPISODE_STEPS[1] = STORY_EP1_STEPS;
