---
name: VN Player
description: The story, played as the episode it is — a letterboxed frame, the line as a subtitle, an eyecatch between replies.
colors:
  bar-black: "#000000"
  frame-ink: "#06070a"
  well: "#0c0f14"
  seam: "#2a3140"
  line: "#3a4352"
  mute: "#8a94a3"
  subtitle-grey: "#c9d1d9"
  subtitle-white: "#ffffff"
  disc-blue: "#7fb7ff"
  disc-ink: "#061018"
typography:
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "0.18em"
  headline:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "21px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.03em"
  title:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.16em"
  subtitle:
    fontFamily: "Source Sans 3, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "normal"
  body:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.62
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
    backgroundColor: "transparent"
    textColor: "{colors.subtitle-grey}"
    rounded: "{rounded.round}"
    size: "44px"
  button-round-on:
    backgroundColor: "transparent"
    textColor: "{colors.disc-blue}"
    rounded: "{rounded.round}"
    size: "44px"
  button-round-active:
    backgroundColor: "#14181f"
    textColor: "{colors.subtitle-grey}"
    rounded: "{rounded.round}"
    size: "44px"
  button-send:
    backgroundColor: "{colors.disc-blue}"
    textColor: "{colors.disc-ink}"
    rounded: "{rounded.round}"
    size: "44px"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.mute}"
    rounded: "{rounded.round}"
    size: "42px"
  button-resume:
    backgroundColor: "rgba(6, 7, 10, 0.9)"
    textColor: "{colors.disc-blue}"
    rounded: "21px"
    padding: "0 18px 0 12px"
    height: "42px"
    typography: "{typography.label}"
  button-wide:
    backgroundColor: "transparent"
    textColor: "{colors.subtitle-grey}"
    rounded: "{rounded.pill}"
    height: "44px"
    width: "100%"
  chip-recall:
    backgroundColor: "transparent"
    textColor: "{colors.disc-blue}"
    rounded: "{rounded.chip}"
    padding: "0 10px"
    height: "28px"
    typography: "{typography.label}"
  input-line:
    backgroundColor: "{colors.well}"
    textColor: "{colors.subtitle-white}"
    rounded: "{rounded.pill}"
    padding: "11px 16px"
    height: "44px"
    typography: "{typography.control}"
  input-line-focus:
    backgroundColor: "{colors.well}"
    textColor: "{colors.subtitle-white}"
    rounded: "{rounded.pill}"
  sheet:
    backgroundColor: "rgba(0, 0, 0, 0.96)"
    textColor: "{colors.subtitle-grey}"
    rounded: "{rounded.none}"
    padding: "12px 20px 20px"
  eyecatch:
    backgroundColor: "{colors.bar-black}"
    textColor: "{colors.subtitle-white}"
    rounded: "{rounded.none}"
    padding: "24px"
    typography: "{typography.display}"
  bar:
    backgroundColor: "{colors.bar-black}"
    textColor: "{colors.subtitle-white}"
    rounded: "{rounded.none}"
    padding: "10px 16px 12px"
  confirm-strip:
    backgroundColor: "{colors.well}"
    textColor: "{colors.subtitle-grey}"
    rounded: "{rounded.pill}"
    padding: "6px 6px 6px 16px"
    height: "44px"
---

# Design System: VN Player

## Overview

**Creative North Star: "The Blu-ray Eyecatch"**

The player is a disc menu for one story. The phone screen is a letterboxed frame: pure black bars above and below, a full-bleed scene plate between them, and the narrator's line laid over the plate as a subtitle. The bars carry only what a broadcast would carry (day and time in tracked condensed caps, the place in white beneath) plus a row of thin round controls. Between replies the frame cuts to black and an eyecatch card names the scene over a hairline blue rule, then the episode resumes. The system refuses the visual-novel textbox-with-nametag and the chat bubble alike: no box ever sits under the line; a soft gradient scrim and a text shadow keep it legible over sprites.

Density is low and bottom-weighted for one hand in the dark. Every control is an outline circle on black; one cool disc-blue is the only hue the interface owns, used for the speaker tag, the current line, the scrubber fill, pressed states and the single filled control (send). The story's own backgrounds and sprites supply all the colour and all the imagery; the interface adds nothing decorative. Motion is crossfade-only on one exponential ease-out: plates 800 ms, subtitle 120 ms, sprite mood 250 ms, eyecatch 300 ms in and out. Nothing slides.

The system was chosen as "Blu-ray Eyecatch" over the roll's Light-Novel Night Edition (seed 560cab7a6ce2f9f3) and built code-led; the tokens below are what shipped in `public/style.css`.

**Key Characteristics:**
- True-black bars framing a near-black (#06070a) frame; the interface is black-on-black with one blue.
- Three self-hosted faces with fixed jobs: Barlow Condensed for tracked caps labels and titles, Source Sans 3 for the subtitle and controls, Literata for the reading column.
- Thin 1.5px outline circles for every control; only send is filled.
- Subtitles are never boxed; legibility comes from a 34% gradient scrim and layered text shadows.
- Crossfades only, exponential ease-out (`cubic-bezier(.16, 1, .3, 1)`), reduced-motion collapses everything to 0.01 ms.
- Sheets rise over the bars; the frame stays visible behind them at 96% black with a 10px blur.

## Colors

A black-on-black neutral ramp with white subtitles and one cool disc-blue; the scene plate supplies every other colour.

### Primary
- **Disc Blue** (`disc-blue`): the single accent. Speaker tag, the day · time label, the current page's left rule and the streaming cursor, the scrubber fill, pressed/`aria-pressed` outline and glyph, the eyecatch rule and subtitle, the input caret and focus ring, the selected reading size, the user's own lines in the log, and the one filled control (send). Text on it uses **Disc Ink** (`disc-ink`), a near-black blue, never white.

### Neutral
- **Bar Black** (`bar-black`): the letterbox bars, the page background, the eyecatch card, the PWA theme and splash colour. Sheets are this at 96% opacity.
- **Frame Ink** (`frame-ink`): the frame behind the scene plate, the icon rasters' ground, and (at 90%) the script overlay and the resume button. The scrim under the subtitle fades to this at 62%.
- **Well** (`well`): the input field and the confirm strip, the only surfaces that sit a shade above the bars.
- **Seam** (`seam`): hairline dividers (sheet top border, log rows), the scrubber track, the page rule in the script, the scrollbar thumb, and the recall chip's outline.
- **Line** (`line`): the 1.5px outline of every round control, the segmented control and the input border at rest.
- **Mute** (`mute`): counters, HUD keys, log speaker labels, placeholder text, the danger controls at rest, script `meta` lines.
- **Subtitle Grey** (`subtitle-grey`): secondary text: the resting colour of control glyphs, narration in the reading column, sheet body text, italic emphasis inside a subtitle.
- **Subtitle White** (`subtitle-white`): the subtitle line, the place name, sheet titles, `say` lines and the current page in the script, the eyecatch title.

### Named Rules
**The One Blue Rule.** Disc Blue is the only hue the interface owns. It marks what is live (the speaker, the current line, position, the pressed control) and the single primary action; everything else is a grey on black. A second accent is a violation.

**The Black Bars Rule.** Bars are #000000, never a dark grey, so the scene plate reads as the lit thing. Dark greys exist only inside the frame (frame ink, well, press tint).

**The Plate Owns Colour Rule.** Backgrounds and sprites are the only colour on screen; the interface never tints, gradients or vignettes except the subtitle scrim, which is transparent-to-frame-ink and never a box.

## Typography

**Display / Label Font:** Barlow Condensed (500, 600, 700; fallback Arial Narrow, sans-serif)
**Subtitle / Control Font:** Source Sans 3 (400, 400 italic, 600; fallback system-ui, sans-serif)
**Reading Font:** Literata (400, 400 italic, 600; fallback Georgia, serif)

All three are self-hosted WOFF2 in `public/fonts/` with `font-display: swap`; no system display face is used anywhere.

**Character:** Broadcast caps over a clean subtitle. Barlow Condensed in tracked uppercase does all labelling (bars, speaker tags, counters, sheet headings, eyecatch) so the chrome reads like a disc overlay; Source Sans 3 carries the voiced line at subtitle size and every control; Literata appears only when the whole reply is read as prose.

### Hierarchy
- **Display** (Barlow Condensed 700, 30px, 1.1, tracked 0.18em, uppercase, `text-wrap: balance`): the eyecatch scene title only.
- **Headline** (Barlow Condensed 600, 21px, 1.2, tracked 0.03em, no case change): the place name in the top bar; single line, ellipsised.
- **Title** (Barlow Condensed 600, 16px, tracked 0.16em, uppercase): sheet titles (HUD, Story log, Player).
- **Subtitle** (Source Sans 3 400, 21px, 1.35): the voiced line in the frame, centred, clamped to 3 lines; narration drops to 19px. Italic emphasis renders in Subtitle Grey.
- **Body** (Literata 400, 17px, 1.62; 15px / 19.5px by the reading-size control via `--read-size`): the reading column in the script overlay. Log rows use Literata at 15px / 1.5.
- **Control** (Source Sans 3 400, 16px / 1.4): the input, sheet rows, confirm text (15px).
- **Label** (Barlow Condensed 600, 12-14px, tracked 0.14-0.22em, uppercase): day · time (14px, 0.16em, blue), speaker tag (13px, 0.2em, blue), counters (12px, 0.14em, mute), sheet section headings (13px, 0.18em, blue), HUD keys (13px, 0.14em, mute), script speaker names (12px, 0.18em, blue), resume and recall chip (13-14px).

### Named Rules
**The Condensed Caps Rule.** Anything that labels rather than speaks is Barlow Condensed, uppercase, tracked at least 0.14em. Labels never use Source Sans 3 or Literata, and prose never uses Barlow Condensed.

**The Subtitle Is Not Boxed Rule.** The line sits directly on the plate at 21px with `0 1px 2px #000, 0 0 14px rgba(0,0,0,.95)` behind it and the scrim below; it never gets a panel, a bubble or a nametag plate.

## Layout

One screen, a three-row grid (`auto 1fr auto`) at `100dvh`: top bar, frame, bottom bar. Nothing scrolls at the page level; overflow is hidden and overscroll disabled. On screens 900px and wider the body is centred at `max-width: 900px` on black bars either side; there is no desktop layout, the phone column is simply centred.

- **Top bar:** `calc(safe-area-top + 10px) 16px 12px`. Row A is day · time on the left and a 6px-gapped row of 40px round icon controls on the right (recall chip when present, read, HUD, log, menu); the place sits beneath at 21px with a 6px gap.
- **Frame:** fills the remaining height; plates are `cover`-fitted; up to three sprites bottom-anchored and centred, 82% tall at `max-width: 48%` (62% when solo; 66% tall and 36% wide at three). The subtitle block is inset 6% left/right and starts 6% from the bottom; `renderCast()` raises it above the sprites' heads.
- **Bottom bar:** `10px 16px calc(safe-area-bottom + 12px)`. Scrub row (page counter left, take counter right, 12px caps) over a 3px scrubber with 12px below, then the transport row (42px circles, 4px gaps within groups, danger controls isolated at the ends by `space-between`) with 12px below, then the input row (10px gap).
- **Sheets:** fixed to the bottom, `max-height: 78dvh`, padding `12px 20px calc(safe-area-bottom + 20px)`, internal rows at `8px 0`, section headings with 22px above and 8px below. HUD list is a two-column grid (`max-content 1fr`, gaps 8px / 14px).
- **Spacing rhythm:** 4 / 6 / 10 / 12 / 16 / 20 px; the sheet and frame use 24px only for the eyecatch inset. Under 380px wide the transport circles drop to 38px with 20px glyphs.

**The Frame Stays Rule.** Overlays (script, eyecatch, sheets, confirm) are positioned over the frame or the bars; nothing replaces the frame or pushes the grid. A sheet darkens and blurs what is behind it; the scene is still there.

## Elevation & Depth

Flat, with depth carried by opacity and blur rather than shadow. The bars are the darkest layer; the frame ink is one step up; the well surfaces (input, confirm) one more. Overlays are the same blacks at partial opacity with a backdrop blur: the script at 90% frame ink and 6px blur, sheets at 96% black and 10px blur. Sprites carry a single soft drop shadow so they sit on the plate; subtitle and speaker text carry layered black text shadows. There are no box shadows on controls, cards or sheets, and no light-source lighting.

### Shadow Vocabulary
- **Sprite ground** (`filter: drop-shadow(0 12px 18px rgba(0,0,0,.55))`): every cast sprite; dimmed sprites keep it under `saturate(.6) brightness(.7)` at 50% opacity.
- **Subtitle halo** (`text-shadow: 0 1px 2px #000, 0 0 14px rgba(0,0,0,.95), 0 0 2px #000`): the subtitle line.
- **Speaker halo** (`text-shadow: 0 1px 2px #000, 0 0 10px rgba(0,0,0,.9)`): the speaker tag.
- **Subtitle scrim** (`linear-gradient(180deg, rgba(6,7,10,0), rgba(6,7,10,.62))`, bottom 34% of the frame): behind the subtitle; disappears when the frame dims.

### Named Rules
**The Dim-Not-Cover Rule.** When the reply is streaming or being read, the frame does not go away: the plate drops to 18% opacity, the cast fades out and the script overlay sits on it at 90%. State changes are expressed by dimming and crossfading, never by a modal curtain.

**The No Box-Shadow Rule.** Controls, sheets, the input and the eyecatch cast no box shadow. Depth is black-on-black opacity and blur; the only shadows are the sprites' ground shadow and the text halos that keep the subtitle legible.

## Shapes

Two silhouettes: the sharp letterbox and the soft pill. Bars, frame, plates, eyecatch, sheets and the script overlay are hard-edged rectangles with no radius; the only lines are 1px hairlines (sheet top, log rows, the 56px blue rule in the eyecatch, the 1px page rule in the script). Everything the hand touches is round: icon controls are 44px circles (40px in the top bar, 42px in the transport, 38px under 380px) with a 1.5px outline; text controls, the input, the segmented control, the confirm strip and profile rows are 22px-radius pills; the recall chip is a 28px-tall, 14px-radius pill; the scrubber is a 3px track with a 2px radius. Icons are inline SVG strokes at 1.75px with round caps, 22px in a 44px circle, 18px filled in the resume pill.

## Components

Thin, quiet, and only lit when live. Every control is an outline that turns blue when pressed or active, and only one control on screen is ever filled.

### Buttons
- **Shape:** circle (50%, 44px; 40px in the top bar, 42px in the transport), 1.5px Line outline, transparent fill, Subtitle Grey glyph.
- **On / pressed (`aria-pressed="true"`, `.on`):** outline and glyph turn Disc Blue. Press tint `#14181f` on `:active`. Transitions 180 ms on the shared ease. Disabled at 35% opacity.
- **Send (the only filled control):** Disc Blue fill and outline, Disc Ink glyph, 44px circle at the input's right.
- **Danger (regenerate, delete):** outline `#262c36`, glyph Mute at rest; on press or focus the outline becomes Subtitle Grey and the glyph white. Isolated at the ends of the transport row with empty space around them.
- **Resume ("Play from the top"):** 42px pill, Disc Blue outline and caps label (14px, 0.14em), 90% frame-ink fill, filled play glyph, pinned in a sticky footer whose gradient fades the script into frame ink.
- **Wide / profile rows:** full-width 44px pills with the standard outline; the selected profile shows an 8px blue dot before its name.
- **Segmented (reading size):** three 44px cells inside one 22px-radius outline; the selected cell is Disc Blue filled with Disc Ink text.
- **Focus:** `2px solid` Disc Blue outline with a 2px offset on every focusable element.

### Chips
- **Recall chip:** 28px pill, Seam outline, Disc Blue caps text (13px, 0.1em); appears in the top bar only when memories were recalled this turn.

### Cards / Containers
- **Bars:** Bar Black, no radius, no border; padding `10px 16px 12px` plus safe-area insets.
- **Eyecatch:** Bar Black card filling the frame, centred, 24px inset: Display title, a 56px by 1px Disc Blue rule with 16px margins, a 13px blue caps subtitle (`Take n` or `Part n`). Fades in 300 ms, holds 1100 ms, fades out 300 ms.
- **Sheets:** bottom-fixed, 96% black with 10px blur, 1px Seam top border, no radius; head row with a Title and a round close control.
- **Script overlay:** 90% frame ink with 6px blur over the dimmed frame; Literata paragraphs with `.9em` spacing; paged paragraphs carry a 1px Seam left rule (Disc Blue on the current page) and 14px left padding; `say` lines are white under a 12px blue caps speaker name; the streaming cursor is an 8px blue block blinking at 1 s.
- **Confirm strip:** Well fill, 1px Line border, 22px pill, replaces the input row in place; Yes has a Subtitle Grey outline and white text, buttons are 32px pills.

### Inputs / Fields
- **Your line:** auto-growing textarea, 44-120px tall, Well fill, 1px Line border, 22px radius, `11px 16px` padding, Source Sans 3 16px, white text, Disc Blue caret, Mute placeholder.
- **Focus:** border turns Disc Blue; no outline, no glow.
- **Disabled:** send drops to 35% opacity while generating.

### Navigation
- **Top bar:** day · time (blue tracked caps) and place (white condensed) on the left; four 40px round icon controls on the right (read, HUD, log, menu) plus the recall chip when present. Read toggles `aria-pressed` and turns blue.
- **Transport:** six 42px circles in two groups (previous / next take; previous line, auto, next line) with regenerate and delete isolated at the ends; stop replaces the group's slot while generating. Auto swaps its glyph between play and pause and turns blue when on.
- **Scrub row and scrubber:** the page counter (`1 / 34`) left and the take counter (`Take 3 / 3`, `aria-live`) right, in 12px Mute caps, above a 3px Seam track with a Disc Blue fill that eases over 250 ms.

### The Frame (signature)
Two crossfading plates (800 ms) under a bottom-anchored cast of up to three sprites: the speaker at full opacity, the others dimmed and desaturated (250 ms). The subtitle block (speaker tag 13px blue caps with 6px below, line 21px white centred, max three lines) sits in the lower part of the frame above the sprites' heads, over the gradient scrim; it swaps at 120 ms. A status word (`writing`, `voices 2 / 12`) appears top-right in 12px blue caps. Tapping anywhere on the frame advances.

### The Hand-off (signature behaviour)
Send → the frame dims to 18%, the cast fades, the script rolls in and streams with a blue cursor → when the first two voices are ready an eyecatch names the scene (1.1 s) → the frame lights and the line is subtitled from page one. If the reader touched the script within 2.5 s the player stays in Read and offers the resume pill instead.

## Do's and Don'ts

### Do:
- **Do** keep the bars #000000 and the frame #06070a; the only brighter neutrals are Well (#0c0f14) for fields and the press tint (#14181f).
- **Do** label in Barlow Condensed uppercase tracked 0.14-0.22em at 12-16px, blue when it names what is live (speaker, day · time, section headings) and Mute when it counts or keys (page, take, HUD keys).
- **Do** draw every control as a 1.5px Line outline circle or 22px pill that turns Disc Blue when on; fill only the send control.
- **Do** carry the voiced line as a 21px Source Sans 3 subtitle over the plate with the halo shadows and the bottom scrim.
- **Do** crossfade on `cubic-bezier(.16, 1, .3, 1)` at the recorded durations (plates 800 ms, subtitle 120 ms, mood 250 ms, eyecatch and sheets 300 / 250 ms, controls 180 ms) and collapse all of it under `prefers-reduced-motion`.
- **Do** keep tap targets at 44px (40px minimum in the top bar) and 4.5:1 text contrast; the reading column stays at or above 15px only by the user's own size choice.
- **Do** author any new raster in the letterboxed-frame motif (black bars, light-grey frame outline, a Disc Blue hairline rule on #06070a) and embed its written description in the PNG's `tEXt` chunk, as the two icons do.

### Don't:
- **Don't** put the line in a textbox, a nametag plate or a chat bubble; the subtitle sits on the plate.
- **Don't** introduce a second hue, a gradient tint, a vignette or any decorative imagery; the plate and sprites are the only colour.
- **Don't** add box shadows, borders thicker than 1.5px, or radii other than 0, 2px, 14px, 22px and 50%.
- **Don't** slide, bounce or scale anything; nothing in this world moves except by opacity (and the scrubber's width).
- **Don't** replace the frame with a full-screen modal; sheets rise over the bars at 96% black and the scene stays behind them.
- **Don't** use a system or fallback display face for labels; the three self-hosted families cover every role.
- **Don't** render icons as glyphs, emoji or raster; icons are inline 24-viewbox SVG strokes at 1.75px.

### Recorded deviations from the direction contract (build wins)
- The take counter lives in the scrub row above the scrubber, paired with the page counter, instead of the top bar named in the contract's FIRST VIEWPORT. Reason: once the confirmed features required a menu sheet, the top bar's right side holds four icon controls (read, HUD, log, menu) and had no room for a counter at a legible size.
- The speaker tag is Barlow Condensed tracked caps (13px, 0.2em), not Source Sans 3 small caps; the build unified every label in the condensed face.
- On pages with three sprites the subtitle block is lifted to sit directly above the painted heads: `renderCast()` measures the painted sprite and raises `#sub` only when that measurement falls under 40% of the frame, so the block's top third rides above the contract's "lower 30% of the frame". Forced by three sprites whose heads occupy the lower quarter; the block stays bottom-anchored (6% inset) otherwise. The finish reviewer's disposition was ship.
- Icon rasters (`public/icon-192.png`, `public/icon-512.png`) are authored for the world: the letterboxed-frame motif (black bars, light-grey frame outline, a #7fb7ff hairline rule on #06070a), drawn with Pillow from a written description on 2026-10-25, with that prompt embedded in each PNG's `tEXt` chunk (`impeccable:prompt`). They are not generated and not placeholders.

---

## Architecture (engine + player)

The original DESIGN.md content, preserved verbatim. It describes the engine/player architecture, milestones, files and operating rules; it is not part of the visual system above.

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
