// 2026-11-09, the walk-on type system (user: Hebi "is a street thug yet the sprite randomly chosen is an old man"): gives every
// generic set in generics.json its type (npc-types.json carries the words that pick a type) and adds 35 new sets with their
// CharSnap looks (built by vn-setup/art-tools/make_generics2.py + charsnap_batch.py, then install_generics.py + big-build.py).
//   node tools/add-generic-types.mjs      (from vn-player; backup generics.json.pre-types.bak first)
import fs from 'node:fs';
const g = JSON.parse(fs.readFileSync('generics.json', 'utf8'));
const T = { m_cop: 'cop', f_cop: 'cop', m_medic: 'medic', f_nurse: 'medic', m_suit: 'suit', f_suit: 'suit', m_reporter: 'reporter', f_reporter: 'reporter', m_student: 'student', f_student: 'student', m_thug: 'thug', m_elder: 'elder', f_elder: 'elder', m_worker: 'worker', f_civilian: 'civilian', m_tycoon: 'tycoon', f_socialite: 'tycoon' };
for (const [k, v] of Object.entries(g.sets)) { if (!T[k] && !v.type) throw new Error('untyped ' + k); v.type = v.type || T[k]; }
const N = {
    m_civilian: ['civilian', 'm', 'a plain young Japanese man in his mid-twenties, short black hair, an unremarkable friendly face, a grey hoodie under an open dark denim jacket, jeans, hands in the hoodie pocket'],
    m_heckler: ['heckler', 'm', 'a jeering young man in his early twenties, a backwards cap, a loud mocking sneer, a baseball jersey over a long-sleeve shirt, a phone held in one hand'],
    f_heckler: ['heckler', 'f', 'a sneering young woman in her early twenties, pink-streaked dark hair in a high ponytail, heavy eyeliner, a cropped puffer jacket, a phone held in one hand with a smirk'],
    m_punk: ['thug', 'm', 'a wiry street punk in his twenties, spiked dyed-red hair, a lip ring and a nose stud, a torn sleeveless denim vest covered in patches over a mesh shirt, tattooed arms, a restless twitchy grin'],
    f_punk: ['thug', 'f', 'a tough young woman in her twenties, a half-shaved head with the rest in a bleached braid, a split eyebrow scar, a cropped black leather jacket over a bandeau, cargo pants, brass knuckles on one hand'],
    m_villain: ['villain', 'm', 'a sinister man in his thirties, lank dark hair falling over one eye, a thin cruel smile, a long dark coat with a high collar, a half-mask of cracked porcelain pushed up on his forehead, black gloves'],
    f_villain: ['villain', 'f', 'a dangerous woman in her thirties, sleek silver-dyed hair in a severe bob, cold eyes, a fitted dark tactical coat with a fur collar, a thin scar across her lips, gloved hands'],
    m_cultist: ['cultist', 'm', 'a serene cult acolyte in his thirties, shaved head, calm empty eyes, a long sea-grey hooded robe with a rope belt, a small brass oar pendant on a cord'],
    f_cultist: ['cultist', 'f', 'a cult acolyte in her twenties, long sleek dark hair, a tranquil faraway smile, a sea-grey hooded robe with a rope belt, a small brass oar pendant on a cord'],
    m_hero: ['hero', 'm', 'a minor pro hero in his late twenties, spiky teal hair, a confident grin, a bright orange-and-white hero costume with a utility belt and a short cape, a visor pushed up on his forehead'],
    f_hero: ['hero', 'f', 'a minor pro hero in her late twenties, a practical high ponytail, a determined smile, a sleek violet-and-silver hero costume with armoured shoulder pads, a domino mask'],
    m_soldier: ['soldier', 'm', 'a Hero Public Safety Commission operative in his thirties, a buzz cut, a hard unreadable face, black tactical gear with a plate vest marked HPSC, an earpiece, no visible gun'],
    f_soldier: ['soldier', 'f', 'a Hero Public Safety Commission operative in her thirties, dark hair in a tight braid, a cool watchful face, black tactical gear with a plate vest marked HPSC, an earpiece, no visible gun'],
    m_doctor: ['doctor', 'm', 'a hospital doctor in his forties, neat greying hair, wire glasses, a tired kind face, a white coat over a shirt and tie, a stethoscope around his neck, a tablet in one hand'],
    f_doctor: ['doctor', 'f', 'a hospital doctor in her thirties, dark hair in a low knot, a composed clever face, a white coat over a blouse, a stethoscope around her neck, a pen in the coat pocket'],
    m_scientist: ['scientist', 'm', 'a lab researcher in his thirties, messy dark hair, round glasses, an eager absent-minded face, a rumpled lab coat over a graphic tee, safety goggles pushed up on his head, a clipboard'],
    f_scientist: ['scientist', 'f', 'a lab researcher in her late twenties, a short bob with one blue streak, sharp curious eyes, a lab coat over a turtleneck, goggles around her neck, a tablet under one arm'],
    m_teacher: ['teacher', 'm', 'a U.A. faculty teacher in his forties, swept-back dark hair, a stern patient face, a dark suit with a loosened tie, a lanyard with a U.A. staff badge, a folder under one arm'],
    f_teacher: ['teacher', 'f', 'a U.A. faculty teacher in her thirties, hair in a neat bun with reading glasses pushed up on top, a warm firm face, a cardigan over a blouse, a lanyard with a U.A. staff badge, a clipboard'],
    m_teen: ['teen', 'm', 'a street teenager of about sixteen, shaggy black hair with the hood of an oversized hoodie pushed back, a guarded face, the oversized hoodie over baggy jeans, a worn backpack on one shoulder'],
    f_teen: ['teen', 'f', 'a street teenager of about sixteen, dark hair with dyed tips in a messy bun, a wary quick face, an oversized varsity jacket over a tee, headphones around her neck'],
    m_child: ['child', 'm', 'a small Japanese boy of about seven, a round face, big curious eyes, tousled black hair, a yellow raincoat over a striped shirt, a tiny backpack'],
    f_child: ['child', 'f', 'a small Japanese girl of about seven, a round face, big bright eyes, black hair in two short pigtails with red ribbons, a pink hoodie dress, a plush rabbit held in one arm'],
    f_worker: ['worker', 'f', 'a dockyard worker in her thirties, hair tied back under a bandana, a weathered no-nonsense face, an orange hi-vis vest over a grey work shirt, work gloves, a wrench in her belt'],
    m_server: ['server', 'm', 'a bartender in his thirties, slicked-back dark hair, a friendly easy smile, a black vest over a rolled-sleeve white shirt, a long dark apron, a bar towel over one shoulder'],
    f_server: ['server', 'f', 'a cafe waitress in her twenties, brown hair in a side braid, a bright polite smile, a white blouse under a long olive apron, an order pad in the apron pocket'],
    m_butler: ['butler', 'm', 'an impeccable butler in his sixties, silver hair combed back, a composed dignified face, a black tailcoat with a grey waistcoat and white gloves, a pocket watch chain'],
    f_maid: ['butler', 'f', 'a household maid in her twenties, dark hair under a white lace headband, a polite serene face, a classic black dress with a white apron and collar, white gloves'],
    f_caretaker: ['caretaker', 'f', 'a daycare worker in her thirties, soft brown hair in a loose ponytail, a warm patient smile, a pastel yellow smock apron over a striped tee, a star-shaped name tag'],
    m_homeless: ['homeless', 'm', 'a homeless man in his fifties, matted greying hair and a scruffy beard, a weathered hollow face, layered torn coats over a stained hoodie, fingerless gloves'],
    m_priest: ['clergy', 'm', 'a street preacher in his fifties, cropped grey hair, intense eyes, a black cassock with a white collar, a small wooden cross on a cord, a battered book under one arm'],
    m_idol: ['idol', 'm', 'a boy-band pop idol in his early twenties, styled two-tone hair, a dazzling practiced smile, a glittering white stage jacket over a mesh top, a headset microphone'],
    f_idol: ['idol', 'f', 'a pop idol in her early twenties, long pastel-pink twin tails, a sparkling stage smile, a frilly glittering stage dress with ribbons, a headset microphone'],
    m_athlete: ['athlete', 'm', 'an underground ring fighter in his late twenties, cropped hair, a flattened nose and a split eyebrow, taped fists, a sleeveless hoodie over bare muscled arms, a towel around his neck'],
    f_athlete: ['athlete', 'f', 'a ring fighter in her late twenties, hair in tight cornrows, a fierce grin, a sports bra under an open track jacket, taped knuckles, a mouthguard tucked in the jacket pocket'],
};
let added = 0;
for (const [k, [type, gender, look]] of Object.entries(N)) { if (g.sets[k]) continue; g.sets[k] = { gender, type, words: [], look }; added++; }
g._ = 'The generic big-stage sets (pixel/big/gen_<key>): gender, the type that picks them (npc-types.json carries the words), the CharSnap look. A type with several sets of one gender hands out the least-used. 2026-11-09: 35 sets added with the type system; the words lists on the first 17 are the old per-set matcher, kept for reference only.';
fs.writeFileSync('generics.json', JSON.stringify(g, null, 1) + '\n');
console.log(Object.keys(g.sets).length, 'sets,', added, 'added');
