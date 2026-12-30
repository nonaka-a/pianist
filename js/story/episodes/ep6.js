// --- ストーリー 第6話：メロとタクト ---
// 背景：会場内=5_3BG.jpg（bg:13）、ホール=6_1BG.jpg（bg:14）。章扉絵=5_2BG.jpg（bg:12）。
// 演奏曲：みつばちのマーチ（mitsubachi.mid）。
// BGM：BGM_3osyare.mp3、メロの最初のセリフからBGM_4henteko.mp3（bgmマーカーで切替）。
// メロ・タクトは名前が分かるまで名前表示は「？」（speakerCharで立ち絵側を指定）。
// タクトは基本「意地悪笑い」（smirk）。メロのめがね慌ては中央に大きく（centerOther）。
const STORY_EP6_STEPS = [
    { bg: 12, type: 'title', chapter: 'だい2しょう：ピアニストしけん', title: 'だい6話：メロとタクト' },
    { bg: 13, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried' }, text: '「そろそろ、しけんがはじまる時間かなぁ」' },
    { bg: 13, speaker: 'うけつけの人', cast: { 'ピノ': 'worried' }, text: '「では、ピアニストのしけんをうける人は、ホールにあつまってください」' },
    { bg: 13, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, text: '「よし、いくぞ！」' },
    { bg: 14, blackoutBefore: true, speaker: 'しけんかん', cast: { 'ピノ': 'worried' }, text: '「ピアニストになるために、1じしけんで1曲。そして、2じしけんで1曲」' },
    { bg: 14, speaker: 'しけんかん', cast: { 'ピノ': 'worried' }, text: '「みなさんには2つのかだい曲をえんそうしてもらいます」' },
    { bg: 14, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried' }, text: '「2曲えんそうか…」' },
    { bg: 14, speaker: 'しけんかん', cast: { 'ピノ': 'worried' }, text: '「まず、1じしけんの曲は『みつばちのマーチ』です」' },
    { bg: 14, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, text: '「れんしゅうしてきた曲だ。がんばろう！」' },
    { bg: 14, blackoutBefore: true, speaker: 'しけんかん', cast: { 'ピノ': 'worried' }, text: '「つぎ、ピノさん」' },
    { bg: 14, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, text: '「はい！心をこめてひきます」' },
    { bg: 14, type: 'play', cast: { 'ピノ': 'default' }, text: '♪ えんそう：みつばちのマーチ ♪', songFile: 'mitsubachi.mid', songTitle: 'みつばちのマーチ' },
    { bg: 14, light: true, speaker: 'しけんかん', cast: { 'ピノ': 'default' }, text: '「うん。いいですね！」' },
    { bg: 14, light: true, speaker: 'しけんかん', cast: { 'ピノ': 'default' }, text: '「ピノさん、1じしけん　ごうかくです」' },
    { bg: 14, light: true, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, text: '「やったぁ！」' },
    { bg: 13, blackoutBefore: true, speaker: 'うけつけの人', cast: { 'ピノ': 'default' }, text: '「では、2じしけんがはじまるまで、きゅうけいしていてください」' },
    { bg: 13, bgm: 'henteko', speaker: '？', speakerChar: 'メロ', centerOther: true, cast: { 'ピノ': 'default', 'メロ': 'panic_glasses' }, text: '「あれぇ！？まためがねをおとしちゃったぁ！」' },
    { bg: 13, speaker: '？', speakerChar: 'メロ', centerOther: true, cast: { 'ピノ': 'default', 'メロ': 'panic_glasses' }, text: '「ない！ない！ないよーっ！せっかく、やさしい子にめがね見つけてもらったのに！」' },
    { bg: 13, speaker: '？', speakerChar: 'メロ', centerOther: true, cast: { 'ピノ': 'default', 'メロ': 'panic_glasses' }, text: '「めがねぇーーーー！」' },
    { bg: 13, speaker: 'ピノ', emotion: 'surprised', centerOther: true, cast: { 'ピノ': 'surprised', 'メロ': 'panic_glasses' }, text: '「あ…さっき、まちで会っためがねの子！」' },
    { bg: 13, speaker: 'ピノ', emotion: 'default', centerOther: true, cast: { 'ピノ': 'default', 'メロ': 'panic_glasses' }, text: '「ねえねえ。めがね、こんどはあたまの「おだんご」にのってるよ♪」' },
    { bg: 13, speaker: '？', speakerChar: 'メロ', centerOther: true, cast: { 'ピノ': 'default', 'メロ': 'panic_glasses' }, text: '「おだんごにのってるぅ！？」' },
    { bg: 13, speaker: '？', speakerChar: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'surprised' }, text: '「…ほんとだ！！」' },
    { bg: 13, speaker: '？', speakerChar: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'default' }, text: '「え？んん？この声は…さっきの子だ！道を聞いてくれた子だよね」' },
    { bg: 13, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'メロ': 'default' }, text: '「うん！さっきはありがとう」' },
    { bg: 13, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'メロ': 'default' }, text: '「わたし、ピノ。\nみならいピアニストで、今日ここでしけんをうけてるの。次は2じしけん」' },
    { bg: 13, speaker: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'default' }, text: '「わたしはメロ。わたしもさっき、1じしけんをごうかくしたよ！\nいっしょだね！よろしく、ピノ！」' },
    { bg: 13, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'メロ': 'default' }, text: '「よろしくね、メロ！」' },
    { bg: 13, speaker: 'メロ', cast: { 'ピノ': 'default', 'メロ': 'shy' }, text: '「よかったぁーひとりで心ぼそかったのぉ！！」' },
    { bg: 13, speaker: 'ピノ', emotion: 'shy', cast: { 'ピノ': 'shy', 'メロ': 'default' }, text: '「わたしも！」' },
    { bg: 13, speaker: '？', speakerChar: 'タクト', cast: { 'ピノ': 'default', 'メロ': 'default', 'タクト': 'smirk' }, text: '「……やけににぎやかだな。\nしけんをやってるんだ、しずかにしてくれよ」' },
    { bg: 13, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「あ…ごめんなさい」' },
    { bg: 13, speaker: '？', speakerChar: 'タクト', cast: { 'ピノ': 'worried', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「まったく…おまえたちみたいなのが、ピアニストのしけんを　ごうかくできるとは思えないけどな」' },
    { bg: 13, speaker: 'ピノ', emotion: 'angry', cast: { 'ピノ': 'angry', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「なっ、なんですって！」' },
    { bg: 13, speaker: 'ピノ', emotion: 'angry', cast: { 'ピノ': 'angry', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「そんなこと言って…。あなたはだれなの！？」' },
    { bg: 13, speaker: 'タクト', centerChar: 'タクト', cast: { 'ピノ': 'angry', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「……タクト。ぼくも、みならいピアニストだ。\nきみたちとちがって、ゆうしゅうなピアニストだけどね。ふっふっふ」' },
    { bg: 13, speaker: 'ピノ', emotion: 'angry', cast: { 'ピノ': 'angry', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「もー！いじわるばっかり言ってー！！むぅー！！」' },
    { bg: 13, speaker: 'メロ', cast: { 'ピノ': 'angry', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「タ、タクト、よろしく…\nわたしはメロ。この子がピノ。いっしょに2じしけん、が、がんばろうね！」' },
    { bg: 13, speaker: 'ピノ', emotion: 'angry', cast: { 'ピノ': 'angry', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「見てなさい！ぜったいごうかくして、さいこうのピアニストになってやるんだから！プンスカ！プンスカ！」' },
    { bg: 13, speaker: 'タクト', cast: { 'ピノ': 'angry', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「……ふうん。おもしろいこと言うね」' },
    { bg: 13, speaker: 'タクト', cast: { 'ピノ': 'angry', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「じゃあ、2じしけんでどっちがイイえんそうできるか、しょうぶだ！」' },
    { bg: 13, speaker: 'ピノ', emotion: 'angry', cast: { 'ピノ': 'angry', 'メロ': 'flustered', 'タクト': 'smirk' }, text: '「やってやろうじゃないの！」' },
    { bg: 13, speaker: 'メロ', cast: { 'ピノ': 'angry', 'メロ': 'shy', 'タクト': 'smirk' }, text: '「あわわわ…なんかたいへんなことになってるけど…\nちょっとワクワクするぅ」' },
    { bg: 13, speaker: 'ピノ', emotion: 'angry', cast: { 'ピノ': 'angry' }, finalLine: true, endText: 'だい6話　おわり', text: '「まけないんだから！」' }
];

STORY_EPISODE_STEPS[6] = STORY_EP6_STEPS;
