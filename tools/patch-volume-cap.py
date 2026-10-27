"""2026-10-27: Drama 3 turns "upset" into a top-of-the-lungs scream (All Might's "He was robbed in our infirmary." had no
exclamation mark, no capitals, no tone tag, and still came out yelled; his direction said "booming"). Two changes:
 - cast-fish.json gains a global `cap` clause that fishText appends to every Drama 3 direction: upset means a raised,
   tight voice, the full shout only on lines written with an exclamation mark or in capitals.
 - the "loud by trade" directions (All Might, Bakugo, Present Mic, Kirishima, Iida) are reworded so the loudness is a
   quality of the voice at conversational volume, with the boom reserved for exclamation lines.
   python tools/patch-volume-cap.py"""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

P = os.path.join(ROOT, 'cast-fish.json')
raw = open(P, encoding='utf-8').read(); crlf = '\r\n' in raw
c = json.loads(raw)
out = {}
for k, v in c.items():
    out[k] = v
    if k == 'directions':
        pass
# keep the comment next to the directions: insert the cap entries right before "directions"
new = {}
for k, v in c.items():
    if k == 'directions':
        new['_cap'] = ("Appended to every Drama 3 direction (after the character's, before the writer's [tone: x]). Drama 3 reads 'upset' "
                       "as a full scream; this keeps raised voices raised and saves the real shout for lines the writer marked with "
                       "an exclamation mark or capitals. Empty string turns it off.")
        new['cap'] = "upset means a raised, tight voice, not a scream; a full shout only when the line has an exclamation mark"
    new[k] = v
c = new
d = c['directions']   # the cap carries the exclamation-mark rule, so the per-character directions no longer repeat it
d['All Might'] = 'big warm heroic voice, confident and kind, at conversational volume'
d['Bakugo'] = 'aggressive, arrogant teenager; snarling, sharp and clipped at normal volume'
d['Present Mic'] = 'radio-host hype man; bright, punchy, performing every line at talk-show volume'
d['Kirishima'] = 'warm, hot-blooded teenage bro; manly, earnest, chest-out confidence, young bright mid-pitched voice with a little rasp, never smooth'
d['Iida'] = 'formal, earnest, intense class rep; precise, raises his voice when principled'
d['Mirko'] = 'casual street-brawler, loose and clipped, firm everyday voice at normal volume, not shouting; blunt, cocky, a laugh in it'
s = json.dumps(c, indent=2, ensure_ascii=False) + '\n'
if crlf: s = s.replace('\n', '\r\n')
open(P, 'w', encoding='utf-8', newline='').write(s)
print('cast-fish.json: cap +', len(c['cap']), 'bytes; directions reworded:', 5)

F = os.path.join(ROOT, 'fish.mjs')
s = open(F, encoding='utf-8').read(); crlf = '\r\n' in s
a = "        const dir = [direction || config().directions[canon] || '', tone ? tone.trim() : ''].filter(Boolean).join('; ');"
b = "        const dir = [direction || config().directions[canon] || '', config().cap || '', tone ? tone.trim() : ''].filter(Boolean).join('; ');   // cap: upset = raised voice, the scream only on ! lines"
if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
assert s.count(a) == 1, 'anchor'
s = s.replace(a, b, 1)
open(F, 'w', encoding='utf-8', newline='').write(s)
print('fish.mjs: cap appended to drama-3 directions')
