// Sung lines (ported from Breeze's /sing on 2026-10-27 so they survive the move to Fish): when Sean sings a real lyric,
// the recorded a cappella vocal of that moment is played instead of a synthesized line. The library is
// D:\AI\voice-src\songs\acapella\<artist>\<slug>\{vocals.ogg, meta.json} (built by D:\AI\singing\build_lp.py); matching
// and cutting need no model, only ffmpeg. Same rules as Breeze: >= 80 % of the sung words must be the lyric and at least
// half the lyric line must be sung, judged on the meaningful words.
// 2026-11-10 (audit #22): those rules alone turned everyday lines into songs ("I don't know." is a Breaking the Habit line,
// "How do you-" one of Guilty All the Same, "Let me go." would be one too). A match now counts only when the writer cued
// singing (voices.mjs passes `cue`: a singing word in the tone note or the narration around the line) or the line is long
// enough that the match cannot be chance: LONG words, LONG_CONTENT of them not stop words ("I tried so hard and got so far").
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SONGS = process.env.VNP_SONGS || 'D:/AI/voice-src/songs/acapella';
const SING_MIN = 0.8;
const LONG = 6, LONG_CONTENT = 3;
const RATE = 24000;
const SPOKEN = { wanna: 'want to', gonna: 'going to', gotta: 'got to', "'cause": 'because', cause: 'because', cuz: 'because', tryna: 'trying to', outta: 'out of', kinda: 'kind of', "'til": 'until', til: 'until', till: 'until' };
const STOP = new Set("i a an the to of and or but in on at for with is am are was be it its it's my me you your we our so that this what".split(' '));

export function words(s) {
    const out = [];
    for (let w of (String(s).toLowerCase().replace(/’/g, "'").match(/[a-z0-9']+/g) || [])) {
        w = SPOKEN[w] || w;
        if (w.endsWith("in'")) w = w.slice(0, -1) + 'g';
        for (const x of w.replace(/^'+|'+$/g, '').split(/\s+/)) if (x) out.push(x);
    }
    return out;
}

let lib = { stamp: '', songs: [] }, scannedAt = 0;
function library() {
    if (Date.now() - scannedAt < 30000) return lib.songs;   // the folder is walked at most every 30 s (match() runs on every cache lookup of a Sean line)
    scannedAt = Date.now();
    if (!fs.existsSync(SONGS)) return [];
    const metas = [];
    for (const artist of fs.readdirSync(SONGS)) { const d = path.join(SONGS, artist); if (!fs.statSync(d).isDirectory()) continue; for (const slug of fs.readdirSync(d)) { const m = path.join(d, slug, 'meta.json'); if (fs.existsSync(m)) metas.push(m); } }
    metas.sort();
    const stamp = metas.map((m) => `${m}:${fs.statSync(m).mtimeMs}`).join('|');
    if (stamp !== lib.stamp) {
        const songs = [];
        for (const m of metas) {
            let meta; try { meta = JSON.parse(fs.readFileSync(m, 'utf8')); } catch { continue; }
            const c = meta.chosen; const audio = path.join(path.dirname(m), 'vocals.ogg');
            if (!c || !fs.existsSync(audio)) continue;
            const lines = [];
            for (const l of c.lines || []) for (const t of l.times || []) { const w = words(l.text); if (w.length) lines.push({ start: t.start, end: t.end, words: w }); }
            lines.sort((a, b) => a.start - b.start);
            songs.push({ title: meta.title || path.basename(path.dirname(m)), audio, lines });
        }
        lib = { stamp, songs };
    }
    return lib.songs;
}

// difflib.SequenceMatcher(autojunk=False).get_matching_blocks(): the longest common block, then recurse on both sides
function matchingSize(a, b) {
    const rec = (alo, ahi, blo, bhi) => {
        let bi = 0, bj = 0, bk = 0;
        const j2len = new Map();
        for (let i = alo; i < ahi; i++) {
            const newj2len = new Map();
            for (let j = blo; j < bhi; j++) {
                if (b[j] !== a[i]) continue;
                const k = (j2len.get(j - 1) || 0) + 1; newj2len.set(j, k);
                if (k > bk) { bi = i - k + 1; bj = j - k + 1; bk = k; }
            }
            j2len.clear(); for (const [k, v] of newj2len) j2len.set(k, v);
        }
        if (!bk) return 0;
        return bk + (bi > alo && bj > blo ? rec(alo, bi, blo, bj) : 0) + (bi + bk < ahi && bj + bk < bhi ? rec(bi + bk, ahi, bj + bk, bhi) : 0);
    };
    return rec(0, a.length, 0, b.length);
}

/** True when a line is long enough to count as sung on a lyric match alone (no singing cue). */
export function isLong(text) { const q = words(text); return q.length >= LONG && q.filter((w) => !STOP.has(w)).length >= LONG_CONTENT; }
const memo = new Map(); let memoStamp = '';
/** The best library match for a sung line: { title, audio, start, end, score } or null. Without `cue` only a long line (isLong) can match. */
export function match(text, { cue = false } = {}) {
    if (!cue && !isLong(text)) return null;
    const songs = library(); if (memoStamp !== lib.stamp) { memo.clear(); memoStamp = lib.stamp; }
    const k = String(text); if (memo.has(k)) return memo.get(k);
    const best = bestMatch(text, songs); if (memo.size > 2000) memo.clear(); memo.set(k, best);
    return best;
}
function bestMatch(text, songs) {
    const q = words(text); if (q.length < 3) return null;
    const content = q.filter((w) => !STOP.has(w)); const meaningful = content.length ? content : q;
    let best = null;
    for (const s of songs) {
        const L = s.lines;
        for (let i = 0; i < L.length; i++) {
            let toks = [];
            for (let k = i; k < Math.min(i + 4, L.length); k++) {
                if (k > i && L[k].start - L[k - 1].end > 6) break;   // consecutive lines only, not across a long gap
                toks = toks.concat(L[k].words);
                if (toks.length > q.length * 2.2 + 2) break;
                const same = matchingSize(q, toks);
                const prec = same / q.length, cov = same / toks.length;   // how much of what he sang is the lyric / how much of the lyric he sang
                if (prec < SING_MIN || cov < 0.5) continue;
                if (meaningful.filter((w) => toks.includes(w)).length < SING_MIN * meaningful.length) continue;
                const sc = prec + cov;
                if (!best || sc > best.score) best = { title: s.title, audio: s.audio, start: L[i].start, end: L[k].end, score: sc };
            }
        }
    }
    return best;
}

let ffmpegOk = null;
export function available() {
    if (ffmpegOk === null) { try { ffmpegOk = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0; } catch { ffmpegOk = false; } if (!ffmpegOk) console.warn('[sing] ffmpeg not found: sung lines off'); }
    return ffmpegOk && fs.existsSync(SONGS);
}

/** The wav (Buffer) of a match's sung moment, or null when ffmpeg fails (exit code, a time limit, or less than half the
 *  moment's audio: a cut take is never cached as the finished one, audit #35). */
export function cut(hit) {
    if (!hit || !available()) return null;
    const a = Math.max(0, hit.start); const dur = Math.max(0.5, hit.end - a);
    const r = spawnSync('ffmpeg', ['-v', 'error', '-ss', a.toFixed(2), '-t', dur.toFixed(2), '-i', hit.audio, '-ac', '1', '-ar', String(RATE), '-af', `afade=t=in:d=0.08,afade=t=out:st=${Math.max(0, dur - 0.3).toFixed(2)}:d=0.3`, '-f', 'wav', 'pipe:1'], { maxBuffer: 64 * 1024 * 1024, timeout: 30000 });
    if (r.status !== 0 || r.error || !r.stdout || r.stdout.length < 44 + RATE * 2 * dur * 0.5) { console.warn('[sing] ffmpeg failed:', r.error?.message || r.status, String(r.stderr || '').slice(0, 200)); return null; }
    return { buf: r.stdout, title: hit.title, score: hit.score, seconds: dur };
}
/** The wav of the sung moment for this line, or null when it is not a library lyric (see match for `cue`). */
export function render(text, { cue = false } = {}) { return available() ? cut(match(text, { cue })) : null; }
