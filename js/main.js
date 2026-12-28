// --- アプリ起動・初期化エントリーポイント ---

// 設定UIの初期状態を保存値と同期
if (![...selectInstrument.options].some(opt => opt.value === currentInstrument)) {
    currentInstrument = 'acoustic_grand_piano';
    localStorage.setItem('pianist_instrument', currentInstrument);
}
selectInstrument.value = currentInstrument;

if (checkPercussion) {
    checkPercussion.checked = percussionEnabled;
}

if (checkLoop) {
    checkLoop.checked = loopEnabled;
}
updateLoopIndicator();

// 初期鍵盤レイアウト構築とリサイズ監視
buildNoteLayout(BASE_START_NOTE, BASE_END_NOTE);
window.addEventListener('resize', resizeCanvas);
if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', resizeCanvas);
}
// 上部バーの折り返し等で表示領域が変わったら追従する
new ResizeObserver(resizeCanvas).observe(container);
resizeCanvas();

// MIDI セットアップ & 音源プリロード
window.addEventListener('DOMContentLoaded', () => {
    preloadPianoSounds();

    if (navigator.requestMIDIAccess) {
        navigator.requestMIDIAccess().then(onMIDISuccess, onMIDIFailure);
    } else {
        statusDiv.textContent = "お使いのブラウザはWeb MIDIに未対応です。";
        updateStatusText(false);
    }
});

// メイン描画ループ開始
requestAnimationFrame(draw);
