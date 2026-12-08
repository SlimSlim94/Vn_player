---
version: 1
slug: "public-index-html"
primary_target: "public/index.html"
related_targets: []
---

# Surface brief: the player (public/index.html)

Scope: the whole phone player, one screen with overlays (stage, line, obi, sheets, read mode, eyecatch). Visitor mode: Experience (the story leads; the interface recedes).
Audience: the author-player, on a Pixel at night, one-handed, earbuds in. Job: hear and read the narrator's reply, judge it fast, answer, swipe takes.
Content: the live story (plate, sprites, `<say>` lines, HUD, peek, minds, recalled memories), the user's input, takes.
Constraints: SillyTavern stays the engine; the engine contract in DESIGN.md (ids, classes, `window.vnp`, routes, probe) is kept intact; Breeze voices; all assets are the story's own; nothing decorative the story didn't call for.
User's answers (2026-11-06): the line and the voice own the screen; the dock and the thought banner on the stage are what gets in the way; a polished result would feel wrong if it looked like a chat app, shrank or hid the sprites, or lost the cinema feel.
Memorable moment: the vermilion seal breathing beside the line while the voice plays, and the obi flap unfolding the tools in one pull.

## Direction contract

THESIS: Each reply is a page of the light novel the anime was adapted from, printed in the dark: the colour-insert plate at full bleed with nothing over its upper two thirds, the voiced line set beneath it as print with the speaker as ruby, and every tool printed on the obi band. It refuses the VN textbox-with-nametag and the chat bubble alike.

OWN-WORLD: Ink-black page (#07070b) as the ground; paper-white (#f2ead8) is the ink; one accent, vermilion seal red (#c8322a), for the speaker ruby, the seal, the ribbon and the send slip; muted grey (#8c8577) for printed marks and counters. Type: BIZ UDPMincho for the line and all reading text (set with real leading, never faux-bold), BIZ UDPGothic in small tracked caps for the running head, ruby, counters and obi labels. Components: the running head (one line), the plate, the line block (ruby + Mincho line + breathing seal + a printed beat mark), the ribbon scrubber with knot playhead and dot ticks, the obi band (printed transport glyphs with no pills or circles, the input as a paper slip with a vermilion send seal), the obi end flap that unfolds the tools in one pull, the margin tab for minds, sheets as black pages with vermilion rules, the eyecatch as a colophon card. No glass, no blur, no gradients-as-material, no skewed badges.

STORY: You arrive mid-page: the plate is on, the line is printed beneath it, the seal breathes while the voice reads. Tapping the plate turns to the next beat; the ribbon shows where you are. A thought is a tab in the margin, opened only when you want it. The tools are printed on the obi; one pull on its flap unfolds them over the obi, never over the art. When you answer, the next page prints as a script you can skim whole, an eyecatch colophon marks the hand-off, and a bad take is turned like a different edition.

FIRST VIEWPORT: 390x844. Running head 44px: `DAY 91 · THU 14:22 — CONDEMNED PARKING DECK` in tracked gothic caps, four small glyph buttons at the right. Plate 596px full-bleed: sprites at full presence, no chrome over the upper two thirds; a vermilion margin tab (the mind note) at the left edge only when a thought exists; the lower third of the plate fades to ink and carries the line block: ruby caps `SEAN` with the breathing seal, the line in 21px Mincho paper-white, the beat mark `1 / 24` printed small at the right. Obi 204px: the ribbon (vermilion hairline, knot playhead, dot ticks) with `TAKE 2 / 2` and `VOICES 10 / 24` as printed marks; a row of printed transport glyphs (regen at the left, take ‹‹ ››, page ‹ ▷ ›, delete at the right); the input slip with a round vermilion send seal; the flap tab `⋯` at the obi's right end. Primary action: tapping the plate advances; the send seal is the only filled vermilion control.

FORM: Night Bunko, candidate 6 of my resonance-ordered seven (insert song, drama-CD script, episode title card, Blu-ray subtitle cinema, kabuki stage, bunko light novel, film-poster obi), the roll's assignment, translated from cream paper into the pinned night-cinema material (the paper becomes the ink). seed:b5d478854cbcdd73. Raised lines: active emptiness (ikebana), one-pull tools (Miura), honest counters (minihompy), lettering carries delivery (comic page), one line carries the eye (Googie). Signature interaction: the seal breathing with the voice, and the obi flap unfolding the tools in one pull. Motion grammar: crossfades for plates (800 ms) and lines (120 ms), the flap slides up from the obi (240 ms, exponential ease-out), the seal breathes at the voice's rhythm, nothing else moves.

Adaptations from the contract, cited: the beat mark (1 / 24) prints at the obi's left end beside the ribbon instead of inside the line block; the ribbon's dot ticks keep each speaker's roster colour because they carry who speaks where; on a phone the running head sets the place whole on its own line under the day (one line from 900px).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
