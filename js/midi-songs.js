// --- MIDIファイル解析・曲カタログ（songs/songs.json）管理 ---

// 標準MIDIファイルを解析し、記録形式 {note, type, time(ms), velocity} に変換する
// meterHint: songs.json の {timeSignature: '3/4', pickupBeats: 1} 等（任意）。
// MIDI内に拍子メタがあればそちらを優先し、無ければ meterHint、それも無ければ 4/4。
// pickupBeats は曲頭から最初の小節頭までの拍数（弱起の長さ、四分音符単位）。
function parseMidiFile(arrayBuffer, meterHint) {
    const data = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);
    let pos = 0;

    function readString(len) {
        let s = '';
        for (let i = 0; i < len; i++) s += String.fromCharCode(bytes[pos + i]);
        pos += len;
        return s;
    }
    function readUint32() { const v = data.getUint32(pos); pos += 4; return v; }
    function readUint16() { const v = data.getUint16(pos); pos += 2; return v; }
    function readVLQ() {
        let value = 0;
        while (true) {
            const b = bytes[pos++];
            value = (value << 7) | (b & 0x7f);
            if (!(b & 0x80)) break;
        }
        return value;
    }

    if (readString(4) !== 'MThd') throw new Error('MIDIファイルではありません');
    const headerLen = readUint32();
    const format = readUint16();
    const trackCount = readUint16();
    const division = readUint16();
    pos += headerLen - 6;

    // SMPTE形式（divisionの最上位ビットが1）の場合は1tickあたりの秒数で換算
    let smpteMsPerTick = null;
    if (division & 0x8000) {
        const fps = 256 - (division >> 8);
        const ticksPerFrame = division & 0xff;
        smpteMsPerTick = 1000 / (fps * ticksPerFrame);
    }

    const tempoMap = []; // {tick, usPerQuarter}
    const timeSigMap = []; // {tick, numerator, denominator} 拍子（パーカッション用）
    const rawEvents = []; // {tick, note, type, velocity}

    for (let t = 0; t < trackCount; t++) {
        if (pos + 8 > bytes.length) break;
        const chunkType = readString(4);
        const chunkLen = readUint32();
        const chunkEnd = pos + chunkLen;
        if (chunkType !== 'MTrk') { pos = chunkEnd; continue; }

        let tick = 0;
        let runningStatus = 0;
        while (pos < chunkEnd) {
            tick += readVLQ();
            let status = bytes[pos];
            if (status & 0x80) {
                pos++;
                if (status < 0xf0) runningStatus = status;
            } else {
                status = runningStatus;
            }

            if (status === 0xff) {
                // メタイベント
                const metaType = bytes[pos++];
                const len = readVLQ();
                if (metaType === 0x51 && len === 3) {
                    const usPerQuarter = (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
                    tempoMap.push({ tick, usPerQuarter });
                } else if (metaType === 0x58 && len >= 2) {
                    timeSigMap.push({ tick, numerator: bytes[pos], denominator: Math.pow(2, bytes[pos + 1]) });
                }
                pos += len;
            } else if (status === 0xf0 || status === 0xf7) {
                // SysEx
                const len = readVLQ();
                pos += len;
            } else {
                const command = status & 0xf0;
                const d1 = bytes[pos++];
                const d2 = (command === 0xc0 || command === 0xd0) ? 0 : bytes[pos++];
                if (command === 0x90 && d2 > 0) {
                    rawEvents.push({ tick, note: d1, type: 'on', velocity: d2, track: t });
                } else if (command === 0x80 || (command === 0x90 && d2 === 0)) {
                    rawEvents.push({ tick, note: d1, type: 'off', track: t });
                }
            }
        }
        pos = chunkEnd;
    }

    // tick -> ms 変換（テンポマップを区間ごとに積算）
    tempoMap.sort((a, b) => a.tick - b.tick);
    if (tempoMap.length === 0 || tempoMap[0].tick > 0) {
        tempoMap.unshift({ tick: 0, usPerQuarter: 500000 }); // 既定 BPM120
    }
    // 各テンポ区間の開始時刻(ms)を事前計算
    const segments = [];
    let segStartMs = 0;
    for (let i = 0; i < tempoMap.length; i++) {
        const seg = tempoMap[i];
        if (i > 0) {
            const prev = tempoMap[i - 1];
            segStartMs += smpteMsPerTick !== null
                ? (seg.tick - prev.tick) * smpteMsPerTick
                : (seg.tick - prev.tick) * (prev.usPerQuarter / 1000) / division;
        }
        segments.push({ tick: seg.tick, usPerQuarter: seg.usPerQuarter, startMs: segStartMs });
    }
    function tickToMs(tick) {
        let seg = segments[0];
        for (const s of segments) {
            if (s.tick <= tick) seg = s; else break;
        }
        if (smpteMsPerTick !== null) {
            return seg.startMs + (tick - seg.tick) * smpteMsPerTick;
        }
        return seg.startMs + (tick - seg.tick) * (seg.usPerQuarter / 1000) / division;
    }

    // パーカッション用の8分音符グリッド（テンポマップ・拍子に追従）
    // SMPTE形式では拍が取れないのでグリッドなし
    let beatGrid = null;
    if (smpteMsPerTick === null && division > 0) {
        timeSigMap.sort((a, b) => a.tick - b.tick);
        if (timeSigMap.length === 0 || timeSigMap[0].tick > 0) {
            // MIDIに拍子メタが無い曲は songs.json の timeSignature、それも無ければ 4/4
            let hintSig = { tick: 0, numerator: 4, denominator: 4 };
            const m = meterHint && typeof meterHint.timeSignature === 'string'
                ? meterHint.timeSignature.match(/^(\d+)\s*\/\s*(\d+)$/) : null;
            if (m) hintSig = { tick: 0, numerator: parseInt(m[1], 10), denominator: parseInt(m[2], 10) };
            timeSigMap.unshift(hintSig);
        }
        const maxTick = rawEvents.reduce((m, ev) => Math.max(m, ev.tick), 0);
        const stepTicks = division / 2; // 8分音符
        beatGrid = [];
        let sigIndex = 0;
        let stepIndex = 0;
        // 弱起: 最初の小節頭は pickupBeats 拍先。その分だけ小節内の位置をずらす
        const pickupBeats = meterHint && isFinite(meterHint.pickupBeats) ? Math.max(0, meterHint.pickupBeats) : 0;
        let barlineStep = Math.round(pickupBeats * 2); // 8分音符ステップ換算
        for (let tick = 0; tick <= maxTick; tick += stepTicks) {
            while (sigIndex + 1 < timeSigMap.length && timeSigMap[sigIndex + 1].tick <= tick) {
                sigIndex++;
                barlineStep = stepIndex; // 拍子が変わる位置を小節頭とする
            }
            const sig = timeSigMap[sigIndex];
            const stepsPerBar = Math.max(1, Math.round(sig.numerator * 8 / sig.denominator));
            const stepInBar = ((stepIndex - barlineStep) % stepsPerBar + stepsPerBar) % stepsPerBar;
            beatGrid.push({ time: tickToMs(tick), stepInBar, stepsPerBar, numerator: sig.numerator, denominator: sig.denominator });
            stepIndex++;
        }
    }

    const events = rawEvents
        .filter(ev => ev.note >= PIANO_MIN_NOTE && ev.note <= PIANO_MAX_NOTE)
        .map(ev => {
            const out = { note: ev.note, type: ev.type, time: tickToMs(ev.tick), track: ev.track };
            if (ev.type === 'on') out.velocity = ev.velocity;
            return out;
        })
        .sort((a, b) => (a.time - b.time) || (a.type === 'off' ? -1 : 1));
    events.beatGrid = beatGrid;

    return events;
}

// 伴奏ノーツに印を付ける。
// 複数トラックなら平均音高が一番高いトラックをメロディ、それ以外を伴奏とする。
// 1トラックだけなら中央のド未満を伴奏とみなす。
function markAccompaniment(events) {
    const trackStats = new Map();
    events.forEach(ev => {
        if (ev.type !== 'on') return;
        const st = trackStats.get(ev.track) || { sum: 0, count: 0 };
        st.sum += ev.note; st.count++;
        trackStats.set(ev.track, st);
    });
    let melodyTrack = null;
    let bestAvg = -Infinity;
    trackStats.forEach((st, track) => {
        const avg = st.sum / st.count;
        if (avg > bestAvg) { bestAvg = avg; melodyTrack = track; }
    });
    const multiTrack = trackStats.size >= 2;
    events.forEach(ev => {
        if (ev.type !== 'on') return;
        ev.isAccompaniment = multiTrack ? ev.track !== melodyTrack : ev.note < SPLIT_NOTE;
    });
}

// MIDIデータを譜面として読み込む（ファイル選択・曲ストック共通）
function loadMidiData(arrayBuffer, displayName, meterHint, songFile) {
    const events = parseMidiFile(arrayBuffer, meterHint);
    if (events.length === 0) {
        statusDiv.textContent = '音符が見つかりませんでした。別のMIDIファイルを試してください';
        return false;
    }
    if (isPlaying) forceStopPlayback();
    currentSongFile = songFile || null;
    recordedEvents = events;
    markAccompaniment(events);
    buildNoteSegmentIndex(events);
    adjustDisplayRangeForEvents(events);
    const noteCount = events.filter(ev => ev.type === 'on').length;
    const durationSec = events[events.length - 1].time / 1000;
    songNameSpan.textContent = displayName;
    songNameSpan.title = displayName;
    btnPlay.disabled = false;
    statusDiv.textContent = `${noteCount}音 / 約${formatSeconds(durationSec)}`;
    return true;
}

midiFileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
        loadMidiData(await file.arrayBuffer(), file.name);
    } catch (err) {
        console.error(err);
        statusDiv.textContent = 'MIDIファイルの読み込みに失敗しました';
    }
});

// --- 曲ストック（songs/songs.json） ---
let songCatalog = null; // songs.json の中身（キャッシュ）

// songs.json を読み込んでキャッシュする（曲選択・ストーリーの拍子情報で共用）
async function loadSongCatalog() {
    if (songCatalog) return songCatalog;
    const response = await fetch('songs/songs.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    songCatalog = await response.json();
    return songCatalog;
}

async function openSongSelect() {
    songSelectOverlay.style.display = 'flex';
    if (songCatalog) {
        renderSongList();
        return;
    }
    songListDiv.innerHTML = '<div class="empty-message">曲リストを読み込み中...</div>';
    try {
        await loadSongCatalog();
        renderSongList();
    } catch (err) {
        console.error(err);
        songListDiv.innerHTML = '<div class="empty-message">曲リストを読み込めませんでした。<br>GitHub Pagesやローカルサーバー経由で開いてください。<br>（file:// で直接開くと読み込めません）</div>';
    }
}

// 曲選択の絞り込み（難易度フィルター＋キーワード検索。両方に合う曲だけ表示）
const songDifficultyFilter = { EASY: true, NORMAL: true, HARD: true, EXPERT: true };
let songSearchKeyword = '';

// ひらがな→カタカナに寄せて、かな表記の違いを吸収する
function normalizeSongSearchText(text) {
    return String(text || '')
        .replace(/[\u3041-\u3096]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60))
        .toLowerCase();
}

function songMatchesFilter(song) {
    const difficulty = String(song.difficulty || '').toUpperCase();
    if (difficulty in songDifficultyFilter && !songDifficultyFilter[difficulty]) return false;
    const keyword = normalizeSongSearchText(songSearchKeyword.trim());
    if (!keyword) return true;
    const haystack = normalizeSongSearchText([song.title, song.composer, song.genre].filter(Boolean).join(' '));
    return haystack.includes(keyword);
}

document.querySelectorAll('.song-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const difficulty = btn.dataset.difficulty;
        songDifficultyFilter[difficulty] = !songDifficultyFilter[difficulty];
        btn.classList.toggle('is-on', songDifficultyFilter[difficulty]);
        btn.setAttribute('aria-pressed', String(songDifficultyFilter[difficulty]));
        if (songCatalog) renderSongList();
    });
});
document.getElementById('song-search-input').addEventListener('input', (e) => {
    songSearchKeyword = e.target.value;
    if (songCatalog) renderSongList();
});

function renderSongList() {
    songListDiv.innerHTML = '';
    if (!songCatalog || songCatalog.length === 0) {
        songListDiv.innerHTML = '<div class="empty-message">曲が登録されていません</div>';
        return;
    }
    const visibleSongs = songCatalog.filter(songMatchesFilter);
    if (visibleSongs.length === 0) {
        songListDiv.innerHTML = '<div class="empty-message">条件に合う曲がありません</div>';
        return;
    }
    visibleSongs.forEach(song => {
        const item = document.createElement('div');
        item.className = 'song-item';
        const left = document.createElement('div');
        left.className = 'song-item-main';
        const title = document.createElement('div');
        title.className = 'song-title';
        title.textContent = song.title || song.file;
        left.appendChild(title);
        // 表記は「音数 / 秒数 / BPM / 作曲者名 / ジャンル」で統一（descriptionに音数・秒数・BPM）
        const metaParts = [song.description];
        if (song.composer) metaParts.push(song.composer);
        if (song.genre && song.genre !== song.composer) metaParts.push(song.genre);
        const metaText = metaParts.filter(Boolean).join(' / ');
        if (metaText) {
            const meta = document.createElement('div');
            meta.className = 'song-meta';
            meta.textContent = metaText;
            left.appendChild(meta);
        }
        item.appendChild(left);
        if (song.difficulty) {
            const diff = document.createElement('span');
            diff.className = 'song-difficulty difficulty-' + String(song.difficulty).toLowerCase();
            diff.textContent = song.difficulty;
            item.appendChild(diff);
        }
        // ベスト評価の角丸四角（未演奏なら中は空）
        const best = getBestRank(song.file);
        const bestBox = document.createElement('span');
        bestBox.className = 'song-best-rank' + (best ? ' rank-' + best.toLowerCase() : '');
        bestBox.textContent = best || '';
        bestBox.title = best ? `ベスト評価 ${best}` : 'まだ演奏していません';
        item.appendChild(bestBox);
        item.addEventListener('click', () => selectSong(song));
        songListDiv.appendChild(item);
    });
}

async function selectSong(song) {
    songSelectOverlay.style.display = 'none';
    statusDiv.textContent = `「${song.title || song.file}」を読み込み中...`;
    try {
        const response = await fetch('songs/' + encodeURIComponent(song.file));
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        loadMidiData(await response.arrayBuffer(), song.title || song.file, song, song.file);
    } catch (err) {
        console.error(err);
        statusDiv.textContent = '曲ファイルの読み込みに失敗しました';
    }
}

document.getElementById('btn-songs').addEventListener('click', openSongSelect);
document.getElementById('btn-close-song-select').addEventListener('click', () => {
    songSelectOverlay.style.display = 'none';
});
songSelectOverlay.addEventListener('click', (e) => {
    if (e.target === songSelectOverlay) songSelectOverlay.style.display = 'none';
});
