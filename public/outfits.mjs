// VN-Reaction-FX: one outfit state per character, shared by the SillyTavern sprites and the Godot stage (notes §23).
//
// The story decides what people wear. The latest explicit cue for a character anywhere in the chat wins and sticks
// until the story changes it ("still in his costume" keeps the costume at home; "changed into a hoodie" is casual
// until a later cue). A cue only expires when the story clearly moves to a new day. Where there is no cue at all,
// the place decides: home means casual, anywhere else the character's main set (hero). Manual pins in the
// settings (outfitPins, plus the older userOutfit / momoOutfit) override the detector per character.
//
//   outfitState({ chat, upto, place, settings }) -> { sean: 'hero'|'casual'|'vigilante'|'gown'|'sleep', momo: ..., ... }
//
// Outfits: hero (the main sprite set: costume for Sean, pro gear for Mirko/Midnight, the normal sprites for Momo and
// Juri), casual, vigilante (Sean's masked look, Momo's matching black-and-purple), gown (hospital), sleep (pyjamas).

export const OUTFITS = ['hero', 'casual', 'vigilante', 'gown', 'sleep', 'shirtless', 'classic', 'hero2', 'kayama', 'ember', 'gaunt', 'ascended', 'unascended', 'wave'];   // wave: Sean's Run 4 hero outfit (2026-11-30)   // ascended: White Falcon's angelic form (Run 4, 2026-11-28); unascended = his way back to hero   // gaunt: All Might's true form (2026-11-02)
//   // shirtless: Sean only; classic: Momo's original red costume (2026-10-18); kayama: Sean's redesigned hero costume, ember: Momo's matching partner costume (2026-11-01)
// who is tracked: the roster key, how the prose names them, and which outfits they own art for
const GENDER = { sean: 'm', juri: 'm', momo: 'f', mirko: 'f', midnight: 'f', allmight: 'm', falcon: 'm' };
export const TRACKED = {
    sean: { who: /\b(?:Sean|Boom|Kasura|Raijin|Mr\.? Kayama|Kayama[- ]kun)\b/i, has: ['hero', 'kayama', 'casual', 'vigilante', 'gown', 'sleep', 'shirtless', 'wave'] },   // 2026-11-01: Sean took the Kayama name; plain "Kayama" stays Midnight's
    momo: { who: /\b(?:Momo|Yaoyorozu|Creati)\b/i, has: ['hero', 'ember', 'classic', 'hero2', 'casual', 'vigilante', 'gown', 'sleep'] },
    mirko: { who: /\b(?:Mirko|Rumi|Usagiyama)\b/i, has: ['hero', 'casual', 'gown', 'sleep'] },
    midnight: { who: /\b(?:Midnight|Nemuri|(?<!\b(?:Mr\.?|Sean) )Kayama(?![- ]kun))\b/i, has: ['hero', 'casual', 'gown', 'sleep'] },
    juri: { who: /\b(?:Juri|Violet-Two|Violet Two)\b/i, has: ['hero', 'casual', 'gown', 'sleep'] },
    allmight: { who: /\b(?:All Might|Toshinori|Yagi)\b/i, has: ['hero', 'gaunt'] },
    // 2026-11-28: White Falcon's ascended form (falcon@r4_ascended; Run 4 chat #155, Musutafu Stadium). Plain "Falcon" is left out ("falcon crest")
    falcon: { who: /\b(?:White Falcon|Hakutaka)\b/i, has: ['hero', 'ascended', 'unascended'] },   // 2026-11-02: his gaunt true form after Kamino (allmight@gaunt)
};
// the cues, most specific first; each regex runs over one paragraph and the match nearest after a name wins
const CUES = [
    // White Falcon (only he has these looks): the hard-light wings and the angelic plate; and the way back when the light goes out
    ['unascended', /\b(?:(?:his )?wings (?:gutter|flicker|fade|dissolve|vanish|collapse|shatter|break apart|wink out|go out)\w*|power(?:s|ed|ing)? down|(?:his )?(?:light|radiance|halo) (?:fades|faded|dies|died|drains|drained|gutters|guttered|goes out|went out)|(?:his )?(?:ascended|angelic|seraphic) (?:form|armou?r|plate) (?:breaks|broke|shatters|shattered|dissolves|dissolved|fades|faded|cracks apart|cracked apart|falls away|fell away))\b/i],
    ['ascended', /\b(?:ascended (?:form|state|armou?r|plate)|(?:seraphic|angelic) (?:form|armou?r|plate|helm|mask)|(?:six|6) (?:towering |huge |vast |massive |blazing |glowing |blinding |great )?wings|six-winged|halo of (?:floating )?(?:white )?blades|(?:transforms?|transformed|transforming) into (?:an? |his )?(?:angel|angelic|seraph|ascended)\w*)\b/i],
    ['gaunt', /\b(?:true form|skinny form|gaunt form|(?:his|the) (?:skeletal|emaciated|gaunt|withered) (?:form|frame|body)|deflat(?:es|ed|ing)|(?:shrinks?|shrank|shrinking|collapses?|collapsed) (?:back )?(?:down )?(?:in)?to (?:his )?(?:true|skinny|real|gaunt|weakened) (?:form|self|state)|muscle form (?:gives? out|gave out|fades?|faded|collapses?|collapsed|ends?|ended|runs? out|ran out|fails?|failed|is gone|vanishes|vanished)|steam (?:pours?|poured|billows?|billowed|hiss(?:es)?|hissed) off (?:him|his body))\b/i],   // All Might's true form (only he owns 'gaunt')
    ['hero', /\b(?:(?:his |the )?muscle form(?! (?:gives? out|gave out|fades?|faded|collapses?|collapsed|ends?|ended|runs? out|ran out|fails?|failed|is gone|vanishes|vanished))|bulks? up|bulked up|buffs? up|buffed up|swells? (?:back )?(?:in)?to (?:his )?(?:muscle|hero|full|mighty) form)\b/i],   // ...and back to the muscle form
    ['wave', /\b(?:wave[- ]?(?:patterned |pattern )?coat|(?:navy|indigo|wave) (?:hero )?coat|kintsugi|face[- ]?wrap|wrap (?:up )?over (?:his )?(?:nose|mouth|face)|(?:his )?(?:new )?hero outfit|(?:his )?no\.? ?1 (?:look|outfit|coat))\b/i],   // 2026-11-30: Sean's Run 4 hero outfit (only he has 'wave')
    ['vigilante', /\b(?:skull[- ]?mask|pulls? (?:up |on )?(?:his|her|the) (?:hood|mask)|vigilante (?:gear|outfit|clothes|suit|costume)|masked up|mask on|(?:matching|black[- ]and[- ]purple) (?:outfit|gear|costume|suit)|(?:outfit|gear|costume|suit) (?:that )?match(?:es|ing) (?:his|Sean['’]s|Boom['’]s)|star armband)\b/i],
    ['gown', /\b(?:hospital gown|paper gown|patient gown|(?:in|into|wearing) (?:a|the|his|her) gown|gowned)\b/i],
    ['sleep', /\b(?:pajamas|pyjamas|pjs|nightgown|nightshirt|sleep(?:wear| clothes| shirt| pants)|(?:changed|changes|dressed) for bed|(?:boxers|shorts) and (?:a |an )?(?:t-shirt|tee|tank)|bed clothes)\b/i],
    ['shirtless', /\b(?:shirtless|bare[- ]chest(?:ed)?|(?:takes?|took|pulls?|pulled|strips?|stripped|peels?|peeled) (?:off )?his (?:shirt|tee|t-shirt|hoodie)(?: off)?)\b/i],
    ['casual', /\b(?:(?:black|dark|grey|gray|navy|charcoal|business|tailored|three-piece|pant|plain|borrowed) suit|suit jacket|blazer|sweater|cardigan|blouse|button[- ](?:down|up) shirt|dress shirt|slacks|sundress|(?:a|her|the|navy|black|red|white|summer|cocktail|evening) dress|kimono|yukata|turtleneck|hoodie|bomber|sweats|sweatpants|sweatshirt|t-shirt|tee shirt|tee|tank top|jeans|joggers|track pants|flannel|civvies|street clothes|plain clothes|casual (?:clothes|wear)|off[- ]duty clothes|(?:changes?|changed|changing) (?:clothes|into (?!(?:his|her|the) (?:costume|gear|uniform|suit)))|out of (?:his|her|the) (?:costume|mask|gear|uniform|suit|leotard)|mask off|hood off|(?:costume|mask|gear) (?:comes|came) off)\b/i],
    ['hero', /\b(?:hero (?:costume|gear|suit|outfit)|utility belt|support (?:belt|pouches)|in (?:his|her) (?:red|hero) (?:costume|suit|gear)|(?:his|her) (?:red|hero) costume|(?:his|her) costume|suits? up|suited up|costume on|in (?:full )?costume|(?:red|hero) leotard|(?:school|U\.?A\.?) uniform|in uniform|(?:his|her|the) (?:cape|gi) (?:on|back on)|back in (?:his|her) (?:costume|gear)|hadn['’]t changed|still (?:in|wearing) (?:his|her|the) (?:costume|gear|uniform|suit))\b/i],
];
// the story moves to another day: cues before this point stop being "the same scene"
const NEW_DAY = /\b(?:the (?:next|following) (?:morning|day)|next morning|the morning after|(?:two|three|several|a few|\d+) days? later|that morning|dawn (?:broke|came)|sunrise)\b/i;
// hypotheticals, plans and memories are not cues ("she might as well wear my hoodie", "he'll change later"); a plain
// "later" or "after" is not one ("After practice, Momo changed into a hoodie" is a real change of clothes)
const SENT_BREAKS = ['. ', '? ', '! ', '." ', '?" ', '!" ', '.” ', '?” ', '!” ', '</say>'];
const OFF_WORD = /\b(?:if|unless|would|could|should|might|will|won't|going to|gonna|plans? to|wants? to|needs? to|about to|used to|had worn|imagin\w*|remember\w*|dream\w*|wish\w*)\b|'(?:ll|d)\b/i;

// the story's day, from a scene tag's time ("Wednesday, 10:17 PM", "Day 12, 23:40", a date) or the HUD "when:" line
const DAY_RE = /\b((?:mon|tues|wednes|thurs|fri|satur|sun)day|day \d+|\d{4}-\d{2}-\d{2}|(?:january|february|march|april|may|june|july|august|september|october|november|december) \d{1,2})\b/i;
// the story's clock from the latest scene tag, as an hour 0-23 (null when none): a clock that jumps back by more than
// six hours (11:54 PM -> 7:10 AM) is the next day even when the tag names no weekday
export function hourOf(mes) {
    const t = String(mes || '');
    const tag = [...t.matchAll(/<scene\b[^>]*\btime\s*=\s*"([^"]*)"/gi)].pop();
    if (!tag) return null;
    const m = tag[1].match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
    if (m) return (Number(m[1]) % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0);
    const m24 = tag[1].match(/\b([01]?\d|2[0-3]):[0-5]\d\b/);
    return m24 ? Number(m24[1]) : null;
}
export function dayOf(mes) {
    const t = String(mes || '');
    const tags = [...t.matchAll(/<scene\b[^>]*\btime\s*=\s*"([^"]*)"/gi)].map(x => x[1]);
    const hud = t.match(/<hud>[\s\S]*?\b(?:when|time)\s*[:：]\s*(.+?)\s*$/im);
    for (const src of [...tags.reverse(), hud ? hud[1] : '']) { const d = src.match(DAY_RE); if (d) return d[1].toLowerCase(); }
    return '';
}
let cache = { key: '', state: null, cues: null };

function paragraphs(mes) { return String(mes || '').replace(/<hud>[\s\S]*?<\/hud>/gi, '').split(/\n\s*\n/); }

// the last explicit cue per character, scanning the whole chat (swipes and deletes stay correct)
export function scanCues(chat, upto) {
    const found = {};         // key -> { outfit, at: [mesIdx, para], text }
    let carry = null;         // a paragraph about one person carries into the next when that one names nobody
    let day = '';             // the story's day from the scene tags: a new day retires old cues
    let lastHour = null;
    for (let i = 0; i <= upto && i < chat.length; i++) {
        const m = chat[i];
        // every message with text counts (user lines and the Narrator's replies alike; nothing is skipped by flag)
        if (!m || typeof m.mes !== 'string' || !m.mes.trim()) continue;
        const d = dayOf(m.mes);
        const h = hourOf(m.mes);
        if ((d && day && d !== day) || (h != null && lastHour != null && h < lastHour - 6)) for (const k of Object.keys(found)) found[k].stale = true;
        if (d) day = d;
        if (h != null) lastHour = h;
        for (const para of paragraphs(m.mes)) {
            // (a "next morning" in the prose is usually someone remembering; the scene tags carry the real clock)
            const names = [];
            for (const [k, t] of Object.entries(TRACKED)) for (const hit of para.matchAll(new RegExp(t.who.source, 'gi'))) names.push([hit.index, k]);
            names.sort((a, b) => a[0] - b[0]);
            const only = new Set(names.map(n => n[1])).size === 1 ? names[0][1] : null;
            if (only) carry = only;
            // every cue in the paragraph, in reading order: the last one about a person is what they wear now
            const hits = [];
            for (const [outfit, re] of CUES) for (const hit of para.matchAll(new RegExp(re.source, 'gi'))) hits.push([hit.index, outfit, hit[0]]);
            hits.sort((a, b) => a[0] - b[0]);
            for (const [at, outfit, text] of hits) {
                // the sentence the cue sits in (a quoted line before it is another sentence: "I'll walk you." She stands,
                // turtleneck... is a real turtleneck)
                const sentStart = Math.max(0, ...SENT_BREAKS.map(b => { const i = para.lastIndexOf(b, at); return i < 0 ? 0 : i + b.length; }));
                const before = para.slice(Math.max(sentStart, at - 40), at);
                if (OFF_WORD.test(before.replace(/\bAll Might\b/gi, ''))) continue;   // "All Might" is a name, not a hypothetical "might" (2026-11-02)
                // whose cue: the nearest name before it in the paragraph, else the paragraph's only subject,
                // else the subject carried from the previous paragraph
                let who = null;
                // "his hospital gown" after "Mirko's lap" is Juri's, not Mirko's: the pronoun's gender filters the names
                // the pronoun may be part of the cue itself ("his costume", "her hero costume") or sit just before it
                const lead = text.match(/^(his|her)\b/i);
                const pron = lead || before.slice(-14).match(/\b(his|her)\b(?![^.]*\b(his|her)\b)/i);
                const g = pron ? (pron[1].toLowerCase() === 'his' ? 'm' : 'f') : null;
                // the sentence's subject wins: "Juri sits between Midnight and Momo, wrapped in a hoodie" is Juri's hoodie
                for (const [nat, k] of names) if (nat >= sentStart && nat <= sentStart + 4 && nat < at && (!g || GENDER[k] === g)) who = k;
                if (!who) for (const [nat, k] of names) if (nat < at && (!g || GENDER[k] === g)) who = k;
                // with a pronoun's gender known: only a name of that gender before the cue, else the carried subject if it
                // fits, else nobody ("his costume" next to Mirko is someone else's; "the boy ... his gown" is the carried Juri)
                if (!who && g) { const fit = [...new Set(names.filter(n => n[0] < at).map(n => n[1]))].filter(k => GENDER[k] === g); if (fit.length === 1) who = fit[0]; }
                if (!who && g && carry && GENDER[carry] === g) who = carry;
                if (!who && !g) who = only || (names.length ? null : carry);
                if (!who || !TRACKED[who].has.includes(outfit)) continue;
                found[who] = { outfit, at: i, text, stale: false, para: para.slice(Math.max(0, at - 60), at + 30).replace(/\s+/g, ' ') };
            }
            if (names.length && !only) carry = null;
        }
    }
    return found;
}

// the place decides only when the story never said: home is casual, anywhere else the main set
const HOME = /\b(?:common room|dorm|apartment|momo['’]?s? room|sean['’]?s? room|bedroom|kitchen|heights alliance|lounge|dining|living room)\b/i;
const BEDS = /\b(?:hospital|icu|ward|clinic|infirmary|recovery (?:room|girl)|med bay|medical)\b/i;
export function placeDefault(key, place) {
    const p = String(place || '');
    if (BEDS.test(p) && key === 'sean') return 'hero';           // a visitor; the patient gets a cue ("gown") from the prose
    if (HOME.test(p)) return 'casual';
    return 'hero';
}

// a pin is a string (a LOCK: VN-FX's drawer / 👥 panel, the player's 🔒) or { look, at } from the player: it holds from reply `at` until the
// story next dresses that character (a cue on a later reply), then the detector takes over again
export function pinOf(key, settings) {
    const s = settings || {};
    const pins = s.outfitPins || {};
    const raw = pins[key]; const look = raw && typeof raw === 'object' ? raw.look : raw; const at = raw && typeof raw === 'object' ? Number(raw.at) : null;
    let v = look || 'auto';
    if (key === 'sean' && (!look || look === 'auto')) v = s.userOutfit || 'auto';
    if (key === 'momo' && (!look || look === 'auto')) v = s.momoOutfit === 'normal' ? 'hero' : (s.momoOutfit === 'vigilante' ? 'vigilante' : 'auto');
    return OUTFITS.includes(v) ? v : 'auto';
}
export const pinAt = (key, settings) => { const raw = settings?.outfitPins?.[key]; return raw && typeof raw === 'object' && Number.isFinite(Number(raw.at)) ? Number(raw.at) : null; };

// the state for everyone tracked (and the cue behind it, for the panel)
export function outfitState({ chat = [], upto = null, place = '', settings = null } = {}) {
    const last = upto == null ? chat.length - 1 : Math.min(upto, chat.length - 1);
    const key = `${last}:${String(chat[last]?.mes || '').length}:${place}`;
    const cues = cache.key === key && cache.cues ? cache.cues : scanCues(chat, last);
    cache = { key, cues, state: null };
    const state = {}, why = {};
    for (const k of Object.keys(TRACKED)) {
        const pin = pinOf(k, settings); const at = pinAt(k, settings);
        const c = cues[k];
        if (pin !== 'auto' && !(at != null && c && c.at > at)) { state[k] = pin; why[k] = at != null ? `pinned (#${at})` : 'pinned'; continue; }
        if (c && !c.stale) { state[k] = c.outfit; why[k] = `"${c.text}" (#${c.at})`; continue; }
        // a cue retired by a new day still holds while the place agrees with it (a patient stays in the gown while the
        // scene is still a hospital; a hoodie stays while still at home)
        if (c && c.stale) {
            const home = HOME.test(place), beds = BEDS.test(place);
            const keep = (c.outfit === 'gown' && beds) || (c.outfit === 'casual' && home) || (c.outfit === 'sleep' && (home || beds)) || ((c.outfit === 'hero' || c.outfit === 'vigilante') && !home && !beds);
            if (keep) { state[k] = c.outfit; why[k] = `"${c.text}" (#${c.at}, earlier day, place agrees)`; continue; }
        }
        state[k] = placeDefault(k, place);
        why[k] = c?.stale ? `new day after "${c.text}" → ${place ? 'place' : 'default'}` : (place ? `place: ${place}` : 'default');
        // a stale cue of the same kind the place would give anyway keeps its wording
    }
    // Momo's hero look is her ORIGINAL red costume (user 2026-10-18: "for now I'd like all sprites to be her original")
    // until she becomes Sean's partner and gets a new outfit: then settings.momoHeroLook = 'partner' brings back the
    // black-and-purple hero set. The matching vigilante outfit stays its own cue either way.
    // 2026-11-01 (user: "Active now"): her hero look is the ember partner costume that matches Sean's Kayama set;
    // momoHeroLook = 'classic' brings back the red original, 'partner' the black-and-gold hero2
    if (state.falcon === 'unascended') state.falcon = 'hero';   // the wings went out: his normal armour again
    if (state.momo === 'hero') state.momo = settings?.momoHeroLook === 'classic' ? 'classic' : settings?.momoHeroLook === 'partner' ? 'hero2' : 'ember';   // 2026-10-28: the partner look is the new black-and-gold set (hero2), not the old black-and-purple one
    // Sean's hero look is his redesigned costume (the Kayama set, user 2026-11-01: "make it the active set for my hero costumed
    // form"); settings.seanHeroLook = 'raijin' brings back the first, gold-trimmed costume
    // (a pin on plain 'hero' in the outfit picker still shows the first costume)
    if (state.sean === 'hero' && !/^pinned/.test(why.sean || '') && settings?.seanHeroLook !== 'raijin') state.sean = 'kayama';
    return { state, why };
}

// a one-line readout for the settings panel / console
export function describe(st) { return Object.entries(st.state).map(([k, v]) => `${k[0].toUpperCase()}${k.slice(1)} ${v}`).join(' · '); }
