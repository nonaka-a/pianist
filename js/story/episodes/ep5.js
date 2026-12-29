// --- ストーリー 第5話：いざ！しけんへ ---
// 背景：都会の街並み=5_1BG.jpg（bg:11）、試験会場外観=5_2BG.jpg（bg:12）、
// 会場内=5_3BG.jpg（bg:13）。章扉絵もbg:12（だい2しょう共通）。
// 演奏曲：牧歌（pastoral.mid）。BGM：BGM_3osyare.mp3、メロ初セリフ〜会場到着直前は
// BGM_4henteko.mp3（bgmマーカーで切替、story-bgm.js／story-engine.js）。
// メロは名前が分からない間、名前表示は「？」。
const STORY_EP5_STEPS = [
    { bg: 12, type: 'title', chapter: 'だい2しょう：ピアニストしけん', title: 'だい5話：いざ！しけんへ' },
    { bg: 11, speaker: 'ピノ', emotion: 'surprised', cast: { 'ピノ': 'surprised' }, text: '「わあ、とかいだ！人がいっぱい。たてものも大きい！」' },
    { bg: 11, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried' }, text: '「ピアニストのしけん会場は、こっちかな？あっち…かな？\nあれ……まよっちゃった」' },
    { bg: 11, bgm: 'henteko', speaker: '？', cast: { 'ピノ': 'worried', 'メロ': 'flustered' }, text: '「あぁ…めがねがない…。めがねどこぉ…めがねぇ」' },
    { bg: 11, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'メロ': 'flustered' }, text: '「あの…すみません。もしかして、めがねをなくしてこまってます…か？」' },
    { bg: 11, speaker: '？', cast: { 'ピノ': 'worried', 'メロ': 'flustered' }, text: '「そうなんです…めがねがないとよく見えなくて…めがねぇ」' },
    { bg: 11, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'メロ': 'flustered' }, text: '「…」' },
    { bg: 11, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'メロ': 'flustered' }, text: '「もしかして…おでこにつけてるの、めがね…じゃないですか？」' },
    { bg: 11, speaker: '？', centerOther: true, cast: { 'ピノ': 'worried', 'メロ': 'flustered' }, text: '「え！…ええ！？おでこ！？」' },
    { bg: 11, speaker: '？', cast: { 'ピノ': 'worried', 'メロ': 'surprised' }, text: '「　　　…は！」' },
    { bg: 11, speaker: '？', cast: { 'ピノ': 'default', 'メロ': 'shy' }, text: '「あわわわわ…こんなところに。\nありがとうございます！わたし、なくしものが多くて…」' },
    { bg: 11, speaker: 'ピノ', emotion: 'shy', cast: { 'ピノ': 'shy', 'メロ': 'shy' }, text: '「いえいえ！よかったぁ」' },
    { bg: 11, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'メロ': 'default' }, text: '「…あの…すみません。ピアニストきょうかいのたてものって、どこかわかりますか？\nわたし、道にまよってしまって…」' },
    { bg: 11, speaker: '？', cast: { 'ピノ': 'worried', 'メロ': 'default' }, text: '「あー！それなら、あの大きな たてものだよ。あそこを右にまがったら、すぐ」' },
    { bg: 11, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'メロ': 'default' }, text: '「ありがとう！たすかりました」' },
    { bg: 11, speaker: '？', cast: { 'ピノ': 'default', 'メロ': 'default' }, text: '「どういたしまして。気をつけてね！」' },
    { bg: 12, blackoutBefore: true, bgm: 'osyare', speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried' }, text: '「ふぅ、なんとか会場についた…。よかったぁ」' },
    { bg: 12, speaker: 'ピノ', emotion: 'surprised', cast: { 'ピノ': 'surprised' }, text: '「わ！大きなピアノ!？…みたいなたてものかぁ」' },
    { bg: 12, speaker: 'ピノ', emotion: 'surprised', cast: { 'ピノ': 'surprised' }, text: '「でっかい……。ここでしけんをうけるんだ」' },
    { bg: 12, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried' }, text: '「さあ、入ってうけつけしなきゃ！」' },
    { bg: 13, blackoutBefore: true, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried' }, text: '「みんな、すごそう……。わたし、大丈夫かな」' },
    { bg: 13, speaker: 'うけつけの人', cast: { 'ピノ': 'worried' }, text: '「ピアニストのしけんは、こちらです」' },
    { bg: 13, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried' }, text: '「はい！ピノです。よろしくおねがいします」' },
    { bg: 13, speaker: 'うけつけの人', cast: { 'ピノ': 'worried' }, text: '「はい、ピノさんですね。しけんが始まるまで、待っていてくださいね」' },
    { bg: 13, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried' }, text: '「はい。……ああ、きんちょうしてきた。手がふるえちゃう」' },
    { bg: 13, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, text: '「そうだ！自分のために、リラックスできる曲をひこう」' },
    { bg: 13, type: 'play', cast: { 'ピノ': 'default' }, text: '♪ えんそう：リラックスできる曲 ♪', songFile: 'pastoral.mid', songTitle: '牧歌' },
    { bg: 13, light: true, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, finalLine: true, endText: 'だい5話　おわり', text: '「ふう……。おちついてきた。さあ、しけんだ！」' }
];

STORY_EPISODE_STEPS[5] = STORY_EP5_STEPS;
