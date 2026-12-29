// --- ストーリー 第4話：発車しないれっしゃ ---
// 背景：店=1_1BG.jpg（bg:5）、駅=4_1BG.jpg（bg:10）。章扉絵=5_2BG.jpg（bg:12、だい2しょう共通）。
// 演奏曲：線路はつづくよ どこまでも（railroad.mid）。
const STORY_EP4_STEPS = [
    { bg: 12, type: 'title', chapter: 'だい2しょう：ピアニストしけん', title: 'だい4話：発車しないれっしゃ' },
    { bg: 5, speaker: '先生', cast: { 'ピノ': 'worried' }, text: '「さあピノ。今日は、いちにんまえのピアニストになるための「しけん」の日よ。\nわすれものはない？」' },
    { bg: 5, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried' }, text: '「がくふ、持った！お金持った！\nあとは、あとは…あードキドキしてきたぁ。」' },
    { bg: 5, speaker: '先生', cast: { 'ピノ': 'worried' }, text: '「落ち着いて。ピノなら大丈夫！いつもどおり えんそうすればいいわ」' },
    { bg: 5, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, text: '「うん。先生！」' },
    { bg: 5, se: 'sound/door_bell_chiming.mp3', speaker: 'ト書き', cast: { 'ピノ': 'default' }, text: 'ドアが開き鐘が鳴る。' },
    { bg: 5, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, text: '「じゃあ、行ってきます！」' },
    { bg: 5, speaker: '先生', cast: { 'ピノ': 'default' }, text: '「気をつけてね。」' },
    { bg: 10, blackoutBefore: true, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried' }, text: '「おかしいな…。れっしゃ、なかなか出発しない。…どうしたんだろう？」' },
    { bg: 10, speaker: 'ピノ', emotion: 'surprised', cast: { 'ピノ': 'surprised', 'うんてんしゅ': 'sad' }, text: '「あれ？うんてんしゅさん？」' },
    { bg: 10, speaker: 'うんてんしゅ', cast: { 'ピノ': 'worried', 'うんてんしゅ': 'sad' }, text: '「はあ…」' },
    { bg: 10, speaker: 'ピノ', emotion: 'worried', cast: { 'ピノ': 'worried', 'うんてんしゅ': 'sad' }, text: '「うんてんしゅさん、なんだか元気がないみたいですね。どうしたんですか？」' },
    { bg: 10, speaker: 'うんてんしゅ', cast: { 'ピノ': 'worried', 'うんてんしゅ': 'sad' }, text: '「すまない…急にじしんをなくしてしまって、出発できないんだ…。\nお客さんをまたせているのに、体がうごかない…\nああ、どうしたら…」' },
    { bg: 10, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default', 'うんてんしゅ': 'sad' }, text: '「じゃあ、わたしが元気の出る曲をえんそうします！聞いていてくださいね！」' },
    { bg: 10, type: 'play', cast: { 'ピノ': 'default', 'うんてんしゅ': 'sad' }, text: '♪ えんそう：元気が出る曲 ♪', songFile: 'railroad.mid', songTitle: '線路はつづくよ どこまでも' },
    { bg: 10, light: true, speaker: 'うんてんしゅ', cast: { 'ピノ': 'default', 'うんてんしゅ': 'default' }, text: '「……なんだか、力がわいてきた…\nふしぎだ、これがピアニストの音色の力？」' },
    { bg: 10, light: true, speaker: 'ピノ', emotion: 'shy', cast: { 'ピノ': 'shy', 'うんてんしゅ': 'default' }, text: '「はい！…まだみならい、ですけど\n大丈夫そうですか？」' },
    { bg: 10, light: true, speaker: 'うんてんしゅ', cast: { 'ピノ': 'default', 'うんてんしゅ': 'default' }, text: '「ああ。よし、出発だ！ありがとう、ピノちゃん」' },
    { bg: 10, light: true, speaker: 'ピノ', emotion: 'default', cast: { 'ピノ': 'default' }, finalLine: true, endText: 'だい4話　おわり', text: '「やった！しゅっぱーつ！しんこーう！」' }
];

STORY_EPISODE_STEPS[4] = STORY_EP4_STEPS;
