---
version: 1
slug: "public-index-html"
primary_target: "public/index.html"
related_targets: []
---

# Surface brief: the player (public/index.html)

Scope: the whole phone player, one screen with overlays. Visitor mode: Experience (the story leads; controls recede).
Audience: the author-player, on a Pixel at night, one-handed. Job: read or listen to the narrator's reply, judge it fast, answer, swipe.
Content: the live story (background, sprites, `<say>` lines, HUD, peek, recalled memories), the user's input, swipes/takes.
Constraints: SillyTavern stays the engine; Breeze voices; all assets are the story's own; nothing decorative the story didn't call for.
Memorable moment: the eyecatch card between replies, and the hand-off from the rolling script (streaming) to the subtitled frame.

## Direction contract

THESIS: The reply plays like the episode it is: a letterboxed frame with the voiced line as a subtitle, the moment (day · place) in the black bars, and an eyecatch card between replies. It refuses the visual-novel textbox-with-nametag and the chat bubble alike.

OWN-WORLD: True-black bars (#06070a) framing a full-bleed scene plate; subtitle white (#ffffff) with a soft 1px shadow, secondary #c9d1d9, one cool disc-blue accent (#7fb7ff) for the speaker tag, the active line, the scrubber and the send control; no other hue. Type: Source Sans 3 for subtitles and controls, Barlow Condensed (600/700, tracked caps) for the bar labels and eyecatch titles, Literata for the reading column. Components: the frame, the subtitle, the eyecatch card, the bar labels, the scrubber, round outline transport controls, the pill input, sheets that slide over the bars (HUD, log, profiles) and never replace the frame.

STORY: You arrive mid-episode: the scene is on, the line is subtitled, the bars say when and where. You tap to advance, or let auto run. When you answer, the frame dims and the new reply rolls in as a script you can skim whole; when the voices are ready an eyecatch flashes and the episode resumes. A bad take gets swiped like a different cut.

FIRST VIEWPORT: 390×844. Top bar 120px: day · time in tracked caps (blue), place in white below; right side three SVG icon buttons (read, HUD, log) and the take counter. Frame 524px: background cover, up to three sprites bottom-anchored (speaker bright, others dimmed), the subtitle block in the lower 30% of the frame: speaker tag in blue small caps, line centered in white up to three lines. Bottom bar 200px: scrubber (blue over #2a3140), a row of six round outline controls (previous take, next take | previous page, auto, next page, stop), regenerate and delete isolated at the row's ends with empty space, then the pill input with a round blue send on the right. Primary action: tapping the frame advances; the send control is the only filled control.

FORM: Blu-ray Eyecatch, my own grounded candidate #1 (IMPECCABLE'S PICK, chosen over the roll's Light-Novel Night Edition); seed:560cab7a6ce2f9f3. Signature interaction: the eyecatch card (black, scene title in condensed caps over a hairline blue rule, 1.1 s) between replies, and the dimmed-frame streaming script that hands off to the subtitle when the voices are ready. Motion grammar: crossfades only (plates 800 ms, subtitle 120 ms, sprite mood 250 ms, eyecatch 300 ms in / 300 ms out), exponential ease-out, nothing slides.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
