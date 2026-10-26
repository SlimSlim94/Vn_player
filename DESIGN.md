---
name: VN Player
description: Nocturne Cinema — a prestige visual-novel player with full-presence character staging, frosted-obsidian dialogue stage, dynamic character signature accents, and broadcast letterbox chrome.
colors:
  bar-black: "#030407"
  frame-ink: "#06080d"
  well: "#0b0f17"
  well-hi: "#121824"
  seam: "rgba(148, 163, 184, 0.14)"
  line: "rgba(148, 163, 184, 0.24)"
  mute: "#7c899e"
  subtitle-grey: "#cbd5e1"
  subtitle-white: "#f8fafc"
  disc-blue: "#7fb7ff"
  disc-ink: "#040b14"
typography:
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "0.22em"
  headline:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.18
    letterSpacing: "0.035em"
  title:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.18em"
  subtitle:
    fontFamily: "Source Sans 3, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 400
    lineHeight: 1.42
    letterSpacing: "normal"
  body:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "17.5px"
    fontWeight: 400
    lineHeight: 1.66
    letterSpacing: "normal"
  control:
    fontFamily: "Source Sans 3, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "normal"
  label:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.18em"
rounded:
  none: "0"
  hair: "2px"
  chip: "14px"
  stage: "16px"
  pill: "22px"
  round: "50%"
spacing:
  xs: "4px"
  sm: "6px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  xxl: "20px"
components:
  button-round:
    backgroundColor: "rgba(14, 19, 29, 0.72)"
    textColor: "{colors.subtitle-grey}"
    rounded: "{rounded.round}"
    size: "40px"
  button-round-on:
    backgroundColor: "rgba(127, 183, 255, 0.12)"
    textColor: "{colors.disc-blue}"
    rounded: "{rounded.round}"
    size: "40px"
  button-round-active:
    backgroundColor: "#172030"
    textColor: "{colors.subtitle-white}"
    rounded: "{rounded.round}"
    size: "40px"
  button-send:
    backgroundColor: "linear-gradient(135deg, #8ec5ff 0%, #5899f5 100%)"
    textColor: "{colors.disc-ink}"
    rounded: "{rounded.round}"
    size: "42px"
  button-danger:
    backgroundColor: "rgba(12, 15, 22, 0.6)"
    textColor: "{colors.mute}"
    rounded: "{rounded.round}"
    size: "38px"
  button-resume:
    backgroundColor: "rgba(12, 18, 28, 0.92)"
    textColor: "{colors.disc-blue}"
    rounded: "21px"
    padding: "0 20px 0 14px"
    height: "42px"
    typography: "{typography.label}"
  button-wide:
    backgroundColor: "rgba(15, 21, 33, 0.8)"
    textColor: "{colors.subtitle-white}"
    rounded: "14px"
    height: "44px"
    width: "100%"
  chip-recall:
    backgroundColor: "rgba(127, 183, 255, 0.1)"
    textColor: "{colors.disc-blue}"
    rounded: "{rounded.chip}"
    padding: "0 10px"
    height: "28px"
    typography: "{typography.label}"
  input-line:
    backgroundColor: "rgba(12, 16, 25, 0.92)"
    textColor: "{colors.subtitle-white}"
    rounded: "21px"
    padding: "10px 16px"
    height: "42px"
    typography: "{typography.control}"
  sheet:
    backgroundColor: "rgba(8, 11, 18, 0.96)"
    textColor: "{colors.subtitle-grey}"
    rounded: "22px 22px 0 0"
    padding: "16px 20px 22px"
  eyecatch:
    backgroundColor: "{colors.bar-black}"
    textColor: "{colors.subtitle-white}"
    rounded: "{rounded.none}"
    padding: "28px"
    typography: "{typography.display}"
---

# Design System: VN Player ("Nocturne Cinema" Revamp)

## What Changed in the `ui-revamp` Branch (Summary for Claude & Sean)

> **Git Branch Note:** The untouched original baseline ("Blu-ray Eyecatch") is committed on `main` (`git checkout main` to rollback at any time). All revamp changes live on branch `ui-revamp` (`public/style.css`, `public/extras.css`, `public/app.js`, `public/sw.js`, `DESIGN.md`). All Engine Contract IDs, classes, `window.vnp` globals, routes, and Playwright probes (`tools/shot-player.mjs`, `tools/shot-extras.mjs`) are 100% preserved.

### Key Visual & UX Overhauls
1. **Full-Presence VN Character Staging (`#cast`, `.actor`):**
   - **Fixed tiny sprites on mobile:** Previously `.actor` at 3 characters was `36%` wide by `60%` tall with `object-fit: contain`, shrinking portraits to tiny ~180px figures at the bottom of the phone screen. Sprites now command the stage (`82%×88%` solo, `66%×84%` duo at `28% / 72%`, `55%×79%` trio at `19% / 50% / 81%`).
   - **Fixed ghost/transparent non-speaking characters:** Previously `.actor.dimmed` set `opacity: .55`, causing background street markings to bleed through characters' bodies. Non-speaking actors now remain `opacity: 1` (100% solid) and step into atmospheric shadow via `filter: saturate(0.68) brightness(0.54) contrast(0.96)` and a subtle `scale(0.96) translateY(6px)`.
   - **Key-Light Speaking Rim Glow:** Speaking characters step forward (`scale(1.04) translateY(-4px)`) with a subtle character-colored rim glow (`drop-shadow(0 0 18px color-mix(in srgb, var(--speaker-accent) 28%, transparent))`).
2. **Prestige Frosted-Obsidian VN Dialogue Stage (`#sub`, `#sub-who`, `#sub-line`):**
   - **Fixed floating mid-screen subtitles:** Removed the `renderCast()` height-check that pushed `#sub` into the middle of the sky/street above short sprites. `#sub` is now a dedicated lower-stage frosted-glass dialogue deck (`backdrop-filter: blur(12px) saturate(1.25)`, subtle top specular border tinted with `--speaker-accent`, animated advance chevron `▾` at bottom-right).
   - **Distinct Dialogue vs. Narration Typography:** Spoken lines (`#sub-line.say`) render in crisp `20px` Source Sans 3 beneath a diamond-badged speaker nameplate (`◆ SEAN`); narration/action lines (`#sub-line.narration`, `.action`) render in `18px` Literata editorial serif with the speaker row collapsed. Removed the hard 3-line truncation clip (`-webkit-line-clamp: 3`) in favor of `max-height: 7.2em` so longer lines are never cut off mid-sentence.
   - **Live Voice Waveform (`#sub.voicing`):** When Breeze TTS audio (`S.audio`) is actively playing, `#sub-who` displays an animated 3-bar voice equalizer next to the speaker's name.
3. **Dynamic Character Signature Accents (`CHAR_ACCENT` / `--speaker-accent` / `--char-color`):**
   - While Disc Blue (`#7fb7ff`) remains the core system accent, each cast member now carries a signature hue (`Sean: #a78bfa` violet, `Momo: #fb7185` crimson-rose, `Mirko: #fbbf24` lunar gold, `Midnight: #c084fc` orchid, `Bakugo: #fb923c` nitro orange, `Midoriya: #34d399` emerald, `Todoroki: #38bdf8` frost cyan, `All Might: #facc15` gold, etc.).
   - `--speaker-accent` dynamically tints `#sub-who`, the dialogue box's top specular edge, the speaking sprite's rim glow, and each speaker's left bar & header in the `#script` overlay (`--char-color`).
4. **Inline Character Thought Peek Banner (`#mind-bar`):**
   - `extractMinds()` parses both `mind <Name>: <thought> → <intent>` entries from `<hud>` AND `💭 <Name> — <quote>` entries from `<peek>`, merging them per character and rendering a translucent frosted-glass telepathy banner at the top of `#frame` (`#mind-bar`) complete with the character's expression portrait avatar (`.mind-ava`), first-person `<peek>` quote, `<hud>` tactical intent (`→ ...`), and `<hud>` `milestone` ribbon (`.mind-mile`).
   - It automatically highlights the currently speaking NPC's inner thought (or the primary on-stage listener's thought when Sean/Narrator is speaking) tinted with their signature `--mind-color`, and provides one-tap character pills (`Momo`, `Mirko`, `Bakugo`, `Iida`, `All Might`) plus a collapse/expand toggle (`▴`/`▾`).
5. **Kinetic Stage Delivery (`#sub[data-delivery]`, `#sub-cutin`, `#sub-meta`, `.tw-w`):**
   - **Cadenced Word-by-Word Typewriter (`twWrap` / `.tw-w`):** Every beat reveals words with a smooth kinetic slide-and-focus stagger (`15ms` per word with punctuation rhythm pauses), while keeping full `textContent` in the DOM immediately. Tapping the stage while a line is revealing snaps it to instant completion (`.tw-done`) before advancing on the next tap.
   - **Persona-Style Angled Eye/Face Cut-In Strip (`#sub-cutin`):** Docked along the top of `#sub`, displays a skewed cyber-cinema eye/face crop (`.ci-eyes`) of the active beat's focal character, speed-line tint in their signature color, dramatic beat callout (`MOMO // ☀ INTIMATE BEAT`, `BAKUGO // 💥 HIGH IMPACT`), and beat counter (`BEAT 1/24`).
   - **Dynamic Speech Box Delivery Modes (`#sub[data-delivery="shout|whisper|thought|callout|normal"]`) & Live Tone/Mood Badges (`#sub-meta`):** Automatically analyzes `[tone: ...]`, `[hot]`, `[whisper]`, `.kt-*` classes, `<mood>`, `<moment>`, and `<fx>` cues to morph `#sub` between high-impact spiked/glowing Shout frames, hushed dashed Whisper frames, violet Thought frames, and gold Tactical Broadcast Callout cards (`<!-- FX -->`), accompanied by live `.s-badge` pills (`💥 HIGH IMPACT`, `🤫 WHISPER`, `🤝 PACT SEALED`, `😳 BLUSH · LV.2`, `⚡ MOMENT · GAZE`).
6. **Manga Stage Reactions & Unlocked Screen FX (`.actor-badge`, `data-react`, `fxForPage`):**
   - **Unlocked `<fx>` Cues:** Fixed `fxForPage()` so `<fx>` tags fire on every beat in Play Mode (previously gated behind a 3-minute message age check).
   - **Floating Character Emotion Badges (`.actor-badge`) & Sprite Physics (`data-react`):** Each `.actor` on `#cast` displays a skewed manga emotion/status badge (`☀ UNGUARDED SMILE`, `💗 HELD HAND`, `🔥 FIRED UP LV.2`) and reacts physically (`actor-shout`, `actor-hop`, `actor-jolt`) with mood-colored rim lighting.
7. **Graphic-Novel / Webtoon Read Mode (`#script`, `.sc-scene`, `p.say`, `.sc-minds`):**
   - **Cinematic Scene Plate Banners (`.sc-scene`):** Renders letterboxed `82px` visual banners using the actual scene background art (`/st/backgrounds/...`) at the start of the script and at every mid-reply `<scene>` cut.
   - **Illustrated Character Speech Cards (`p.say`):** Every spoken line in `#script` features a `44px × 44px` character expression portrait avatar (`.sc-ava`), signature color border, inline mood/delivery pills (`.sc-pill`), and beat jump indicator (`▶ #N`).
   - **Tactical Broadcast Cards (`p.callout`) & Telepathy Grid (`.sc-minds`):** `<!-- FX -->` blocks render as structured U.A. tactical cards, and the bottom of `#script` displays a multi-card **Telepathy & Tactical Minds** grid with character avatars, `<peek>` quotes, and `→` intents.
8. **Atmospheric Time-of-Day Optical Grading (`#frame[data-time]`) & Beat-Marked Scrubber (`#scrub .scrub-tick`):**
   - `updateTimeGrade()` applies time-of-day optical grading (`morning`, `day`, `dusk`/`evening`, `night`), and `#scrub` now renders color-coded `.scrub-tick` markers for every dialogue, `<fx>`, and `<moment>` beat along the timeline.
5. **Sleek Broadcast Header (`#bar-top`) & Director Transport Deck (`#bar-bot`):**
   - **Top Bar:** Added a live glowing indicator dot before `#day`, an accent left-bar on `#where`, and compact `36px` obsidian-glass control buttons so `#day` has more breathing room.
   - **Interactive Scrubber (`#scrub`):** Upgraded from a static 3px bar to an interactive pointer-scrubbable timeline with a glowing playhead dot — tap or drag anywhere on `#scrub` to jump to any page in the reply.
   - **Grouped Transport Pill Clusters:** `.group` controls (`take-prev/next`, `prev/auto/next`) now sit inside unified dark-glass pill tracks, with `regen` and `del` subtly recessed at the edges and `send` lit with a dimensional blue gradient bloom.
   - **Desktop/Tablet Keyboard Shortcuts:** When not typing in an input: `ArrowRight` / `Space` (next page), `ArrowLeft` (prev page), `R` (toggle Read/Play), `A` (toggle Auto), `H` (open HUD), `L` (open Story Log), `Escape` (close sheets or exit Read mode).
6. **Upgraded Eyecatch, Script Overlay & Dossier Sheets (`.sheet`, `extras.css`):**
   - **Eyecatch (`#eyecatch`):** Framed with top/bottom letterbox hairlines, radial blue-indigo atmosphere, and a diamond-ornamented rule (`◆`).
   - **Sheets (`.sheet`):** Top grab-handle pill, `22px` top radius, deep `blur(20px)` obsidian glass, card-styled HUD dossier (`#hud-list`), tagged thread pills, semantic gradient relationship meters (Trust = cyan-blue, Affection = rose-pink, Tension = amber-crimson), framed Codex portraits, and realistic dark-mode chat bubbles in Sean's Phone (`#sheet-phone`).

---

## Creative North Star: "Nocturne Cinema"

The player frames the story like a prestige modern visual novel (*Witch on the Holy Night*, *Tsukihime Remake*, *Persona 5*) fused with a Blu-ray broadcast overlay:
- **Top & Bottom Broadcast Chrome:** Deep obsidian bars frame the stage without competing with the artwork.
- **Full-Presence Cast & Optical Grading:** Up to three character sprites stand at full portrait scale over `cover`-fitted scene plates with subtle time-of-day optical grading and solid shadow-dimming on non-speakers.
- **Frosted-Obsidian Dialogue Stage:** The current line sits in a translucent blurred-glass stage anchored at the bottom of the frame, lit by the speaking character's signature accent color.
- **The Hand-Off:** Streaming replies roll into the Criterion-style `#script` overlay (`Literata` serif with color-coded speaker rules), prefetch Breeze voices in parallel, fire the mid-episode `#eyecatch` card once voices are ready, and transition seamlessly into the voiced stage.

---

## Architecture (engine + player)

The original DESIGN.md architecture content is preserved verbatim below.

# VN Player — a phone-first front end for the MHA story

Started 2026-10-25. Goal: a better *player* than SillyTavern's chat page for the visual-novel story, without
giving up SillyTavern's engine (prompt assembly, lorebooks, memory extensions, swipes, the Subscriptions plugin).

## Phase 1 architecture: ST stays the engine, the player owns the phone screen

```
phone (PWA)  <-- http 8010 -->  vn-player server (Node)  <-- Playwright -->  headless SillyTavern tab (the ENGINE)
                                   |                                               |
                                   +-- Breeze /tts + /sing (8004)                   +-- ST server 8000, extensions,
                                   +-- static player files                             Subscriptions listener 8901
```

- The engine is a real SillyTavern client running headless on the PC. It does everything ST does today:
  builds the prompt, runs Qvink / Memory Books / VectFox / VN-FX repair + injections, saves the chat, swipes.
- The player never loads ST's UI. It reads the chat through the server, sends messages, swipes, and renders the
  reply as pages with voices, sprites and backgrounds. All presentation code is new and phone-first.
- Reversible: the chat files are ST's. Open the same chat in ST any time (not at the same time as the player —
  two clients on one chat overwrite each other's saves).
- The engine tab tells VN-FX it is headless (`localStorage.vnfx_engine = '1'`): VN-FX keeps its engine duties
  (format repair, story clock, embedder pin) and skips voices, stage and effects there.

Phase 2 (only if wanted): replace the engine with our own prompt assembler reading ST's files. Not started.

## Milestones
1. Engine bridge: open ST headless, select the story group, expose chat + events (SSE), send, swipe, regenerate. (this session)
2. Player v1: pages (narration / `<say>` lines), tap-through, streaming reply, send box, swipes; Breeze voices
   with the VN-FX cast (ref clip + direction per character) and `/sing` for Sean's lyrics. (this session, basic)
3. Stage: backgrounds (`<scene bg>`), sprites + moods, moments, the HUD panel, peek. Port from VN-FX.
4. Auto mode, voice prefetch, offline-tolerant PWA, per-device settings.

## Files
- `server.js` — http server: static player, `/api/*`, SSE at `/api/events`.
- `engine.mjs` — Playwright wrapper around the headless ST tab.
- `public/` — the player (index.html, app.js, style.css, manifest).
- `tools/extract-cast.mjs` — pulls REAL_VOICES / VOICE_DIRECTION out of VN-FX into `cast.json` so the two stay in sync.
- `Start-VN-Player.bat` — run it in its own window (not from a Claude shell).

## Rules
- Never run the player and an ST tab on the same chat at once.
- The engine must not switch connection profiles on its own: profiles are global ST settings.
- Engine `READONLY=1` blocks chat/settings saves (used for tests while the phone is live in ST).

## Engine contract (keep intact when restyling)

The player's UI can be restyled freely, but these are load-bearing for the engine bridge and the probe. Keep them as they are, or update both ends.

- **Element ids** that `app.js` and `extras.mjs` bind: `#bar-top #day #where #topbtns #btn-recall #btn-phone #btn-read #btn-hud #btn-log #btn-menu`, `#frame #plate-a #plate-b #cast #fx #nowplaying #sub #sub-who #sub-line #choices #eyecatch #ec-title #ec-sub #script #script-text #script-choices #script-foot #btn-resume #status`, `#bar-bot #scrub-row #pageno #take #scrub #scrub-fill #transport #btn-regen #btn-take-prev #btn-take-next #btn-prev #btn-auto #btn-next #btn-stop #btn-del #attach-row #attach-thumb #attach-name #attach-clear #row-input #btn-quick #input #btn-send #confirm #confirm-text #confirm-yes #confirm-no #file-pick`, the sheets `#sheet-hud #hud-list #peek-text #recall-text #story-extra`, `#sheet-log #episodes #log-list`, `#sheet-menu #opt-voice #opt-auto #opt-camera .seg[data-size] #opt-continue #opt-edit-last #opt-phone #cast-list #profiles #opt-install #menu-note`, `#sheet-quick #quick-list #think-form #think-who #think-note`, `#sheet-edit #edit-title #edit-text #edit-save`, `#sheet-phone #phone-body`, and every `[data-close]`. `extras.mjs` adds `#sheet-muse #sheet-moves #sheet-rel` and the Director menu entries at runtime; it looks for the `<h3>Writer</h3>` heading in the menu sheet.
- **Classes with behaviour**: `.plate.on`, `#frame.dim/.shake/.zoom/.wobble`, `#frame[data-camera][data-cam]`, `.actor .enter .leave .dimmed .speaking` with `--x`, `img.under`, `#sub.swap`, `#sub-line.say/.narration/.action`, `#script-text p[data-page].say.cur`, `p.fxcue[data-fx]`, `.cursor`, `#fx .vig .flash .lines .sparks .text`, `.sheet`, `.chip`, `.danger`, `.seg button.on`, `#cast[data-n]`, `[data-choice] [data-profile] [data-mute] [data-trigger] [data-edit] [data-quick] [data-size] [data-i]`.
- **Globals**: `window.vnp` (S, setMode, renderScript, show, eyecatch, refresh, playFx, openSheet, closeSheets, post, slash, useChoice, status, esc, canon, spriteSrc, folderFor) and the `vnp:sheet` CustomEvent fired by `openSheet(id)`.
- **Routes** the page calls: `/api/state /api/events /api/send /api/swipe /api/regenerate /api/stop /api/slash /api/edit /api/attach /api/impersonate /api/mute /api/vnfx /api/assets /cast.json /st/*` and Breeze at `http://<host>:8004/tts` and `/sing`.
- **Files**: `index.html`, `style.css`, `app.js` (the player), `extras.mjs` + `extras.css` (the director tools), `outfits.mjs` (verbatim copy from VN-FX; regenerate with `node tools/extract-cast.mjs`, never edit), `sw.js` (lists the shell files to precache; add new static files there).
- **Probe**: `node tools/shot-player.mjs` captures every state into `.impeccable/review/`; it reads the ids above and `window.vnp`.

### Run-2 big-sprite stage (2026-10-26)

The cast is drawn from VN-FX's big-sprite sets (`pixel/big/<key>[_look]/<stem>.webp`, served at `/st/big/*`; the index comes with `/api/assets` as `big`), the same sheets the SillyTavern stage uses: Sean's Raijin costume, casual, vigilante, sleep, gown, shirtless and three battle-wear tiers, Momo's red classic set, the main five's outfits and damage sets, 50 more characters. `public/app.js` mirrors `bigstage.js`: the outfit tracker (`outfits.mjs` with VN-FX's own pins from `state.vnfx`) picks the look, the battle-wear store (`state.story.damage`, fading a level every four replies) swaps the painted damaged sets in over the hero look, moods map to expressions through the same table, Sean only smiles openly on a smile beat, a hot "!" line stands in the shout pose, and who is on stage follows the page (speaker, names on the page, a moment's partner, the last two beats, pronouns resolved to whoever of that kind was last up).

Load-bearing on top of the contract above: `.actor[data-key][data-look][data-react].hurt > .sprite > img, img.under, i.eye` (the sprite holder is square so the index's eye positions map 1:1; `.eye` carries `--w --c --k`), `.face > img` with inline `width/height/left/top` for the face crops (`.sc-ava`, `.mind-ava`, `.ci-eyes` get `.face`), `#fx .weather.rain|storm|snow|fog`, badge classes `.b-scene .b-fight .b-kinetic` beside the existing `.b-*`, and `window.vnp.keyOf / spriteFor / stageCast / avatarHtml / analyzeBeat`. The roster (keys, names, colours) lives in `app.js` as `ROSTER`, copied from VN-FX `pixel-stage.js`; the old `data/characters/Boom *` folders are no longer used for the stage.

**The rig** (`public/rig.mjs`, same day): VN-FX's big-stage WebGL shader, lifted whole. `createRig(frame, cast)` puts `<canvas id="rig">` just before `#cast` and draws each `.actor .sprite` box from the sheet and its `_d.webp` depth map: breathing, blinking, head sway with hair follow-through, depth tilt, 240 ms expression cross-fades, the eye glow in three layers (a lit iris, a translucent veil over the eye, smoke wisps drifting out of the outer corners; not on estimated eyes) and catchlights, depth-gradient rim light, and the speaker/dimmed grading (`bright`/`desat`), so `#frame.rig` hides the actors' `<img>` and `.eye` elements and drops the CSS dim filter. The DOM actors still own layout, enter/leave opacity (the rig reads it as alpha), badges and classes. `S.rig.update(list)` is called from `renderCast`; `S.rig.talking(on)` from the voice player (the speaker nods). Menu row `#opt-rig` toggles it; `localStorage.vnp_rig = '0'` keeps it off; without WebGL the images simply stay.

**Cut-ins and auras** (`public/overlay.mjs`, same day): VN-FX's 2D layer. `createOverlay(frame, cast, { colorOf, labelOf })` puts `<canvas id="ov">` right after `#cast` (z-index 3, under `#sub`) and draws, from the actors' boxes: Sean's and Juri's trickling gold sparks (branching arcs on a surge), Momo's creation sparkles, Mirko's lunar crescents, Midnight's aroma mist and petals, the awakening burst with rising pillars, the warm duo vignette on a tender beat, and the eye-stripe story cut-in (`romance | dualgaze | awakening | drama`, a zoomed sheet aligned on the eyes with the character callsign, rails, speedlines and the quote pill). The pixel-art portrait cards (`pixel/portrait/<key>/<type>.png`, 176 px, served at `/st/pixel/*`, types and `eyes.json` in `/api/assets.portraits`) are DOM: `.port.left|right.lvl2|lvl3 > .port-frame (.port-rays, img, .port-eye, .port-spark) + .port-name`; a near-white roster colour gets a steel frame (`--c`) while the plate keeps the colour (`--plate`). `stageBeats()` in `app.js` decides per page from the markup: portraits by VN-FX's `PORT_RULES` on mood levels (at most five a reply, not on consecutive pages unless level 3), story cut-ins on a romance moment, a gaze with two on stage, Sean's lightning or named special, or a level-3 rage; each fires once per page per take (`S.played`). `S.ov.update(list)` from `renderCast`; `S.ov.surge/awaken/duo/cutin/portrait` are the entry points. Sean's portrait eye positions were read by hand into `pixel/portrait/sean/eyes.json`.

**Away from the phone** (same day): the text pipeline moved to `public/parse.mjs` (shared by `app.js` and the server, so page splits and voice keys agree). `voices.mjs` renders every line of a new reply or take through Breeze on the PC the moment it lands (`afterEvent` in `server.js`, three lanes) and caches it in `voices/` (700 files, oldest out); the phone fetches `POST /api/voice {who, kind, text}` instead of calling Breeze, so a closed app loses nothing. SSE `voices` events (`started | progress {done, failed, total} | ready`) drive the "voices n / m" status; `GET /api/voices/status`, `POST /api/voices/prerender` (re-run for the last reply). `push.mjs` holds VAPID keys and subscriptions in `push.json`; `GET /api/push/key`, `POST /api/push/subscribe {subscription, prefs: {reply, voices}}`, `/api/push/unsubscribe`, `/api/push/test`; `sw.js` shows the notice only when no player window is visible and focuses or opens the app on tap. Push needs a secure origin: the server also listens on https 8443 when `certs/tailscale.crt` + `.key` exist (`tailscale cert … seanieboom.tail909428.ts.net`); the phone then uses `https://seanieboom.tail909428.ts.net:8443/`. Menu: `<h3>Away from the phone</h3>` with `#opt-notify`, `#opt-notify-voices`, `#opt-notify-test`, `#notify-note`; prefs in `localStorage.vnp_notify`.

**Guided moves and navigation** (same day): `POST /api/guided {kind: response|regen|continue, text, member}` runs Guided Generations' moves in the engine without its popups (`engine.guided`: the extension's own prompt, role and depth from its settings as an ephemeral `/inject`, then `/trigger` for the member, the regenerate button, or `/continue`). Quick sheet entry "Guide the writer" opens `#guide-form` (`#guide-text`, `#guide-who` filled from `S.members` with the only unmuted member preselected, buttons `[data-guided]`). Next at the end of a reply steps into the following reply; `#btn-latest` (created in `renderBar` on `#scrub-row`) shows whenever the player is behind the last message. Menu "Play over music" is `#opt-mix` (`localStorage.vnp_mix`).

**Play feedback round** (same day): sprites are placed by the face (`renderCast` sets `--sw`, `--top`, `--fy` per actor: the eye line sits at 40–42% of the frame whatever the deck height; the sheet is zoomed 1.14 / .94 / .8 of the frame width for 1 / 2 / 3 actors; `.actor` spans the frame and the `.sprite` square takes `--top`). Takes: `takeStep(dir)` moves between existing takes at once (a `swiped` event shows the take in play mode, no voice hand-off); the ›› button on the last take asks "Write a new take?" through `#confirm`; a stage flick never writes. `#voices-pct` (created on `#scrub-row`) shows the PC's `voices` progress for the latest reply and turns amber with "tap to retry" after 75 s of silence. `#btn-del` deletes only the last message (`/del 1`). `#btn-send.busy` is the spinner-and-stop state while the writer works (`setBusy`).

---

### Cast Nexus (`#sheet-rel` 3D Orbital Telemetry & Docked Bond Inspector — Shipped 2026-10-26)

Implemented in `public/extras.mjs` and `public/extras.css`. To make `#sheet-rel` look striking on a phone screen while remaining immediately intuitive (zero overlapping multi-line badges on the 3D canvas), the Relationship sheet separates **spatial topology (top 3D stage)** from **detailed character telemetry (bottom docked inspector card)**, while preserving the existing `#rel-list`, `#rel-links`, `#rel-update`, and `#rel-codex` DOM contract. Crucially, the Cast Nexus is **purely visual telemetry** — it visualizes how the cast feels about Sean and each other in the story and current scene so far without steering or altering the writer.

#### 1. Visual Architecture & Three-Tier Layout inside `#sheet-rel`
When `#sheet-rel` opens (`#rel-main`), it presents three stacked zones inside the bottom sheet:

1. **Top Lens & View Switcher Bar (`.nx-lenses`):**
   - A 5-segment pill bar (`[data-lens]`):
     - `✦ Orbit` (`data-lens="all"`, default when scored bonds exist: renders primary bond filaments to Sean + peer-to-peer `r.links` + current-scene actors)
     - `♥ Affection` (`data-lens="affection"`: isolates Rose romantic/warm filaments; dims characters with `affection < 25` or unscored)
     - `◆ Trust` (`data-lens="trust"`: isolates Cyan tactical/alliance filaments; dims characters with `trust < 30` or unscored)
     - `⚡ Tension` (`data-lens="tension"`: isolates jagged Amber rivalry/friction arcs; highlights high-tension nodes & peer friction links)
     - `☰ List` (`data-lens="list"`: toggles `#rel-nexus` hidden and reveals `#rel-list-wrap` containing `#rel-update`, `#rel-list`, and `#rel-links` so the probe and flat bar-meter list remain 100% accessible).
2. **Center 3D Orbital Viewport (`#nx-stage`, `clamp(248px, 36vh, 332px)`, shrinking to `240px` below `760px` viewport height):**
   - **Stage HUD Pills:** Top-left orbit key (`◎ INNER: CLOSE · OUTER: PEER / SCENE`), top-right `#nx-rescore` (`↻ UPDATE SCORES`, delegates to `#rel-update.click()`), and bottom color legend (`Affection`, `Trust`, `Tension`, `Peer / Scene`).
   - **Canvas (`#nx-canvas`):** Renders the tilted 3D ecliptic rings, depth-sorted curved energy splines, traveling pulse particles, and jagged electric tension arcs.
   - **Projected Medallion Nodes (`#nx-nodes .nx-node`):** Clean circular portrait medallions (`42px–54px`) using `window.vnp.avatarHtml(name, S.page, 'nx-ava')` (Run-2 big-sprite face crops with monogram fallback) wrapped in a **3-arc SVG perimeter ring gauge** (`.nx-ring-svg`, dashed for unscored scene/peer nodes) and a **single-line compact pill nameplate** (`.nx-pill`, e.g. `MOMO ♥ 53 · ◆ 64`, `MIRKO ♥ 55 · ◆ 40`, `JIRO PEER · ↔ MOMO`, `BAKUGO IN SCENE`) underneath.
3. **Bottom Docked Selected Bond Inspector (`#nx-inspect`):**
   - Displays the dossier preview for whichever character node is currently selected in the 3D stage (defaults to the primary on-stage scored NPC, then any on-stage NPC, then the highest-bond character):
     - **Collapsible Header (`.nx-ins-head[data-nx-fold]`):** `44×44` rounded-square `.nx-ins-ava` face crop, uppercase name (`.nx-ins-name`), orbital status tag (`.nx-ins-tag`: `♥ INNER ORBIT · CLOSE`, `◆ INNER ORBIT · TRUSTED`, `⚡ PLAYFUL / RIVAL TENSION`, `◆ STORY BOND`, or `◎ ON STAGE NOW`), subtitle (`r.chars[name].note` or live scene intent), and collapse chevron button (`.nx-ins-fold`).
     - **3 Semantic Telemetry Cards (`.nx-meters`) or Unscored Banner (`.nx-unscored-bar`):** For scored characters, renders a 3-column grid showing numeric score + mini gradient bar for **Trust** (`#38bdf8 → #7fb7ff`), **Affection** (`#f472b6 → #fb7185`), and **Tension** (`#f59e0b → #ef4444`). For unscored characters active in the current scene or peer links, shows a clean banner with a `↻ Score now` button (`[data-nx-score]`).
     - **Live Inner Monologue / Memory Note (`.nx-ins-quote`):** Reads current-turn `<hud> mind <Name>` and `<peek>` from `V().S.meta` (falling back to parsing the latest assistant reply when `S.cur` is a user turn) and displays `💭 “...”` + `→ Intent: ...`; otherwise shows `📖 r.chars[name].note` and the latest score delta (`Last shift: +2 Trust · +5 Affection` from `history`).
     - **Footer Row (`.nx-ins-foot`):** Interactive peer-link jump chips (`[data-nx-jump="<peerId>"]`, e.g. `↔ JIRO · ◆51 ♥32 ⚡11`) on the left that rotate the 3D constellation to that peer when tapped, and a `FULL CODEX ▸` pill button (`data-codex="<Name>"`) on the right that opens `showCodex(name)` (`#rel-codex`).

#### 2. 3D Orbital Coordinate Math & Pill-Box Anti-Collision (`buildNexusGraph` & `projectNodes`)
`buildNexusGraph(r)` merges three live sources by canonical character key (`V().keyOf(name)`):
1. Scored bonds with Sean from `r.chars` (`api('relations')`)
2. Inter-cast peer links from `r.links` (`Momo ↔ Jiro`, `Mirko ↔ Midnight`)
3. Current-turn stage actors (`V().stageCast()`) and `<hud> mind` / `<peek>` entries from `currentSceneRead()`

- **Gravitational Center (`cx, cy`):** **Sean** sits at the center (`54px` medallion with gold `#facc15` ring and `SEAN CENTER` pill; tapping opens `showCodex('Sean')`).
- **Radial Distance (`radiusNorm`):** Scored characters map $B_i = \max(\text{trust}_i, \text{affection}_i)$ to $\text{lerp}(0.84, 0.62, u)$ where $u = \text{clamp}((B_i - 30)/60, 0, 1)$; unscored peer/scene actors orbit on the outer ring ($0.92$).
- **Vertical Elevation (`elevNorm`):** $\text{clamp}((\text{affection}_i - \text{tension}_i)/100, -0.7, 0.7) \cdot 0.22$.
- **Camera Rotation & Showcase Target Angle:** Dragging `#nx-stage` orbits `NX.yaw` and tilts `NX.pitch` ($\in [0.22, 0.72]$). Tapping a node or `[data-nx-jump]` sets `NX.targetYaw = -Math.PI * 0.22 - n.angle`, smoothly rotating the selected character into the front-right foreground showcase quadrant (`-40°`) where its tether beam to Sean is long and unobstructed.
- **8-Iteration 2D Pill-Box Relaxation Pass:** Because every medallion has a bottom `.nx-pill` nameplate, `projectNodes(W, H)` runs an 8-iteration rectangular keep-out relaxation pass around Sean (`cBoxX = 96, cBoxY = 72`) and between every pair of satellite nodes (`nBoxX = 94, nBoxY = 66`), clamped within stage margins. Medallions and pills never collide with `SEAN CENTER` or each other at any angle.

#### 3b. Engine Constraints (All Enforced in `extras.mjs`)
- **List first until there are scores:** `showRelList()` checks `chars.length`; when empty, it calls `setLens('list')` so `#rel-update` and the empty-state prompt appear first. Once scores exist, opening `#sheet-rel` defaults to `✦ Orbit` (`all`). `relationsUpdate` is never called automatically on open or lens change — only when the user clicks `#rel-update` (or `#nx-rescore` / `[data-nx-score]`).
- **Idle when hidden:** `startNexus()` / `stopNexus()` run `requestAnimationFrame` only while `#sheet-rel` is open, `#rel-main` is visible, `#rel-nexus` is visible (not in `☰ List` or `#rel-codex`), and `!document.hidden`. Canvas resolution is capped at `devicePixelRatio <= 2` and `<= 2.1 MP`. Under `prefers-reduced-motion: reduce`, pulses and arc jitter freeze and only single frames render on state/camera changes.
- **Fit the phone:** `#nx-inspect` folds/unfolds via `[data-nx-fold]` (`.nx-ins-fold`), and `#nx-stage` scales with `clamp(248px, 36vh, 332px)` (`240px` on viewports `< 760px` tall).
- **Hooked to `vnp:sheet`:** `extras.mjs` listens to `document.addEventListener('vnp:sheet', ...)` so opening `#sheet-rel`, `#sheet-muse`, or `#sheet-moves` from `#dock` (or anywhere calling `V().openSheet()`) automatically loads its live data (`showRelList()`, `renderPinned()`, `loadSides()`).

#### 4. Preserving the Engine & Probe Contract (Cast Nexus)
- `#sheet-rel`, `#rel-title`, `#rel-main`, `#rel-update`, `#rel-note`, `#rel-list`, `#rel-links`, and `#rel-codex` remain intact in DOM.
- `#rel-nexus` sits inside `#rel-main` above `#rel-list-wrap` (`#rel-update`, `#rel-list`, `#rel-links`).
- All `[data-codex="<Name>"]` buttons (both `.nx-codex-btn` in the inspector and `.ex-rel` cards in List view) trigger `showCodex(name)` and stop the 3D loop while viewing a character's Codex sheet.

---

## check1 — the add-on dock and its screens (2026-10-26, polished same day)

The player's add-ons each have their own screen, reached from a **dock** of translucent launchers at the top of the frame (`public/dock.mjs`, `public/dock.css`, plus `public/extras.mjs` and `public/extras.css` for `#sheet-muse`, `#sheet-moves`, `#sheet-rel`). Every screen is built from live VN-FX data through the engine bridge (`/api/vnfx`) and every control writes back, so nothing on them is static text.

### Shipped GUI & Functional Polish across `#dock` and All 10 Add-On Sheets (2026-10-26)
- **Frosted-Obsidian Director Rail (`#dock` in `public/dock.css` & `public/dock.mjs`):**
  - Styled `#dock` as a unified 10-column glass bar (`grid-template-columns: repeat(10, minmax(0, 1fr))`, `backdrop-filter: blur(14px) saturate(1.4)`) with subtle top specular rim lighting.
  - Added ultra-crisp 7.5px uppercase micro-captions under every icon via CSS `::after` (`MUSE`, `WORLD`, `MOVES`, `BONDS`, `HURT`, `CHRON`, `THINK`, `CLOCK`, `PHONE`, `HUD`) so no icon is a mystery.
  - Added active `.dock-btn.on` state synced on `vnp:sheet` and sheet close buttons so the open tool glows cyan on the rail.
  - Upgraded `#dock-tab` into a sleek `⋯ TOOLS` capsule pill when `#dock.idle` is active.
- **Fixed Blank Dock Launches (`public/extras.mjs`):**
  - Previously, `showRelList()`, `loadSides()`, and `renderPinned()` were only bound to `#opt-rel`, `#opt-moves`, and `#opt-muse` inside `#sheet-menu`, causing `💞 Bonds`, `🎭 Scene Moves`, and `💡 Plot Muse` to open blank when tapped from `#dock`. Bound all three to `document.addEventListener('vnp:sheet')`.
- **Character Face-Crop Avatars & Signature Accents (`dkAva` in `public/dock.mjs`):**
  - Added `dkAva(name)` using `V().avatarHtml(name, S.page, 'dk-ava')` with a colored monogram fallback (`--dk-c` from `ROSTER`) across **Offscreen** (`.dk-off`), **Inner Thoughts** (`.dk-inner`), **Injuries** (`.dk-inj`), and **List-mode Bonds** (`.ex-rel-ava`).
- **Sheet-Specific UX & Layout Fixes (`public/dock.mjs`, `public/dock.css`, `public/extras.css`):**
  - **🕵 Offscreen (`#sheet-offscreen`):** Upgraded `#off-go` from an unlabeled emoji square into a primary `🕵 PROPOSE` button; fixed `h3 .dk-clear` flex ordering so `CLEAR ALL (N)` sits cleanly at the right edge of the section header; styled `🎯` why and `👁` visible-sign rows as distinct inset callout blocks (`.dk-meta-row`); styled `Approve` (emerald), `Reroll` (cyan), and `Veto` (rose) action pills.
  - **🩹 Injuries (`#sheet-injuries`):** Fixed `LIGHT | REAL | SERIOUS` text clipping in `#inj-sev` by changing `.dk-inj-grid` to `118px 1fr` and reducing `#inj-sev button` horizontal padding; styled the empty state as a green status banner (`✓ All clear — nobody is currently hurt`).
  - **📜 Chronicle (`#sheet-chronicle`):** Styled `.dk-ep` episode rows as interactive cards with `EP N` pills and hover arrows; styled `.dk-day > i` as timeline badges and colored each `.dk-ms` milestone card's left accent border with the character's signature color.
  - **💭 Inner thoughts (`#sheet-inner`):** Separated sharpened prose from the raw `"You wrote: ..."` block (`.dk-raw`) with a dashed divider and distinct typography; widened `.dk-who-grid` (`132px 1fr`) so character names never truncate in `#inner-who` or `#ms-who`.
  - **🕒 Story clock (`#sheet-clock`):** Styled `.dk-clock` rows as tactical instrument readouts with tabular `20px` day counters (`DAY 18`), circular `36×36px` `− / +` steppers, and a `📡 Writer's HUD says:` comparison bar.

### Wardrobe (on `#sheet-injuries`, 2026-10-26)
- Below the injury form: `#wardrobe` with one `.dk-card.dk-wear` per tracked character that has more than one sheet set (from the big index `key@look`, act/dmg variants excluded): face avatar, name, an `auto` / `pinned` tag, a sentence saying what the story says (the detector's cue) and a `select[data-outfit="<key>"]` whose first option is `auto` ("Auto · what the story says") followed by the looks with art. Changing it calls the bridge `outfitPin(key, look, replyIndex)`; the stage re-renders at once. A pin holds from that reply until the story next dresses the character (VN-FX `outfits.js` `{ look, at }` pins), so Auto resumes by itself; `auto` clears it. Keep `#wardrobe`, `.dk-wear`, `select[data-outfit]`.

### The dock (`#dock`)
- A frosted 10-column bar across the top of the stage, directly under the scene line of the top bar (Argon's "director rail", 2026-10-26: `.dock-btn[data-tool]` with the emoji in `<span>` and a 7.8px caption from `::after`, a count in `.dock-badge`, the open tool lit with `.on`), left/right 8px, 44px tall (measured on a 412px phone: top bar ends at 81px, the rail spans 87–131px). Eight seconds after the last touch, and never while a sheet is open, the buttons fade out and a `⋯ TOOLS` capsule stays at the left (`#dock.idle`, `#dock-tab`); any touch on the stage or the capsule wakes them. Hidden under Read mode and the script view. While the dock is awake the telepathy banner (`#mind-bar`) sits 44px lower; the dock fires `vnp:dock` on every wake/idle change so `app.js` re-places the banner (transition on `top`).
- Argon owns the look of these buttons from here (size, glass, spacing, the idle pill, a label on long-press if wanted); keep `#dock`, `#dock-tab`, `.dock-btn[data-tool]`, `.dock-badge`, the `idle` class and the `vnp:dock` event.
- The 💞 Bonds button opens `#sheet-rel`, which is where the Cast Nexus (the 3D bonds web specified above) goes: build it inside `#rel-main` per that spec and its constraints; the dock needs no change for it.
- Order and purpose: 💡 Plot Muse · 🕵 Offscreen (badge = unread proposals) · 🎭 Scene Moves · 💞 Bonds · 🩹 Injuries (badge = people hurt) · 📜 Chronicle · 💭 Inner thoughts (badge = notes waiting for the next reply) · 🕒 Story clock · 📱 Sean's phone · 🧠 HUD & memories (badge = memories recalled this turn).
- Badges refresh on every `vnp:bar` (each bar render) and the offscreen poll (45 s).

### 🕵 Offscreen (`#sheet-offscreen`)
*What it is:* VN-FX's planner proposes what off-screen people do between scenes (every few replies, or on request); approved moves ride in the writer's notes until the player marks them surfaced.
*Layout:* intro line; an "actor (optional)" input with a 🕵 propose button (`#off-actor`, `#off-go`, note `#off-note`); **Proposed · waiting for you** cards with a **Clear all** button in the heading (`[data-off-all=veto-all]`); **Approved · waiting to surface** cards with **Drop all** (`[data-off-all=drop-all]`). A card (`.dk-card.dk-off[data-id]`): actor in caps, a `soon`/`later` tag (`.dk-tag.hot` for soon), the move in the lead type (`.dk-move`), 🎯 why, 👁 visible sign, then actions `[data-off=approve|reroll|veto]` or `[data-off=surfaced|drop]`. Empty states say what to do.
*Bridge:* `offscreen`, `offscreenSeen`, `offscreenPropose(actor)`, `offscreenAct(id, act)` where act is `approve | veto | surfaced | drop | veto-all | drop-all`.

### 📜 Chronicle (`#sheet-chronicle`)
*What it is:* the episode cards and the milestone journal ("first time …" moments the writer is reminded of).
*Layout:* **Episodes** as tappable rows (`.dk-ep[data-i]`: `Ep n` in caps + title; tapping jumps the stage there); **Milestones** grouped by story day, newest day first (`.dk-day > i` day label; `.dk-ms[data-id]` = who · text · `flashback` / `yours` tags · ✕ `[data-ms-del]`); **Add a milestone** (`#ms-form`: who select + text).
*Bridge:* `milestones`, `milestoneAdd(who, text)`, `milestoneRemove(id)`. Days come from VN-FX's clock, not from the writer's text.

### 💭 Inner thoughts (`#sheet-inner`)
*What it is:* private directions for one character's next thoughts; the side model sharpens the wording; the writer sees it once.
*Layout:* a tools row (`.dk-tools`: **Clear used** / **Clear all**, `[data-inner-clear=used|all]`), then cards newest first (`.dk-card.dk-inner[data-id]`, `.live` while unused): who, a `next reply` (hot) or `used in #n` tag, the sharpened text, "you wrote: …" underneath when it differs, ✕ `[data-inner-del]`; then **Queue the thought** (`#inner-form`: who select without Sean + text; runs `/think who: text`).
*Bridge:* `innerRemove(id)`, `innerClear(usedOnly)`; the queue itself arrives with `state.story.inner`.

### 🕒 Story clock (`#sheet-clock`)
*What it is:* VN-FX's day counter, told to the writer before every reply.
*Layout:* two rows (`.dk-clock`): "This scene is **Day n**" with − / + (`[data-clock=today]`), "The next scene starts **Day n**" with − / + (`[data-clock=next]`, a time skip); a line when a skip is pending; the writer's own HUD line for comparison; a flashback note when the last reply is one. The top bar's day (`#day`) is corrected from this clock and taps open a quick prompt (extras.mjs `dayBar`).
*Bridge:* `clock`, `clockSetToday(day)`, `clockSetNext(day)`.

### 🩹 Injuries (`#sheet-injuries`)
*What it is:* the continuity sentry's record. Manual only (VN-FX `sentryManual` is on): the prose never adds injuries; the writer is told the list before every reply.
*Layout:* current injuries as cards (`.dk-card.dk-inj[data-key][data-part]`: who, `left arm · serious` tag (hot at level 3), the sentry's description, your note; actions **Heal a bit** / **Healed** `[data-heal=n]`), a **Heal everyone** tool above them (`[data-heal-all]`), "Nobody is hurt." when empty; **Record an injury** (`#injury-form`: who select, severity segment `#inj-sev` light/real/serious, one plain-words field `#inj-note`; the body part and side are read from the words: wrist→arm, ankle→leg, "left"…).
*Bridge:* `injuries(mesId)`, `injuryParts`, `injuryKey`, `injuryName`, `injuryRecord(entries, mesId)`.

### Existing screens the dock also opens
💡 `#sheet-muse` (Plot Muse: horizon/count/focus, idea cards with Use/Pin, the pinned list), 🎭 `#sheet-moves` (Scene Moves), 💞 `#sheet-rel` (Bonds: the list today; the Cast Nexus above is the planned 3D view, not built yet), 📱 `#sheet-phone` (now with **Clear the phone**, `#phone-clear`, which empties the latest update's texts and feed through `phoneClear(mesId)`), 🧠 `#sheet-hud` (now only the writer's HUD fields, the peek and the memories recalled this turn).

### Rules for restyling
- Keep the sheet ids, the `data-*` attributes and the form ids above; the handlers in `dock.mjs` bind to them. New looks go in `dock.css` (and `extras.css` for the older sheets).
- The dock must stay reachable with one thumb on a phone and must not cover the speaking character's face: left edge only, never over `#sub`.
- A screen opens with its data already loaded or a one-line "Loading…"; every action re-renders from the bridge, never from local guesses.
- Badges are counts of things that need the player (unread proposals, live thoughts, people hurt, memories recalled); do not badge decoration.

## Start card and the ▷ button (2026-10-26)
- A landed reply no longer speaks on its own. After the eyecatch (and the act card, if any) the same `#eyecatch` stays up as a **start card**: `#ec-start-wrap` holds `#ec-voices` (live: `voices 12 / 31 loading…` → `✓ all 31 voices ready`, class `ready`; `failed` when the PC could not voice some lines) and `#ec-start` (▶ START SCENE). Tapping the button or anywhere on the card plays the first line; every later beat waits for a tap on the stage, as before. `app.js` `startCard()` / `renderVoicesLine()`; the chip `#voices-pct` on the scrub row shows a green `✓ voices ready` (class `ready`) for 30 s of play instead of vanishing.
- `#btn-auto` (▷ between ‹ ›): a **tap** plays the current line again, or stops it while it speaks, or stops autoplay when it is on; a **long press (550 ms)** toggles autoplay (`aria-pressed`, pause icon, a 2 s status line, a short vibration). Keep `#btn-auto`, `#ec-start`, `#ec-voices`, `#ec-start-wrap` and the `ready` / `failed` classes when restyling.

---

## PixelLab Living World & Emotional Cinema Engine (Shipped 2026-10-26)

Implemented across `public/overlay.mjs`, `public/app.js`, `public/style.css`, `server.js`, `public/pixel/vfx/*.png`, and `public/pixel/portrait/{sean,momo}/*`. Designed to make the VN stage feel like a living, breathing environment without fight-scene choreography, focusing instead on full-screen emotional cinema, scene-reactive atmospheric particles, interactive dialogue-deck physics, and remade animated pixel portraits.

### 1. Remade Sean (`sean`) & Momo (`momo`) Pixel Portraits + Animated 4-Frame Strips (`176×176` / `704×176`)
- **Fixed Framing, Outfit Accuracy & Outline Clarity:**
  - **Sean (`public/pixel/portrait/sean/*.png`):** Replaced the old floating-head crop (which had white matte halo artifacts around the hair and squashed eyes on `smile.png`) with a balanced bust-up portrait showing Sean's tousled dark brown hair, glowing Raijin amber-gold irises, and his signature black-and-gold high-collar coat & gold scarf, bordered by a clean `#1b1630` pixel outline across all 8 emotions (`smile`, `proud`, `anger`, `blush`, `love`, `shock`, `cry`, `cryjoy`).
  - **Momo (`public/pixel/portrait/momo/*.png`):** Replaced the old alternate-outfit crop (which had giant purple hair tassels and cross-eyed nearest-neighbor artifacts) with her iconic crimson-and-gold Creati hero suit (`momo_classic`) and signature high spiky black ponytail across all 8 emotions.
- **Animated 4-Frame Portrait Strips (`<type>_strip.png` & `.port-strip`):**
  - Every emotion for Sean and Momo includes a `704×176` 4-frame animated pixel strip (`<type>_strip.png`) featuring subtle 16-bit breathing/hair-sway, catchlight gleams, pixel blush/tear accents, and PixelLab-generated elemental/emotion corner sprites.
  - `.port` cards now feature a CRT/arcade scanline overlay (`.port-scanline`), emotion-tagged nameplates (`MOMO // LOVE`, `SEAN // PROUD`), and rising PixelLab VFX sprites in `.port-spark img` instead of plain text glyphs.
  - Updated `eyes.json` and `sheet.json`/`sheet.png` in both `public/pixel/portrait/{sean,momo}` and `VNFX/pixel/portrait/{sean,momo}`.

### 2. 16 Custom PixelLab VFX Sprites (`public/pixel/vfx/*.png`)
Generated via the PixelLab `generate-image-pixflux` API (`64×64` transparent pixel-art sprites rendered with `imageSmoothingEnabled = false` on `<canvas id="ov">`):
- **Romance & Tenderness:** `sakura_petal.png`, `pixel_heart.png`, `aroma_petal.png`
- **Tension, Quirks & Triumph:** `lightning_arc.png`, `star_glint.png`, `creation_crystal.png`, `lunar_crescent.png`
- **Fluster, Comedy & Rage:** `steam_puff.png`, `sweat_drop.png`, `anger_vein.png`
- **Dread, Grief & Sorrow:** `miasma_wisp.png`, `tear_mote.png`
- **Living Biomes & Interactive Weather:** `firefly_orb.png`, `maple_leaf.png`, `snowflake.png`, `rain_splash.png`

### 3. Five Full-Screen Emotional Cinema Modes (`S.ov.moodScene(mode, opts)` & `#frame[data-mood-scene]`)
Triggered automatically by `<mood>`, `<moment>`, and `<fx>` beats in `stageBeats()` and `playFx()`:
1. **`romance` (Heartbeat & Sakura Bloom):** Rhythmic `72 BPM` rose-gold peripheral heartbeat vignette + floating `pixel_heart`, `sakura_petal`, and `star_glint` sprites + `#sub` top-rim sparkles and rose-gold glass border glow.
2. **`tension` (Raijin Overcharge & Pressure):** Simmering amber-crimson vignette + crackling `lightning_arc.png` sprites snapping directly along the top glass border of the `#sub` dialogue deck + rising `anger_vein` / `lightning_arc` sparks.
3. **`fluster` (Comedy Steam & Gloom Drop-Bars):** Billowing `steam_puff.png` clouds rising from the flustered actor's shoulders, sliding `sweat_drop.png` beads, and descending vertical indigo anime deadpan/gloom drop-bars across the top of the frame.
4. **`dread` (Abyssal Miasma & Sorrow):** Rising `miasma_wisp.png` dark violet tendrils along the frame corners, deep indigo-black vignette, and gently falling `tear_mote.png` droplets.
5. **`epiphany` (Creation Prism & Dawn Rays):** Diagonal golden-cyan volumetric light beams from the top of the frame + blooming `star_glint.png` and `creation_crystal.png` prism sparkles.

### 4. Living Scene-Biome Atmosphere & Interactive `#sub` Weather Physics (`S.ov.setScene(...)`)
- **Auto-Detected Scene Biomes (`inferBiome`):** Reads `#where`, `#frame[data-time]`, and `#fx .weather` on every page/scene cut (`syncOverlayScene()`) to render volumetric window light shafts and multi-plane depth particles (`sakura_petal` outdoors, `maple_leaf` at dusk, pulsing `firefly_orb` and `star_glint` at night, cold dust motes in cells/corridors) that swirl faster when a character speaks.
- **Dialogue-Deck Weather Collisions (`drawWeatherOnStage`):** Tracks `#sub.getBoundingClientRect()` in real time so `rain` and `storm` spawn animated `rain_splash.png` water crowns right along the top glass edge of `#sub` (plus periodic storm lightning flashes), and `snow` drifts `snowflake.png` crystals that settle along `#sub`.
- **Overhead Arcade Emote Popups (`S.ov.emote(key, kind)`):** Bouncy pixel-art speech-bubble popups beside the active actor's head on Lv.2+ mood beats.
