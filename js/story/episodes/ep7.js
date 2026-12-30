// --- ストーリー 第7話：いちにんまえのピアニスト ---
// 背景：ホール=6_1BG.jpg（bg:14）、帰り道=opening2.jpeg（bg:2、ズーム）、
// お店=1_1BG.jpg（bg:5）。章扉絵=5_2BG.jpg（bg:12）。
// 演奏曲：猫ふんじゃった（nekofun.mid）、歓喜の歌（ode.mid）。どちらも前動画あり。
// BGM：BGM_3osyare.mp3、ピノの演奏終了→暗転（合格発表）からBGM_1.mp3（bgm:'bgm1'）。
// タクトはピノの演奏後おどろき（surprised）、合格発表は通常、
// 「やるな…おまえら」と照れはshy。それ以外は基本意地悪笑い（smirk）。
// メロ「やくそく！」の後はホワイトアウト→opening2ズーム4秒→ディゾルブでお店へ
// （type:'sceneTransition'、story-engine.js）。
// 最後のナレーションはホワイトアウト（whiteoutBefore）明けに
// opening3.jpeg（bg:3）で中央テキスト表示（cinematic）、終幕も中央表示（type:'end'）。
const STORY_EP7_STEPS = [
    { bg: 12, type: 'title', chapter: 'だい2しょう：ピアニストしけん', title: 'だい7話：いちにんまえのピアニスト' },
    { bg: 14, speaker: 'しけんかん', cast: { 'ピノ': 'worried', 'メロ': 'default', 'タクト': 'smirk' }, text: '「1じしけんをごうかくした、みなさん。今から2じしけんをはじめます」' },
    { bg: 14, speaker: 'しけんかん', cast: { 'ピノ': 'worried', 'メロ': 'default', 'タクト': 'smirk' }, text: '「2じしけんの曲は『ねこふんじゃった』です」' },
    { bg: 14, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「いよいよだね」' },
    { bg: 14, speaker: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「うん！」' },
    { bg: 14, speaker: 'タクト', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「……ふん」' },
    { bg: 14, blackoutBefore: true, speaker: 'しけんかん', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「タクトさん、ありがとうございました。良いえんそうでしたよ」' },
    { bg: 14, speaker: 'タクト', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「よし！」' },
    { bg: 14, speaker: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'shy', 'タクト': 'smirk' }, text: '「タクト、とってもじょうずだったね…」' },
    { bg: 14, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'メロ': 'shy', 'タクト': 'smirk' }, text: '「そうね…」' },
    { bg: 14, speaker: 'タクト', cast: { 'ピノ': 'worried', 'メロ': 'shy', 'タクト': 'smirk' }, text: '「ピノ！どうだ！ぼくのえんそうは！\nあやまるなら、今のうちだぞ、ふっふっふ」' },
    { bg: 14, speaker: 'ピノ', emotion: 'angry', cast: { 'ピノ': 'angry', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「むむむむむぅ…」' },
    { bg: 14, speaker: 'しけんかん', cast: { 'ピノ': 'angry', 'メロ': 'default', 'タクト': 'smirk' }, text: '「ではつぎは、メロさん」' },
    { bg: 14, speaker: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「はぁい！ピノ、わたしがんばってくるね！」' },
    { bg: 14, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「うん！ファイト！」' },
    { bg: 14, speaker: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「ねこふんじゃあ♪ふんじゃあ♪ふんじゃった♪」' },
    { bg: 14, blackoutBefore: true, speaker: 'しけんかん', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「メロさん、ありがとうございました。\nとても楽しそうなねこふんじゃったですね」' },
    { bg: 14, speaker: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'shy', 'タクト': 'smirk' }, text: '「ありがとうございました！」' },
    { bg: 14, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'メロ': 'shy', 'タクト': 'smirk' }, text: '「メロ、よかったよ！」' },
    { bg: 14, speaker: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'shy', 'タクト': 'smirk' }, text: '「はぁ…きんちょうしたぁ」' },
    { bg: 14, speaker: 'しけんかん', cast: { 'ピノ': 'worried', 'メロ': 'default', 'タクト': 'smirk' }, text: '「ではつぎは、ピノさん」' },
    { bg: 14, speaker: 'タクト', cast: { 'ピノ': 'worried', 'メロ': 'default', 'タクト': 'smirk' }, text: '「さあ！おまえの番だ！きかせてもらおうか！」' },
    { bg: 14, speaker: 'メロ', cast: { 'ピノ': 'worried', 'メロ': 'default', 'タクト': 'smirk' }, text: '「ピノ！がんばって！」' },
    { bg: 14, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「…うん！」' },
    { bg: 14, type: 'play', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '♪ えんそう：猫ふんじゃった ♪', songFile: 'nekofun.mid', songTitle: '猫ふんじゃった' },
    { bg: 14, light: true, speaker: 'しけんかん', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'surprised' }, text: '「ピノさん、ありがとうございました。すばらしいえんそうでした」' },
    { bg: 14, light: true, speaker: 'ピノ', emotion: 'shy', cast: { 'ピノ': 'shy', 'メロ': 'default', 'タクト': 'surprised' }, text: '「…ふう！」' },
    { bg: 14, blackoutBefore: true, bgm: 'bgm1', speaker: 'しけんかん', cast: { 'ピノ': 'worried', 'メロ': 'shy', 'タクト': 'default' }, text: '「発表します。今回のピアニストしけん、ごうかくしゃは…」' },
    { bg: 14, speaker: 'しけんかん', cast: { 'ピノ': 'worried', 'メロ': 'shy', 'タクト': 'default' }, text: '「ピノさん、メロさん、タクトさんの３人です」' },
    { bg: 14, speaker: 'ピノ', emotion: 'surprised', cast: { 'ピノ': 'surprised', 'メロ': 'default', 'タクト': 'smirk' }, text: '「やったぁ！3人ともごうかく！」' },
    { bg: 14, speaker: 'しけんかん', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「はれて、いちにんまえのピアニストです。おめでとう」' },
    { bg: 14, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「やったぁ！ありがとうございますー！」' },
    { bg: 14, speaker: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「わたしたち、いちにんまえのピアニストだね！」' },
    { bg: 14, speaker: 'タクト', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'shy' }, text: '「くっ……ピノ、メロ。やるな…おまえら」' },
    { bg: 14, speaker: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'default' }, text: '「タクトもおめでとう！」' },
    { bg: 14, speaker: 'タクト', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'shy' }, text: '「おぅ！……あ、あ、ありがとう」' },
    { bg: 14, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'default' }, text: '「また会おうね。いつか、3人でえんそうできたらいいな」' },
    { bg: 14, speaker: 'タクト', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'default' }, text: '「……ああ、やくそくだ」' },
    { bg: 14, speaker: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'default' }, text: '「やくそく！」' },
    { bg: 2, type: 'sceneTransition', nextBg: 5, holdMs: 4000 },
    { bg: 5, se: 'sound/door_bell_chiming.mp3', speaker: 'ト書き', cast: { 'ピノ': 'default' }, text: 'カランコロン、ドアの鐘が鳴る。' },
    { bg: 5, speaker: '先生', cast: { 'ピノ': 'default' }, text: '「ピノ、お帰りなさい。どうだった？」' },
    { bg: 5, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, text: '「先生、ごうかくしたよ！いちにんまえのピアニストになったの！」' },
    { bg: 5, speaker: 'ケン', cast: { 'ピノ': 'default', 'ケン': 'default' }, text: '「ピノ、すごい！」' },
    { bg: 5, speaker: 'バン', cast: { 'ピノ': 'default', 'ケン': 'default', 'バン': 'default' }, text: '「おめでとう、ピノ！」' },
    { bg: 5, speaker: 'おじいちゃん', cast: { 'ピノ': 'default', 'ケン': 'default', 'バン': 'default', 'おじいちゃん': 'default' }, text: '「よくやったのう」' },
    { bg: 5, speaker: '先生', cast: { 'ピノ': 'default', 'ケン': 'default', 'バン': 'default', 'おじいちゃん': 'default' }, text: '「では、いちにんまえのピアニストさん。\nさっそくですが、おいわいの曲を1つ、おねがいしてもいいかしら♪」' },
    { bg: 5, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'ケン': 'default', 'バン': 'default', 'おじいちゃん': 'default' }, text: '「はい！聞いてください」' },
    { bg: 5, type: 'play', cast: { 'ピノ': 'default', 'ケン': 'default', 'バン': 'default', 'おじいちゃん': 'default' }, text: '♪ えんそう：歓喜の歌 ♪', songFile: 'ode.mid', songTitle: '歓喜の歌' },
    { bg: 5, light: true, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'ケン': 'default', 'バン': 'default', 'おじいちゃん': 'default' }, text: '「みんな、ありがとう。\nこれからも、世界中の人々の心をいやすピアニストをめざして、がんばるね！」' },
    { bg: 3, whiteoutBefore: true, cinematic: true, speaker: 'ナレーション', text: 'こうしてピノは、いちにんまえのピアニストになった' },
    { bg: 3, cinematic: true, speaker: 'ナレーション', text: 'ピノのものがたりは、まだまだつづく' },
    { bg: 3, type: 'end', text: 'だい7話　おわり' }
];

STORY_EPISODE_STEPS[7] = STORY_EP7_STEPS;
