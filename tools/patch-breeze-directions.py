"""2026-10-27: back to Breeze as the default voices. The VN-FX direction table (VOICE_DIRECTION) gets the wording the
Fish cast settled on: loud-by-trade voices at conversational volume (the shout only on exclamation lines), Mirko's casual
street-brawler read, and directions for the eleven characters that only had the generic "natural anime voice acting"
(Midoriya, Dabi, Toga, Present Mic, Endeavor, Uraraka, Iida, Tsuyu, Cementoss, Mr. Compress, Mt. Lady). Kirishima and
Kaminari keep their Fish library voices as clips (kirishima_fish.wav, kaminari_fish.wav).
   python tools/patch-breeze-directions.py"""
import re
F = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging\public\scripts\extensions\third-party\VN-Reaction-FX\index.js"
s = open(F, encoding='utf-8').read(); crlf = '\r\n' in s
NL = '\r\n' if crlf else '\n'

def block():
    """(start, end) of the VOICE_DIRECTION table body, so other tables with the same keys are never touched."""
    i = s.index('const VOICE_DIRECTION = {'); j = s.index(NL + '};', i)
    return i, j

def set_line(key, value, comment=''):
    """Replace the VOICE_DIRECTION entry whose line starts with `    <key>:` (quoted or bare), keeping indentation."""
    global s
    pat = re.compile(r"^    (?:'%s'|%s): .*?,(?:\s*//.*)?$" % (re.escape(key), re.escape(key)), re.M)
    q = "'%s'" % key if not re.match(r'^\w+$', key) else key
    line = "    %s: %s,%s" % (q, repr_js(value), ('   // ' + comment) if comment else '')
    i, j = block(); body = s[i:j]
    n = len(pat.findall(body))
    if n == 1: s = s[:i] + pat.sub(lambda m: line, body, count=1) + s[j:]; print('set', key)
    elif n == 0: add_line(line); print('add', key)
    else: raise SystemExit('ambiguous ' + key)

def repr_js(v):
    return "'" + v.replace("\\", "\\\\").replace("'", "\\'") + "'"

def add_line(line):
    global s
    anchor = "    Jiro: '"
    i = s.index(anchor); j = s.index(NL, i) + len(NL)
    s = s[:j] + line + NL + s[j:]

# the loud-by-trade voices: the trade is a quality of the voice at talking volume
set_line('All Might', 'Big, warm, heroic anime hero, confident and kind, at conversational volume. When upset he is grave and heavy, not loud; the famous boom only on lines with an exclamation mark.', 'user 2026-10-27: no more top-of-the-lungs on ordinary lines')
set_line('Bakugo', 'Aggressive, arrogant teenager. Snarling, sharp and clipped at normal volume, bitter and low when angry; explodes only on lines with an exclamation mark.')
set_line('Kirishima', 'Warm, hot-blooded teenage guy and a big-hearted bro. Manly and earnest with chest-out confidence, hyping his friends up, but a young, bright, mid-pitched voice with a little rasp, not deep or heavy. Rough around the edges and sincere, never sly or smooth; loud only on exclamation lines.')
set_line('Mirko', 'Mirko, a pro hero in her late twenties with casual street-brawler talk: loose, clipped, half-sentences, blunt and cocky with a laugh in it. A firm, everyday speaking voice at normal volume, irritated means flat and clipped, not loud; she raises it to a real yell only on lines with an exclamation mark. When she is proud of you she says it quick and gruff so it does not get sappy.', 'user 2026-10-27: casual street brawler, shouty only on exclamations')
# characters that only had the generic direction
set_line('Midoriya', 'Earnest, nervous, determined teenage hero. Quick and heartfelt, a little breathless when thinking out loud, steadies and firms up when it matters.')
set_line('Dabi', 'Bored, scorched drawl. Cruel and amused, low and unbothered, a dry laugh; never raises his voice.')
set_line('Toga', 'Sweet, giddy, sing-song teenage girl with an unhinged edge. Affectionate and unsettling, playful, a giggle under the menace.')
set_line('Present Mic', 'Radio-host hype man. Bright, punchy, performing every line at talk-show volume; the big yell only on lines with an exclamation mark.')
set_line('Endeavor', 'Stern, gruff, commanding older hero. Heavy, impatient and curt, rarely warm; anger is a low growl, not a shout.')
set_line('Uraraka', 'Bright, kind, earnest teenage girl. Warm and encouraging, a little flustered when teased, quick to laugh.')
set_line('Iida', 'Formal, earnest, intense class rep. Precise and proper, chops his sentences into points; raises his voice when principled, the real shout only on lines with an exclamation mark.')
set_line('Tsuyu', 'Flat, frank, calm teenage girl. Matter-of-fact and unhurried, says exactly what she thinks, kind underneath.')
set_line('Cementoss', 'Mild, patient teacher. Even, gentle and unhurried, a little dry.')
set_line('Mr. Compress', 'Theatrical showman. Smooth and playful, a performer\'s flourish in every line, enjoying himself.')
set_line('Mt. Lady', 'Confident, lazy, flirty pro hero. Amused, a bit vain, drawls when bored.')

# Kirishima and Kaminari keep their Fish library voices, rendered as clips
for key, old, new, note in [
    ('Kirishima', "Kirishima: 'ref:mha_kirishima.wav'", "Kirishima: 'ref:kirishima_fish.wav' /* 2026-10-27: Fish library voice c85755b9 rendered as a clip (user keeps it after the move back to Breeze); mha_kirishima.wav spare */", ''),
    ('Kaminari', "Kaminari: 'ref:cast_reki.wav' /* 2026-10-20 Reki (SK8 the Infinity, Matt Shipman dub) clone; mha_kaminari.wav (game clip) kept as spare */", "Kaminari: 'ref:kaminari_fish.wav' /* 2026-10-27: Fish library voice fc450791 rendered as a clip (user keeps it after the move back to Breeze); cast_reki.wav (Reki, SK8) and mha_kaminari.wav spare */", ''),
]:
    assert s.count(old) == 1, key
    s = s.replace(old, new, 1); print('clip', key)

open(F, 'w', encoding='utf-8', newline='').write(s)
print('patched VN-FX index.js')
