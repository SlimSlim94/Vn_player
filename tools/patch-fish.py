"""2026-10-27: Fish Audio joins Breeze as a voice provider. VNP_TTS=fish (the default when fish.key exists) sends spoken
lines to drama-3 with a short [direction] and narration to the plain model, through fish.mjs; VNP_TTS=breeze keeps
the local server exactly as before. The cache key carries the provider so a rollback never serves the other one's
files, Sean's sung lines stay a Breeze-only feature, and /api/voices/status reports the provider and the month's spend.
   python tools/patch-fish.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if a not in s: raise SystemExit(f'anchor missing in {path}: {a[:70]!r}')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(ROOT, 'voices.mjs'), [
    ("""import { parse, plain, words } from './public/parse.mjs';
""",
     """import { parse, plain, words } from './public/parse.mjs';
import * as fish from './fish.mjs';
"""),
    ("""const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
""",
     """const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
// the provider: VNP_TTS=fish|breeze; unset = Fish when a key is present, else Breeze
export const PROVIDER = (process.env.VNP_TTS || (fish.available() ? 'fish' : 'breeze')).toLowerCase() === 'fish' && fish.available() ? 'fish' : 'breeze';
"""),
    ("""export const keyOf = (who, text) => `${who}|${plain(text)}`;""",
     """export const keyOf = (who, text) => `${PROVIDER === 'fish' ? 'fish|' : ''}${who}|${plain(text)}`;   // Breeze keys are the old ones, so a rollback finds its cache"""),
    ("""        const v = voiceFor(page.who);
        let r = null;
        if (v.canon === 'Sean' && page.kind === 'say' && words(text) >= 3) {""",
     """        const v = voiceFor(page.who);
        if (PROVIDER === 'fish') {   // Fish Audio: a library voice id for the character when cast-fish.json names one, else its clip as a private clone
            const c = castData(); const nref = String(c.voices.Narrator).replace(/^ref:/, ''), mref = String(c.male).replace(/^ref:/, '');
            const clip = fish.clipFor(v.canon, v.key, page.who); const ref = clip || v.ref;   // a clip named for the character beats the cast.json fallback
            const fv = fish.libraryVoice(v.canon, v.key, page.who, !clip && v.ref === nref ? 'Narrator' : !clip && v.ref === mref ? 'default' : '');
            const out = await fish.tts(page, { ref: fv ? null : ref, voice: fv, canon: v.canon, direction: page.kind === 'say' ? fish.directionFor(v.canon, v.key, page.who) : '' });
            const f = path.join(DIR, `${hash(key)}.${extOf(out.contentType)}`); fs.writeFileSync(f, out.buf); prune(); return f;
        }
        let r = null;
        if (v.canon === 'Sean' && page.kind === 'say' && words(text) >= 3) {"""),
    ("""export const mimeOf = (f) =>""",
     """/** For /api/voices/status: which provider voices the story, and (Fish) this month's bytes and estimated spend. */
export function providerInfo() { return PROVIDER === 'fish' ? { provider: 'fish', models: { say: fish.modelFor('say'), narration: fish.modelFor('narration') }, usage: fish.usageSummary() } : { provider: 'breeze' }; }
export const mimeOf = (f) =>"""),
])

patch(os.path.join(ROOT, 'server.js'), [
    ("""        if (url.pathname === '/api/voices/status') { const m = await engine.lastMessage().catch(() => null); return json(res, 200, m ? { i: m.i, ...voices.readyCount(m.mes, { user: m.is_user }) } : {}); }""",
     """        if (url.pathname === '/api/voices/status') { const m = await engine.lastMessage().catch(() => null); return json(res, 200, { ...(m ? { i: m.i, ...voices.readyCount(m.mes, { user: m.is_user }) } : {}), ...voices.providerInfo() }); }"""),
])
print('patched voices.mjs, server.js')
