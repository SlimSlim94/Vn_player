r"""2026-10-28: Momo's black-and-gold PARTNER costume ("hero2", vn-setup/sprite-originals/momo-hero2) wired behind the existing
switch: settings.momoHeroLook = 'partner' now maps her hero look to 'hero2' (it used to fall back to the old black-and-purple
set). OUTFITS / her outfit list / the VN-FX outfit picker learn 'hero2'; the player's lookOf treats hero2 like classic
(own act poses and damage tiers). bigstage.js was patched separately (lookPre / heroLike).
   python tools/patch-momo-hero2.py"""
VNFX = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging\public\scripts\extensions\third-party\VN-Reaction-FX"
PLAYER = r"C:\Users\seanr\Documents\vn-player\public"

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        assert s.count(a) == 1, (path, a[:70], s.count(a)); s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

SWITCH = ("    if (state.momo === 'hero' && settings?.momoHeroLook !== 'partner') state.momo = 'classic';",
          "    if (state.momo === 'hero') state.momo = settings?.momoHeroLook === 'partner' ? 'hero2' : 'classic';   // 2026-10-28: the partner look is the new black-and-gold set (hero2), not the old black-and-purple one")
OUT = ("export const OUTFITS = ['hero', 'casual', 'vigilante', 'gown', 'sleep', 'shirtless', 'classic'];",
       "export const OUTFITS = ['hero', 'casual', 'vigilante', 'gown', 'sleep', 'shirtless', 'classic', 'hero2'];")
HAS = (r"    momo: { who: /\b(?:Momo|Yaoyorozu|Creati)\b/i, has: ['hero', 'classic', 'casual', 'vigilante', 'gown', 'sleep'] },",
       r"    momo: { who: /\b(?:Momo|Yaoyorozu|Creati)\b/i, has: ['hero', 'classic', 'hero2', 'casual', 'vigilante', 'gown', 'sleep'] },")
for f in (VNFX + r"\outfits.js", PLAYER + r"\outfits.mjs"):
    patch(f, [SWITCH, OUT, HAS])
patch(VNFX + r"\index.js", [
    ("momo: ['classic', 'vigilante', 'casual', 'sleep', 'gown'],", "momo: ['classic', 'hero2', 'vigilante', 'casual', 'sleep', 'gown'],"),
    ("    if (k === 'momo') s.momoOutfit = v === 'hero' || v === 'classic' ? 'normal' : v === 'vigilante' ? 'vigilante' : 'auto';",
     "    if (k === 'momo') s.momoOutfit = v === 'hero' || v === 'classic' || v === 'hero2' ? 'normal' : v === 'vigilante' ? 'vigilante' : 'auto';"),
])
patch(PLAYER + r"\app.js", [
    ("    const lv = damageOf(key); const pre = look === 'classic' ? 'classic_' : '';\n    if (lv && (!look || look === 'classic') && hasSet(`${key}@${pre}dmg${lv}`)) look = `${pre}dmg${lv}`;",
     "    const lv = damageOf(key); const pre = look === 'classic' || look === 'hero2' ? `${look}_` : '';   // looks with their own act / damage sets (Momo's classic and hero2)\n    if (lv && (!look || look === 'classic' || look === 'hero2') && hasSet(`${key}@${pre}dmg${lv}`)) look = `${pre}dmg${lv}`;"),
    ("const actLook = look === 'classic' ? 'classic_act' : 'act';", "const actLook = look === 'classic' || look === 'hero2' ? `${look}_act` : 'act';"),
])
print('patched outfits.js, outfits.mjs, index.js, app.js')
