// Web Push (2026-10-26): the installed player subscribes once; the server tells the phone when a reply (and, if asked, its
// voices) are ready, so the app can be closed while the PC works. Keys and subscriptions live in push.json next to the server.
// Needs a secure origin on the phone (https via the Tailscale certificate, see server.js); on plain http the browser refuses.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import webpush from 'web-push';
import { readState, writeState } from './state-file.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));   // fileURLToPath: the old pathname regex kept %20 for a space
const FILE = path.join(HERE, 'push.json');
let db = { vapid: null, subs: [] };
// New keys only on a true first run (2026-11-10 audit #11): a push.json that would not parse used to be taken for "none" and get
// fresh keys, which silently cut off every subscribed phone. Unreadable now means push is OFF, loudly, until the file is restored
// (or its .corrupt copy is deleted to start over; phones then subscribe again).
let off = null;
try {
    const r = readState(FILE, () => ({ vapid: null, subs: [] }));
    db = { ...db, ...r.data }; if (!Array.isArray(db.subs)) db.subs = [];
    if (r.corrupt) off = `push.json was unreadable (kept as ${path.basename(r.corrupt)})`;
    else if (r.missing) { const aside = fs.readdirSync(HERE).filter((f) => f.startsWith('push.json.corrupt-')).sort(); if (aside.length) off = `push.json is missing and ${aside.at(-1)} holds the old keys`; }
} catch (e) { off = e.message; }
if (!off && !(db.vapid?.publicKey && db.vapid?.privateKey)) {
    if (db.subs.length) off = 'push.json has subscriptions but no keys';
    else { db.vapid = webpush.generateVAPIDKeys(); try { save(); console.log('[push] new VAPID keys (first run)'); } catch (e) { off = `push.json could not be written (${e.code || e.message})`; } }   // keys that are not on disk would change at the next start
}
if (off) console.error(`\n[push] !!! notifications are OFF: ${off}. Restore push.json, or delete the .corrupt copy to make new keys (phones must then subscribe again).\n`);
// the contact for the push services is this player's own address, nothing personal
else webpush.setVapidDetails(process.env.VNP_PUSH_SUBJECT || 'https://seanieboom.tail909428.ts.net', db.vapid.publicKey, db.vapid.privateKey);
function save() { writeState(FILE, db, 1); }

export const disabled = () => off;   // why push is off, or null
export const publicKey = () => (off ? null : db.vapid.publicKey);
export function subscribe(subscription, prefs = {}) {
    if (off) return { result: `push is off: ${off}` };
    if (!subscription?.endpoint) return { result: 'bad subscription' };
    db.subs = db.subs.filter((s) => s.subscription.endpoint !== subscription.endpoint);
    db.subs.push({ subscription, prefs: { reply: prefs.reply !== false, voices: !!prefs.voices }, at: Date.now() }); save();
    return { result: 'subscribed', count: db.subs.length };
}
export function unsubscribe(endpoint) { if (off) return { result: `push is off: ${off}` }; db.subs = db.subs.filter((s) => s.subscription.endpoint !== endpoint); save(); return { result: 'unsubscribed', count: db.subs.length }; }
export const count = () => db.subs.length;
/** Send to every phone that asked for this kind ('reply' | 'voices' | 'test'); dead subscriptions are dropped. */
export async function send(kind, payload) {
    if (off) return 0;
    const targets = db.subs.filter((s) => kind === 'test' || s.prefs[kind]);
    let sent = 0;
    for (const s of targets) {
        try { await webpush.sendNotification(s.subscription, JSON.stringify({ kind, ...payload }), { TTL: 3600, urgency: 'high' }); sent++; }
        catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { db.subs = db.subs.filter((x) => x !== s); try { save(); } catch (e2) { console.warn('[push] push.json not saved:', e2.message); } } else console.warn('[push]', e.statusCode || e.message); }
    }
    return sent;
}
