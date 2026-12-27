// --- ストーリー 第3話：クリスマス会 ---
// 背景：店=1_1BG.jpg（bg:5）、クリスマス会場=3_1BG.jpg（bg:9）。
// 演奏曲：1曲目ジングルベル、2曲目きよしこの夜。歓声SEはkansei1.mp3。
const STORY_EP3_STEPS = [
    { bg: 4, type: 'title', chapter: 'だい1しょう：みならいピアニスト　ピノ', title: 'だい3話：クリスマス会' },
    { bg: 5, se: 'sound/door_bell_chiming.mp3', speaker: 'ト書き', cast: { 'ピノ': 'default' }, text: 'カランコロン、ドアの鐘が鳴る。' },
    { bg: 5, speaker: '先生', cast: { 'ピノ': 'default', 'おじいちゃん': 'default' }, text: '「いらっしゃい。あら、おじいちゃん」' },
    { bg: 5, speaker: 'おじいちゃん', cast: { 'ピノ': 'default', 'おじいちゃん': 'default' }, text: '「ピノちゃん、このあいだはありがとう。星空とってもきれいじゃった」' },
    { bg: 5, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'おじいちゃん': 'default' }, text: '「よかった！おじいちゃん、元気になった？」' },
    { bg: 5, speaker: 'おじいちゃん', cast: { 'ピノ': 'default', 'おじいちゃん': 'default' }, text: '「おかげさまでな。\nそこで、すてきなピアニストさんに　また、おねがいがあってのう」' },
    { bg: 5, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'おじいちゃん': 'default' }, text: '「なあに？」' },
    { bg: 5, speaker: 'おじいちゃん', cast: { 'ピノ': 'surprised', 'おじいちゃん': 'default' }, text: '「わしが毎週通っているろうじんクラブで、もうすぐ「クリスマス会」があるんじゃ。\nそこで、ろうじんクラブのみんなにクリスマスの曲を2つ、えんそうしてくれんかのう」' },
    { bg: 5, speaker: '先生', cast: { 'ピノ': 'surprised', 'おじいちゃん': 'default' }, text: '「ピノ、やってくれるかしら？」' },
    { bg: 5, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'おじいちゃん': 'default' }, text: '「うん、まかせて！みんなが楽しめる曲をプレゼントするよ！」' },
    { bg: 9, blackoutBefore: true, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'おじいちゃん': 'default' }, text: '「わー！おじいちゃん、おばあちゃんがいっぱい…ちょっときんちょうしてきた…」' },
    { bg: 9, speaker: 'おじいちゃん', cast: { 'ピノ': 'worried', 'おじいちゃん': 'default' }, text: '「みんな、今日はクリスマスプレゼントを１つ。ピアニストのピノちゃんがピアノをひいてくれるぞい」' },
    { bg: 9, se: 'sound/kansei1.mp3', speaker: 'ト書き', cast: { 'ピノ': 'surprised', 'おじいちゃん': 'default' }, text: 'ぱちぱちぱち！' },
    { bg: 9, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'おじいちゃん': 'default' }, text: '「みなさん、メリークリスマス！\n今日は2曲披露したいと思います！では、まず一曲目、聞いてください」' },
    { bg: 9, type: 'play', cast: { 'ピノ': 'default', 'おじいちゃん': 'default' }, text: '♪ えんそう：クリスマスの曲 1つ目 ♪', songFile: 'jingle.mid', songTitle: 'ジングルベル' },
    { bg: 9, light: true, se: 'sound/kansei1.mp3', speaker: 'ト書き', cast: { 'ピノ': 'shy', 'おじいちゃん': 'default' }, text: 'みんな、手をたたいて楽しそう。' },
    { bg: 9, light: true, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'おじいちゃん': 'default' }, text: '「よろこんでもらえて、うれしいです！\nつぎの曲も、みんなで楽しみましょう」' },
    { bg: 9, light: true, type: 'play', cast: { 'ピノ': 'default', 'おじいちゃん': 'default' }, text: '♪ えんそう：クリスマスの曲 2つ目 ♪', songFile: 'silent.mid', songTitle: 'きよしこの夜' },
    { bg: 9, light: true, se: 'sound/kansei1.mp3', speaker: 'おじいちゃん・おばあちゃん', speakers: ['おじいちゃん'], cast: { 'ピノ': 'shy', 'おじいちゃん': 'default' }, text: '「ピノちゃーん！ありがとう！」' },
    { bg: 9, light: true, speaker: 'おじいちゃん', cast: { 'ピノ': 'shy', 'おじいちゃん': 'default' }, text: '「みんな大よろこびじゃ。ありがとう、ピノちゃん」' },
    { bg: 9, light: true, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'おじいちゃん': 'default' }, text: '「わたしも楽しかった！また来年もひきたいなぁ」' },
    { bg: 9, light: true, se: 'sound/kansei1.mp3', speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, santa: true, finalLine: true, endText: 'だい3話　おわり', text: '「メリークリスマス！」' }
];

STORY_EPISODE_STEPS[3] = STORY_EP3_STEPS;
