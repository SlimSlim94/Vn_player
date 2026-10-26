// Web Push (2026-10-26): the installed player subscribes once; the server tells the phone when a reply (and, if asked, its
// voices) are ready, so the app can be closed while the PC works. Keys and subscriptions live in push.json next to the server.
// Needs a secure origin on the phone (https via the Tailscale certificate, see server.js); on plain http the browser refuses.
import fs from 'node:fs';
import path from 'node:path';
import webpush from 'web-push';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const FILE = path.join(HERE, 'push.json');
let db = { vapid: null, subs: [] };
try { db = { ...db, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; } catch { /* first run */ }
if (!db.vapid) { db.vapid = webpush.generateVAPIDKeys(); save(); }
// the contact for the push services is this player's own address, nothing personal
webpush.setVapidDetails(process.env.VNP_PUSH_SUBJECT || 'https://seanieboom.tail909428.ts.net', db.vapid.publicKey, db.vapid.privateKey);
function save() { fs.writeFileSync(FILE, JSON.stringify(db, null, 1)); }

export const publicKey = () => db.vapid.publicKey;
export function subscribe(subscription, prefs = {}) {
    if (!subscription?.endpoint) return { result: 'bad subscription' };
    db.subs = db.subs.filter((s) => s.subscription.endpoint !== subscription.endpoint);
    db.subs.push({ subscription, prefs: { reply: prefs.reply !== false, voices: !!prefs.voices }, at: Date.now() }); save();
    return { result: 'subscribed', count: db.subs.length };
}
export function unsubscribe(endpoint) { db.subs = db.subs.filter((s) => s.subscription.endpoint !== endpoint); save(); return { result: 'unsubscribed', count: db.subs.length }; }
export const count = () => db.subs.length;
/** Send to every phone that asked for this kind ('reply' | 'voices' | 'test'); dead subscriptions are dropped. */
export async function send(kind, payload) {
    const targets = db.subs.filter((s) => kind === 'test' || s.prefs[kind]);
    let sent = 0;
    for (const s of targets) {
        try { await webpush.sendNotification(s.subscription, JSON.stringify({ kind, ...payload }), { TTL: 3600, urgency: 'high' }); sent++; }
        catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { db.subs = db.subs.filter((x) => x !== s); save(); } else console.warn('[push]', e.statusCode || e.message); }
    }
    return sent;
}
