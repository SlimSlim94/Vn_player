// State files the server keeps (2026-11-10 audit #11): cast-dev.json, push.json, sprite-assigned.json, runs.json and the like.
// A file that will not parse is never taken for "empty" and then written over (a bad cast-dev.json lost every note's history,
// a bad push.json silently made new VAPID keys and cut the phone off): it is moved aside as <name>.corrupt-<time> (or left
// where it is, for hand-edited config), the console says so loudly, and the caller knows it is starting from defaults.
// Writes go to a temp file that is renamed over the old one, so a crash or a full disk mid-write leaves the last good version.
import fs from 'node:fs';
import path from 'node:path';

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
const loud = (msg) => console.error(`\n[state] !!! ${msg}\n`);

/** Read a JSON state file. Missing: { data: fallback(), missing: true }. Unparseable: moved aside ({ aside: false } leaves it in
 *  place), { data: fallback(), corrupt: <where the bad file is now> }. Any other read error (locked, no permission) throws: the
 *  caller must not carry on as if the file were empty and then save over it. */
export function readState(file, fallback, { aside = true } = {}) {
    const name = path.basename(file);
    let raw;
    try { raw = fs.readFileSync(file, 'utf8'); }
    catch (e) { if (e.code === 'ENOENT') return { data: fallback(), missing: true }; throw new Error(`${name} could not be read (${e.code || e.message})`); }
    let why;
    try { const data = JSON.parse(raw.replace(/^﻿/, '')); if (data && typeof data === 'object') return { data }; why = 'not a JSON object'; }
    catch (e) { why = e.message; }
    let where = file;
    if (aside) {
        const to = `${file}.corrupt-${stamp()}`;
        try { fs.renameSync(file, to); where = to; }
        catch (e) { loud(`${name} is unreadable (${why}) and could not be moved aside (${e.code || e.message}): not touching it`); throw new Error(`${name} is unreadable (${why})`); }
    }
    loud(`${name} is unreadable (${why}). ${aside ? `Kept as ${path.basename(where)}; starting from defaults. Restore it from that copy or a backup.` : 'Left in place, unchanged.'}`);
    return { data: fallback(), corrupt: where };
}

/** Write a JSON state file atomically: a temp file next to it, flushed, then renamed over the old one. Throws when it cannot
 *  (the old file is then untouched). A short retry covers Windows' brief locks (an indexer or virus scan holding the file). */
export function writeState(file, data, space = 2, tail = '') {
    const text = JSON.stringify(data, null, space) + tail; const tmp = `${file}.tmp-${process.pid}`;
    const fd = fs.openSync(tmp, 'w');
    try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    for (let k = 0; ; k++) {
        try { fs.renameSync(tmp, file); return; }
        catch (e) {
            if (k >= 4 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { try { fs.unlinkSync(tmp); } catch { /* gone */ } throw e; }
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30 * (k + 1));
        }
    }
}
