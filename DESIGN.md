---
name: VN Player
description: Night Bunko — each reply is a page of the light novel printed in the dark; ink page, paper type, one vermilion seal, tools on the obi.
colors:
  ink: "#07070b"
  well: "#121016"
  well-hi: "#1a171d"
  paper: "#f2ead8"
  paper-lit: "#fbf6ea"
  fg2: "#d6cdb8"
  mute: "#8c8577"
  seam: "rgba(242, 234, 216, 0.12)"
  line: "rgba(242, 234, 216, 0.22)"
  vermilion: "#c8322a"
  vermilion-lit: "#d63d34"
  slip-ink: "#141216"
  slip-placeholder: "#5e574c"
  warn: "#d9a441"
typography:
  display:
    fontFamily: "BIZ UDPMincho, Literata, Georgia, serif"
    fontSize: "30px"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.04em"
  headline:
    fontFamily: "BIZ UDPMincho, Literata, Georgia, serif"
    fontSize: "22px"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.04em"
  line:
    fontFamily: "BIZ UDPMincho, Literata, Georgia, serif"
    fontSize: "21px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  line-shout:
    fontFamily: "BIZ UDPMincho, Literata, Georgia, serif"
    fontSize: "24px"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.01em"
  line-narration:
    fontFamily: "BIZ UDPMincho, Literata, Georgia, serif"
    fontSize: "19px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  line-whisper:
    fontFamily: "BIZ UDPMincho, Literata, Georgia, serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0.02em"
  body:
    fontFamily: "BIZ UDPMincho, Literata, Georgia, serif"
    fontSize: "var(--read-size)"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  body-sheet:
    fontFamily: "BIZ UDPMincho, Literata, Georgia, serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  slip:
    fontFamily: "BIZ UDPMincho, Literata, Georgia, serif"
    fontSize: "16.5px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "normal"
  control:
    fontFamily: "BIZ UDPGothic, Source Sans 3, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  running-head:
    fontFamily: "BIZ UDPGothic, Barlow Condensed, sans-serif"
    fontSize: "12.5px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.14em"
  ruby:
    fontFamily: "BIZ UDPGothic, Barlow Condensed, sans-serif"
    fontSize: "11.5px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.24em"
  label:
    fontFamily: "BIZ UDPGothic, Barlow Condensed, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.14em"
  label-button:
    fontFamily: "BIZ UDPGothic, Barlow Condensed, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.22em"
  callout:
    fontFamily: "BIZ UDPGothic, Barlow Condensed, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0.08em"
rounded:
  none: "0"
  hair: "2px"
  slip: "3px"
  mark: "4px"
  seal: "50%"
spacing:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "12px"
  xxl: "14px"
  xxxl: "16px"
  page: "20px"
components:
  button-mark:
    backgroundColor: "transparent"
    textColor: "{colors.fg2}"
    rounded: "{rounded.mark}"
    size: "44px"
  button-mark-on:
    backgroundColor: "transparent"
    textColor: "{colors.vermilion}"
    rounded: "{rounded.mark}"
    size: "44px"
  button-transport:
    backgroundColor: "transparent"
    textColor: "{colors.fg2}"
    rounded: "{rounded.mark}"
    width: "44px"
    height: "40px"
  button-running-head:
    backgroundColor: "transparent"
    textColor: "{colors.mute}"
    rounded: "{rounded.mark}"
    width: "36px"
    height: "34px"
  button-send-seal:
    backgroundColor: "{colors.vermilion}"
    textColor: "{colors.paper}"
    rounded: "{rounded.seal}"
    size: "44px"
  button-send-seal-hover:
    backgroundColor: "{colors.vermilion-lit}"
    textColor: "{colors.paper}"
    rounded: "{rounded.seal}"
    size: "44px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.vermilion}"
    rounded: "{rounded.slip}"
    padding: "0 24px 0 18px"
    height: "48px"
    typography: "{typography.label-button}"
  button-wide:
    backgroundColor: "transparent"
    textColor: "{colors.paper}"
    rounded: "{rounded.slip}"
    height: "44px"
    width: "100%"
    typography: "{typography.label-button}"
  button-confirm-yes:
    backgroundColor: "{colors.vermilion}"
    textColor: "{colors.paper}"
    rounded: "{rounded.hair}"
    padding: "0 12px"
    height: "32px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.vermilion}"
    rounded: "{rounded.hair}"
    padding: "0 7px"
    height: "24px"
    typography: "{typography.label}"
  input-slip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.slip-ink}"
    rounded: "{rounded.slip}"
    padding: "11px 14px"
    height: "44px"
    typography: "{typography.slip}"
  input-slip-focus:
    backgroundColor: "{colors.paper-lit}"
    textColor: "{colors.slip-ink}"
    rounded: "{rounded.slip}"
    padding: "11px 14px"
    height: "44px"
  confirm-slip:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.slip-ink}"
    rounded: "{rounded.slip}"
  choice:
    backgroundColor: "rgba(7, 7, 11, 0.85)"
    textColor: "{colors.paper}"
    rounded: "{rounded.slip}"
    typography: "{typography.body-sheet}"
  status-mark:
    backgroundColor: "rgba(7, 7, 11, 0.8)"
    textColor: "{colors.mute}"
    rounded: "{rounded.hair}"
    typography: "{typography.label}"
  margin-tab:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.vermilion}"
    rounded: "0 2px 2px 0"
    width: "30px"
    height: "112px"
  margin-note:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "12px 20px 16px"
  obi-flap:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.vermilion}"
    rounded: "{rounded.hair}"
    width: "44px"
    height: "26px"
  obi-rail:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.fg2}"
    rounded: "{rounded.none}"
    padding: "10px 10px 6px"
  obi-tool:
    backgroundColor: "transparent"
    textColor: "{colors.fg2}"
    rounded: "{rounded.hair}"
    padding: "4px 0 2px"
    height: "52px"
  obi-tool-on:
    backgroundColor: "transparent"
    textColor: "{colors.vermilion}"
    rounded: "{rounded.hair}"
    padding: "4px 0 2px"
    height: "52px"
  obi-badge:
    backgroundColor: "{colors.vermilion}"
    textColor: "{colors.paper}"
    rounded: "{rounded.hair}"
    height: "16px"
  sheet:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "14px 20px 24px"
  sheet-title:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.headline}"
  sheet-section:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.vermilion}"
    typography: "{typography.label}"
  scene-plate-read:
    backgroundColor: "{colors.well}"
    textColor: "{colors.paper}"
    rounded: "{rounded.hair}"
    height: "72px"
  avatar-frame:
    backgroundColor: "{colors.well}"
    textColor: "{colors.fg2}"
    rounded: "{rounded.hair}"
    size: "36px"
  eyecatch:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    typography: "{typography.display}"
  alert:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.slip}"
---

# Design System: VN Player ("Night Bunko")

> **Branch note (2026-11-06).** This is the third world the player has worn. "Blu-ray Eyecatch" (the original, on git `main`) and "Nocturne Cinema" (branch `ui-revamp`) are superseded by **Night Bunko** on branch `ui-bunko`. The world lives in `public/bunko.css`, which `index.html` links after `style.css` and `dock.css`; those keep the mechanics and the older rules it overrides. `extras.css` is NOT under it: `extras.mjs` appends that link at runtime, so `extras.css` loads last and wins any tie of equal specificity against `bunko.css`. Its colours (and the add-on colours in `dock.css`) therefore go through tokens that `bunko.css` re-points (`--accent`, `--accent-text`, `--accent-ink`, `--danger`, `--well`, `--well-hi`, `--seam`, `--line`, `--mute`, `--fg2`, `--warn`, `--select-chevron`) instead of being overridden rule by rule. The engine contract below is unchanged.

## Overview

**Creative North Star: "The Light Novel, Printed in the Dark"**

Each reply is a page of the bunko light novel the anime was adapted from, read at night. The colour-insert plate runs full-bleed with nothing printed over its upper two thirds; its lower third fades to ink and carries the voiced line as print, with the speaker set as ruby above it and a vermilion seal breathing beside the ruby while the voice reads. Every tool is printed on the obi band at the bottom of the page: the ribbon scrubber, the transport glyphs, the paper input slip with its round send seal, and the end flap that unfolds the tool rail in one pull. The world refuses the VN textbox-with-nametag and the chat bubble alike: the line is type on the page, not a box.

The material is ink and paper. The page (#07070b) is the only ground; paper (#f2ead8) is the ink the story is printed in; vermilion (#c8322a) is the single stamp colour, spent on the ruby, the seal, the ribbon, the send seal, the rules on sheets and the on-state underline of a pressed mark. Controls are printed marks: no fill, no pill, no circle except the send seal, no glass, no blur, no gradient as a material. Depth is a hairline and a drop of ink shadow under the few things that lift off the page (a sheet, the rail, the send seal). Density is a phone read one-handed: 44px marks, a 21px line with real leading, 11px tracked gothic caps as the floor for every functional label.

Motion is the book's own: plates crossfade (850 ms), lines crossfade (120 ms), the flap's tools slide up out of the obi (240 ms), the seal breathes at 1.15 s while a line is voiced. Nothing else moves.

**Key Characteristics:**
- One ground (ink), one ink (paper), one stamp (vermilion), one grey for printed marks (mute).
- Mincho for every line that is read; Gothic in small tracked caps for every mark that is scanned.
- Controls are printed marks on the page; the send seal is the only filled vermilion control.
- The plate's upper two thirds are never covered; the line sits in its fade, the margin tab hangs at the left edge, the tools unfold over the obi.
- Sheets are black pages with a vermilion top rule and no radius; slips (inputs, confirm) are paper with 3px corners.
- Icons are SVG strokes masked through `--ico`; delivery (shout, whisper, thought) is carried by the lettering, not by a frame.

## Colors

An ink-and-paper duotone with one vermilion stamp; the page is black, the type is warm paper, and the accent is spent like a seal.

### Primary
- **Vermilion Seal** (`{colors.vermilion}`): the only accent. The speaker ruby, the breathing seal stamp, the ribbon fill and knot playhead, the send seal, the obi flap's border and glyph, the margin tab's rules and vertical label, every sheet's top rule and section heading, the `.on` underline under a pressed mark, the focus ring, the caret and `::selection`. Also the colour of `--danger`: a destructive mark turns vermilion on hover instead of a separate red.
- **Vermilion Lit** (`{colors.vermilion-lit}`): the send seal's hover only.

### Neutral
- **Ink** (`{colors.ink}`): the page. Body, bars, sheets, the unfolded rail, the margin tab and open note, the eyecatch, the cut-in's ink field (`rgba(7,7,11,.94)` on canvas). Translucent ink (`rgba(7,7,11,.8–.85)`) sits under choices and status marks over the plate.
- **Well** (`{colors.well}`) / **Well Hi** (`{colors.well-hi}`): the one tone above the page: avatar frames, `select` fields, the attach row, the read-mode scene plate's letterbox.
- **Paper** (`{colors.paper}`): the printed line, titles, sheet row text, the ribbon's fx ticks, and the fill of slips (input, confirm).
- **Paper Lit** (`{colors.paper-lit}`): a slip's background on focus.
- **Paper Second** (`{colors.fg2}`): narration, whispers and thoughts, read-mode narration, idle marks and tool glyphs, the stage reaction ruby.
- **Printed Grey** (`{colors.mute}`): counters, badges, running-head day, scrub-row marks, placeholders on the page, the dog-ear, idle transport glyphs.
- **Seam** (`{colors.seam}`) / **Line** (`{colors.line}`): the two hairlines. Seam divides (bar edges, sheet rows, read-mode narration gutter, the eyecatch rules); Line outlines (choices, wide buttons, segment groups, avatar frames, chips at rest).
- **Slip Ink** (`{colors.slip-ink}`) / **Slip Placeholder** (`{colors.slip-placeholder}`): the text and placeholder printed on paper slips.
- **Warn** (`{colors.warn}`): the voices chip after 75 s of silence; otherwise unused.

### Named Rules
**The One Seal Rule.** Vermilion is the only accent on the page. The character roster colours (`ROSTER` in `app.js`) survive in the stylesheet only on the ribbon's dot ticks (`--tc`), because the ticks carry who speaks where; everywhere else `bunko.css` neutralises them (the speaking sprite's shadow is black ink, script avatar frames are `Line`, the open note's rule and tags are vermilion). Do not reintroduce per-character tinting on a new surface.

**The Ink Field Rule.** Translucent ink (`rgba(7,7,11,.8–.94)`) is the only overlay allowed on the plate: no glass, no blur, no tint. Depth over art is achieved by fading the plate into the page (`#frame::after`, lower 46%), not by frosting.

## Typography

**Display / Reading Font:** BIZ UDPMincho 400 (self-hosted Latin subset; with Literata, Georgia fallback)
**Label / Caps Font:** BIZ UDPGothic 400 / 700 (self-hosted; with Barlow Condensed fallback)
**Control Font:** BIZ UDPGothic 400 (`--sans`; with Source Sans 3, system-ui fallback)
**Quote marks:** Literata 400, scoped by `unicode-range` (U+0022, U+0027, U+2018–201F) into the `BIZ UDPMincho` family, because the Mincho draws a straight `"` as a closing JIS quote.

**Character:** A Japanese paperback set in Latin: the Mincho's thin horizontals and heavy terminals carry the line and all reading text at 400 weight with real leading, never faux-bold; the Gothic in tracked small caps is the furniture around it: ruby, counters, running head, obi labels. The two families never swap roles.

**Reading faces (2026-11-09, a reader's choice, not the brand):** the menu's Reading section can swap both reading families (`--sans` and `--serif`, never `--caps`) for one accessibility face: **Lexend** (variable 300–800, `fonts/Lexend.woff2`), **Atkinson Hyperlegible** (400 / 400i / 700) or **OpenDyslexic** (400 / 400i / 700, set 10% smaller). `<html data-font>` carries the choice; the default `cinema` is the Mincho above. The same section adds `data-space="airy"` (1.78 leading in the line, 1.9 in read mode), `data-bionic="on"` (bold word starts, `.bi` from `parse.mjs biWord`; the rest of the line drops to 400), `data-tint="on"` (speech in a 58% tint of the speaker's colour on white, narration in parchment `#f3e7cf`), and `data-reveal="off"` (no word-by-word reveal). The deck line reads `--sub-size` (17 / 19.5 / 21.5 / 24px by `data-size` s m l xl; Bunko sets 17.5 / 21 / 23 / 25.5).

### Hierarchy
- **Display** (400, 30px, 1.2, 0.04em): the eyecatch colophon title (`#ec-title`). Sentence case, no shadow.
- **Headline** (400, 22px, 1.2, 0.04em): sheet titles (`.sheet .head b`). Sentence case.
- **Line** (400, 21px, 1.5; 23px from 900px): the voiced `<say>` line in paper. Capped at 7.5em tall; never clipped mid-sentence.
- **Line, shout** (400, 24px, 1.3, 0.01em): a `[hot]` / shout delivery. Bigger, tighter, still 400.
- **Line, narration / action** (400, 19px, 1.55): narration pages in Paper Second.
- **Line, whisper** (400 italic, 18px, 0.02em) and **thought** (italic at line size): in Paper Second.
- **Body** (400, `var(--read-size)` = 18px; 16px at `data-size="s"`, 20.5px at `"l"`; 1.6): read-mode running text. Shout lines add 3px; whispers go italic.
- **Body, sheet** (400, 16px, 1.55): sheet rows, HUD entries, log lines (15.5px), quiet text (15px / 1.6).
- **Slip** (400, 16.5px, 1.45): text typed on a paper slip, in Slip Ink.
- **Control** (400, 16px, 1.5): the html base; selects at 15px.
- **Running head** (700, 12.5px, 0.14em, uppercase): the place line (`#where`); the day beside it at 11px / 0.1em in Printed Grey.
- **Ruby** (700, 11.5px, 0.24em, uppercase): the speaker name above the line, in vermilion; the same style at 11px names speakers in read mode and section headings on sheets.
- **Label** (700, 11px, 0.14–0.24em, uppercase): the caps floor. Counters, chips, badges, scrub-row marks, status, obi tool captions, the stage reaction ruby, quick-list headings.
- **Label, button** (700, 12px, 1, 0.22em, uppercase): outlined calls to action (`#ec-start`, `#btn-resume`, `.wide`).
- **Callout** (400, 13.5px, 0.08em): a tactical `<!-- FX -->` card's line, in Gothic; its ranks colour vermilion / paper 700 / grey.

### Named Rules
**The Ruby Rule.** Who is speaking is never a nameplate; it is ruby: 11.5px tracked Gothic caps in vermilion set above the Mincho line, with the seal stamp before it. Read mode, the open note and the cut-in's Gothic nameplate follow the same rule.

**The Eleven-Pixel Floor.** No functional text is set below 11px. Tracking (0.14–0.26em) and 700 weight supply the smallness; size does not.

**The Lettering Carries Delivery Rule.** Shout, whisper and thought change the line's size, slant and colour only. The line block has no frame, fill, border or shadow in any delivery mode.

## Layout

One phone screen, 390×844 as the first viewport, in three bands: the running head (`#bar-top`, 14px side padding, one grid row at ≥900px with `"day where btns"`, two rows on a phone with the place whole on its own line), the plate (`#frame`, full-bleed, the cast at full presence with nothing printed over its upper two thirds), and the obi (`#bar-bot`, 16px side padding).

The line block sits in the plate's lower third (`#sub`: 20px side margins, 16px from the bottom; 8% side margins from 900px), with the dog-ear at its right corner. When a thought exists, a 30×112px margin tab hangs at the plate's left edge, 16px from the bottom, and the line block steps right to 42px. The open note grows downward from 64% of the frame's height over the line block, never up into the art.

The obi stacks: the scrub row (11px marks, 48px reserved at the right for the flap), the 2px ribbon, the transport row (44×40 marks, regen at the left, delete at the right), then the input row (slip + 44px send seal). The tool rail unfolds over the obi as a six-column grid anchored 62px above the safe-area bottom (`bottom: safe + 10 + 44 + 8`), centred at 720px from 900px wide. Sheets rise to 84dvh.

Spacing rhythm is 4 / 6 / 8 / 10 / 12 / 14 / 16 / 20px: 6–8px inside marks and rows, 10–14px between controls, 16–20px for page margins and sheet padding, 26px above a sheet section heading. Read mode is the page as running text: 20px side padding, 1.65 leading, scene plates 72px tall with 18px below, lines spaced 16px, narration indented 14px behind a seam hairline, 120px of room above the sticky foot.

## Elevation & Depth

Flat by default: the page is one tone and depth is a hairline. The plate fades into the page (`#frame::after`, a 46% ink gradient; the only gradient in the world, and it is a fade, not a material). The few things that lift off the page carry a single soft drop of ink, never a glow and never a colour. Pressed and selected states are an underline, not a fill.

### Shadow Vocabulary
- **Sheet lift** (`box-shadow: 0 -16px 48px rgba(0, 0, 0, 0.7)`): a sheet rising over the obi.
- **Rail lift** (`box-shadow: 0 -12px 30px rgba(0, 0, 0, 0.55)`): the unfolded tool rail.
- **Slip lift** (`box-shadow: 0 10px 28px rgba(0, 0, 0, 0.6)`; alert `0 10px 30px .6`): the confirm slip and the alert card.
- **Seal lift** (`box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45)`): the send seal; none while disabled.
- **Sprite ground** (`filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.82)) brightness(1.04)`): the speaking sprite only.
- **Pressed underline** (`box-shadow: inset 0 -2px 0 var(--vermilion)`): any mark in its `.on` / `aria-pressed` state.
- **Knot ring** (`box-shadow: 0 0 0 2px var(--ink)`): the playhead knot cut out of the ribbon.
- **Seal stamp** (`inset 0 0 0 2px var(--vermilion), inset 0 0 0 3px var(--ink)`): the 14px square seal, rotated −6°.
- **Focus** (`outline: 2px solid var(--vermilion); outline-offset: 3px`; slips use `0 0 0 2px var(--vermilion)`).

### Named Rules
**The No-Glass Rule.** `backdrop-filter` is `none` everywhere `bunko.css` touches. Anything over art is opaque or translucent ink.

**The Ink-Only Shadow Rule.** Shadows are black at 0.45–0.7, soft (28–48px blur), and appear only under a surface that physically lifts off the page (sheet, rail, slip, seal, speaking sprite). No coloured glow, no hard offset.

## Shapes

Printed geometry: corners are 0 on pages (sheets, the rail, the open note, the ribbon), 2px hairs on marks (chips, tags, badges, avatar frames, obi tools, the flap, the margin tab's outer corners), 3px on slips (inputs, confirm, choices, outlined buttons, alerts) and 4px on a bare 44px mark. The only circle is the 44px send seal and the 11px knot on the ribbon. The seal beside the ruby is a 14px square stamp at −6°. The dog-ear is an 11px CSS triangle at the line block's bottom-right. Borders are 1px hairlines in Seam or Line; vermilion 1px for a rule (sheet top, rail top, margin tab top and right) or an outlined action; a 3px vermilion rule only as the margin note's left edge in the pre-finish block. Nothing is skewed; the cut-in's bands are square with vermilion top and bottom rails.

## Components

### Buttons (printed marks)
- **Shape:** a 44×44 transparent square with 4px corners; icon strokes 20px at 1.6px; running-head marks 36×34 at 18px; transport marks 44×40.
- **Rest / Hover:** Paper Second at rest; hover goes Paper on a faint ink wash (`rgba(242,234,216,.06)`), which the transport and running-head rows and all touch devices drop to transparent.
- **On / Pressed:** vermilion glyph with the 2px vermilion underline (`inset 0 -2px 0`). Disabled is 0.3 opacity.
- **Danger:** Printed Grey at rest; vermilion on a 0.08 vermilion wash on hover. No separate red.
- **Send seal** (`#btn-send`): the one filled control: 44px vermilion circle, paper glyph, seal lift; Vermilion Lit on hover.
- **Outlined action** (`#ec-start`, `#btn-resume`, `#alert-retry`): transparent, 1px vermilion border, vermilion 12px tracked caps, 3px corners, 44–48px tall; `.wide` is the same in Line / Paper, going vermilion on hover.
- **Segment** (`.seg`): a 1px Line box with 0-radius 44×36 cells; the chosen cell fills vermilion with paper text (the only other filled vermilion surface, inside sheets).

### Chips (printed marks)
- **Style:** 22–24px tall, 2px corners, transparent, 11px tracked Gothic in vermilion with a 0.55 vermilion hairline (`#voices-pct`, `#take`). The ready state turns Paper on a Line border.

### Running head
- One tracked line: a 5px vermilion dot, `DAY 91 · THU 14:22` in Printed Grey 11px, the place in Paper 12.5px / 0.14em (its own row on a phone, inline from 900px), four 36×34 marks at the right that go vermilion when pressed.

### The line block (signature)
- No box. Ruby (vermilion 11.5px caps) preceded by the seal stamp at 0.8 opacity; while the voice plays, `#sub.voicing` breathes the seal (`seal-breathe`, 1.15 s, scale 1→1.18). Delivery badges are 11px grey marks separated by `·`. The Mincho line in Paper (21px) with a 1px ink text shadow; words reveal with `tw-in` (160 ms, 14 ms stagger). The dog-ear at the bottom-right is the turn-the-page mark. Stage reaction badges print as 11px ruby over the speaker's head with a 6px vermilion dot, no box.

### Ribbon scrubber (signature)
- A 2px track at 0.14 paper; the played length fills vermilion with an 11px vermilion knot ringed by 2px of ink; 3×3px ticks in each speaker's roster colour; fx ticks 3×6px in Paper. Scrub-row marks (`TAKE 2 / 2`, page `1 / 24`) in 11px / 0.2em Printed Grey.

### Obi band and flap (signature)
- `#bar-bot` is ink with a Seam top rule. The flap (`#dock-tab`, `⋯`) is a 44×26 outlined vermilion tab at the scrub row's right end; one tap unfolds the rail (`#dock`) over the obi: ink, vermilion top rule, rail lift, six columns of 52px tools, each an SVG mask (`--ico`, 22px, `currentColor`) over an 11px / 0.08em Gothic caption; the open tool and its caption go vermilion; badges are 16px vermilion squares with 11px paper counts. While open (`body.dock-open`) the flap hides and the margin tab steps aside. Folding (`#dock.idle`) drops the tools 14px and fades them (220–240 ms).

### Margin tab and open note (signature)
- Collapsed: a 30×112px ink tab at the plate's left edge with vermilion top and right rules and the speaker's name set vertically (`writing-mode: vertical-rl`, rotated 180°) in 11px / 0.24em vermilion caps. Open: an ink note from 64% of the frame to its bottom, vermilion top rule, 12px 20px 16px padding, speaker tabs as 24px underline marks (vermilion underline on the chosen), a 36px avatar framed in Line, the quote in 15px italic Mincho, sub and intent lines in 12.5px Gothic with the arrow in vermilion.

### Inputs / Fields (paper slips)
- **Style:** Paper fill, Slip Ink text in 16–16.5px Mincho, no border, 3px corners, 10–11px by 14px padding, vermilion caret; the stage input is 44–120px tall. The quick mark beside it is a bare 40×44 mark.
- **Focus:** Paper Lit fill and a 2px vermilion ring.
- **Confirm slip:** the same paper with 15px Mincho text and 32px 2px-cornered caps buttons; the yes button fills vermilion.
- **Select:** Well fill, Line hairline, 3px corners, 15px Gothic. Range inputs use `accent-color: vermilion`.

### Sheets (black pages)
- 0 radius, ink, vermilion top rule, sheet lift, 14px 20px 24px padding, no grab handle. Title in 22px Mincho under a Seam rule; section headings in 11px / 0.24em vermilion caps with a Seam rule; rows 10px tall-padded with Seam dividers and 16px Mincho text; toggles are 44×40 marks with the pressed underline. Lists (episodes, log, quick list) are printed indexes: full-width rows with a Seam bottom rule, an 11px vermilion caps lead and 15.5px Mincho text, no card, no fill.

### Read mode (running text)
- The script is the page: 20px padding, Mincho at `--read-size`, 1.65 leading, no bubbles. Scene plates are 72px letterboxed art with a Seam border and 11–12px caps labels. Each line is a 36px avatar framed in Line, ruby in vermilion, grey 11px delivery marks, the play mark at the right, and the line in Paper; the current line carries a 2px vermilion inset rule at its left with 12px indent. Narration sits behind a 1px Seam gutter. Kinetic (`.kt-*`) text is set in the Mincho in Paper with no gradient fill. The foot is ink with a Seam rule and the outlined resume button.

### Eyecatch colophon
- Ink page with Seam rules inset 28px top and bottom; title in 30px Mincho; a 72px Seam rule with a 9px vermilion dot at its centre; the subtitle in 11.5px / 0.26em grey caps; `VOICES n / m` in 11px caps (Paper when ready); the outlined start button.

### Cut-in (canvas, `overlay.mjs`)
- The level-3 story cut-in is drawn in the same world: a square band (no skew, no speed lines) of ink at 0.94 holding the zoomed face, vermilion rails top and bottom, the name in 700 Gothic / 0.22em paper caps at the band's edge, and under it a 2px-cornered ink slip outlined in vermilion with the beat word in 11px+ Gothic vermilion caps and the quote in 14px+ Mincho paper. A dual-gaze cut-in stacks two bands joined by a 1.5px vermilion rule.

## Do's and Don'ts

### Do:
- **Do** print controls as transparent marks on the ink page (44px, 4px corners) and show state as a 2px vermilion underline; the send seal is the only filled vermilion control on the stage.
- **Do** set every line that is read in BIZ UDPMincho 400 with real leading (1.5–1.65) and every mark that is scanned in BIZ UDPGothic 700 tracked caps at 11–12.5px.
- **Do** keep the plate's upper two thirds clear; new overlays hang from the bottom (line block, margin tab, note, rail) or rise as a sheet.
- **Do** use the two hairlines (Seam to divide, Line to outline) and vermilion 1px rules for the top of any page that lifts (sheet, rail, tab, note).
- **Do** ship icons as inline SVG strokes (1.6–1.7px, 24-viewbox) or as `--ico` SVG masks filled by `currentColor`.
- **Do** keep motion to the four printed moves: plate crossfade 850 ms, line crossfade 120 ms, flap tools 240 ms translate + fade, seal-breathe 1.15 s while voiced.

### Don't:
- **Don't** use `backdrop-filter`, blur, frosted glass or any tinted overlay on the plate; translucent ink (`rgba(7,7,11,.8–.94)`) is the only overlay.
- **Don't** use gradients as material; the only gradient is the plate's fade to ink.
- **Don't** draw pills or capsules; radii are 0 / 2px / 3px / 4px, and 50% belongs to the send seal and the ribbon knot alone.
- **Don't** skew or tilt badges, bands or nameplates; the only rotation is the seal stamp's −6°.
- **Don't** tint anything by character colour except the ribbon's dot ticks; vermilion is the one seal.
- **Don't** set functional text below 11px or compensate with faux-bold on the Mincho.
- **Don't** use emoji or symbol glyphs as tool, transport or state icons; those are SVG. Typographic marks the page prints natively (the `·` separator, the flap's `⋯`, the seal dot) are type, not icons.
- **Don't** box the line: no frame, fill or shadow on `#sub` in any delivery mode; shout, whisper and thought are carried by the lettering.


### Same-day amendments (2026-11-06, after the finish review)
- **The thought mark lives on the obi.** `#mind-mark` (a printed `THOUGHT` mark on `#scrub-row`, vermilion rule, `.on` while the note is open) replaces the stage-edge tab: the stage keeps its tap zones for next/previous, and the mark is never hidden by the rail. `#mind-bar.collapsed` is `display: none`; the open note still rises from 64% of the frame. `renderMindBanner()` in app.js creates the mark.
- **The rail unfolds at the top of the stage** (user, 2026-11-06, after a day of play): `#dock` is absolute at `top: 0` inside `#frame`, launched from the vermilion `⋯` glyph at the end of the running head (`#dock-tab` in `#topbtns`); the glyph is a plain toggle (open stays open, no 8 s auto-fold, the glyph stays live and underlined while the rail is up: user, 2026-11-06 evening) and the rail never covers the obi row, so the beat counter, the THOUGHT mark and the ribbon stay in view. The contract's "over the obi" placement was retired because the flap on the obi row caught ribbon scrubs.
- **Colossal presences are backdrops.** `BACKDROP` in app.js (`origin`) places the sheet centred and full-height behind the cast (`.actor.backdrop`, `z-index: 0`, `--sw = max(1.08 × frame height, 1.15 × frame width)`, top at −4%), never face-zoomed; the rig paints `.backdrop` actors first so the cast stays in front even while the colossus speaks. Add a key to `BACKDROP` for any future being that should fill the frame rather than stand in it.

- **Reaction beats** (2026-11-08, user: in scenes of three or more a line that lands lost its impact when the room could only answer one beat at a time). The writer may follow a line with ONE `<react>` block of 2-4 short `<say>` lines (Dark 2's v3_markup rule); `parse.mjs` hangs them on that line's page as `page.react` (`voicePages()` flattens them for every voice path: prefetch, ready count, prerender, forget). Once the line has been spoken, `playReact()` shows `#react` above `#sub`: one ink panel per reactor (face crop via `avatarHtml`, roster-colour top rule, Gothic caps name, Mincho line), staggered 650 ms with their voices overlapping (superseded 2026-11-09, see Reaction turns); `hideReact()` clears it on any beat change. Read mode prints them under the line (`.sc-react`). Patch: tools/patch-react-beats.py.
- **Undercurrent seeds** (2026-11-08, user: subtle steering that never forces). The writer marks a seed with `<seed current="..."/>` after the line that carries it (Dark 2's v3_story rule + a `currents:` HUD line; the currents live in the lorebook's 🌊 Undercurrents entry). `meta.seeds` puts a printed `THREAD` mark on that beat (`#seed-mark` after `#mind-mark`, dotted vermilion rule; tap opens the current's name ABOVE the mark so the obi row never changes width) and a vermilion ring on its ribbon tick. Patch: tools/patch-undercurrents.py. SW shell v41.

- **The even cut** (2026-11-08, user: sprites were cut at different body points). The stage matches face sizes and eye lines, but each set's crop reached a different distance below the eyes (6 to 25 eye-widths). `renderCast` now gives every actor `--cut-a`/`--cut-b` (sheet coordinates) so it fades out at `CUT_D` = 7 eye-widths below its eyes over `FADE_D` = 1.2 (about the waist, where the line block begins); a crop that ends sooner fades at its own edge. The rig's shader applies it (`uniform vec2 cut`); the DOM sprite gets the same CSS mask; backdrops (Origin) are never cut. Patch: tools/patch-even-cut.py. Thought strip pinned to the top (stowable into a corner tab) and the wrench launcher: tools/patch-strip-wrench.py, tools/patch-strip-stow.py. SW shell v45.

### Stylesheet audit fixes (2026-11-10)
- **Tokens added.** `--accent-text` (`#e0544a` in bunko.css, `var(--accent)` in style.css): vermilion *type*, 5.3:1 on ink and 5.0:1 on well, where `--vermilion` (3.78:1) stays for fills, rules, underlines and glyphs. `--accent-ink` (`#f6efe0`, 4.65:1) is the type on a vermilion fill (send seal, chosen segment, confirm yes, badges, `::selection`). `--paper-lit`, `--vermilion-lit`, `--slip-ink`, `--slip-placeholder` name the slip colours that were literals. `--select-chevron` carries a select's arrow (a data-URI cannot take `var()`). In bunko.css `--fg`, `--accent` and `--danger` are now aliases (`var(--paper)`, `var(--vermilion)`, `var(--accent-text)`), and `--bar` is gone (it was `--ink`).
- **`.txt-btn`** (class, style.css and bunko.css): `button:where(.txt-btn) { width: auto; height: auto }` opts a text button out of the global square button (40px circle in style.css, 44px mark in bunko.css) at the specificity of `button`, so a component rule sets its own size without `!important`. Nothing in the markup carries it yet.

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

- **Element ids** that `app.js` and `extras.mjs` bind: `#bar-top #day #where #topbtns #btn-recall #btn-phone #btn-read #btn-hud #btn-log #btn-menu`, `#frame #plate-a #plate-b #cast #fx #nowplaying #sub #sub-who #sub-line #choices #eyecatch #ec-title #ec-sub #script #script-text #script-choices #script-foot #btn-resume #status`, `#bar-bot #scrub-row #pageno #take #scrub #scrub-fill #transport #btn-regen #btn-take-prev #btn-take-next #btn-prev #btn-auto #btn-next #btn-stop #btn-del #attach-row #attach-thumb #attach-name #attach-clear #row-input #btn-quick #input #btn-send #confirm #confirm-text #confirm-yes #confirm-no #file-pick`, the sheets `#sheet-hud #hud-list #peek-text #recall-text #story-extra`, `#sheet-log #episodes #log-list`, `#sheet-menu #opt-voice #opt-auto #opt-camera .seg[data-size] #opt-continue #opt-edit-last #opt-phone #cast-list #profiles #opt-install #menu-note`, `#sheet-quick #quick-list #think-form #think-who #think-note`, `#sheet-edit #edit-title #edit-text #edit-save`, `#sheet-phone #phone-body`, `#sheet-secrets #secrets-list #secret-form #secret-text #secret-note #opt-secrets`, `#sheet-currents #currents-list #current-form #current-name #current-desc #current-seeds #current-note #opt-currents` (the Undercurrents sheet, 2026-11-09: opened from the HUD's `currents` chips, the obi `#seed-mark`, the Writer menu and the quick list; reads and appends the lorebook's Undercurrents entry through `/api/lore` ops `currents` / `current`), and every `[data-close]`. `extras.mjs` adds `#sheet-muse #sheet-moves #sheet-rel` and the Director menu entries at runtime; it looks for the `<h3>Writer</h3>` heading in the menu sheet.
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

## Stage B + E (2026-11-08)
- B, behind the deck: the line sits on a solid ink panel (`#sub::before`, bunko.css) whose top edge is everyone's body line; sheets
  only fade at their own bottom edge (`STAGE_DECK` in app.js; false restores the old even cut at CUT_D eye-widths).
- E, the crowd steps back: with 3+ on stage (`#cast[data-n]`), non-speakers scale to .86 about their eye line and darken
  (CSS filter on the DOM path, rig `lit` .44).
- The rig marks what it really painted (`.actor.rigdrawn`); only those hide their DOM image, so a sheet still loading or a lost
  WebGL context shows the plain sprite instead of nobody.

## Two-person moment art (2026-11-08)
- VN-FX pixel/big/duo_<partner>/<type>.webp (momo, mika, midnight, mirko, juri; six moments each, index entries with est
  and a face anchor sized so the pair fills the frame). Source + scripts: vn-setup/sprite-originals/duo-r3/.
- app.js duoSwap(): on a <moment who="Partner" type="..."/> beat with Sean and that partner on stage and art for the type,
  the pair is one actor (key duo_<partner>); anyone else stays at the sides. Display only; stageCast is unchanged.
- Outfit looks of a duo set: duo_<partner>@<look> (first one: duo_mika@casual, Mika's streetwear). duoSwap uses the partner's current look when a sheet exists for it. Mika is outfit-tracked (outfits.mjs): racing jacket = hero, streetwear = casual (mika@casual, a copy of mika_street); home or off-duty cues put her in streetwear. A big-build rerun rewrites index.json: run duo-r3/install_duo_r3.py after it.

## Reaction chains (2026-11-08, user switched on after an A/B in tools/test-react-chain.mjs; the player side is superseded by Reaction turns, 2026-11-09)
- Run 3 writer rule (build_run3_preset.py REACT_CHAIN): a <react> block holds 2-5 reactions that may answer each other; a tone
  note names who a reaction is aimed at ("[tone: snapping at Mina]"); cross-talk continues in ordinary lines.
- playReact(): a block where a reaction is aimed at another reactor is a CHAIN: panels light one by one (.rx.lit) and each voice
  waits for the previous; a plain burst keeps the 650 ms overlapping stagger. #react takes up to 5 panels (3 + 2 rows).
- Duo eye glow: index duo_* entries carry 'glow' points (Sean's and Juri's open eyes, by hand: duo-r3/eye_review.py -> eyes_glow.json); setEyes draws them in Sean's red-orange and duos keep the DOM glow under the rig. Juri's glow is red-orange too (his eyes are Sean's since 2026-11-08).

## Telepathy tabs (2026-11-08, user: "a little clunky ... can't click between the character thoughts once it's open")
- Bug: `renderMindBanner` let the speaker's thought win over `S.mindWho`, so a tapped tab did nothing while that character spoke. Now a tapped name holds while the note is open (`picked`); closing clears `S.mindWho`, so the closed strip follows the speaker again. A tab always selects (it used to close the note when tapped twice).
- Open note: 44px tabs underlined in the character's colour, a 44px close chevron, and a horizontal swipe on the thought (`[data-mind-swipe]`, 40px+) steps through them (`stepMind`, 200 ms slide, none under reduced motion). The frame's take-swipe ignores touches that start in `#mind-bar`, so a swipe there can never start a new take.
- Closed strip: `+N` when others have a thought. Probe: tools/probe-mind.mjs (its test swipe is 60px, under the 100px take threshold). Patch: tools/patch-mind-tabs.py. SW shell v54.

## Reaction turns (2026-11-09, user, on a four-person block: "they all spoke over each other all at once")
- `playReact()` plays every `<react>` block one voice at a time in the writer's order; the 650 ms overlapping burst is gone and a chain is no longer a special case (the writer's chain rule is unchanged). Voices are fetched together and played in turn, 150 ms apart; without voice each row holds 700 ms + 45 ms a character.
- `#react` is a column of rows (52px face crop, caps name in the roster colour, Mincho line, roster-colour left rule) instead of a 2-5 column grid that wrapped every line a word at a time. A row appears as its voice starts (`.lit`, 240 ms rise, none under reduced motion); earlier rows stay above it with the text at half strength and the face darkened; the current one is `.now`.
- `placeReact()` pins the column between the thought strip and the line: it stops under `#mind-bar` (collapsed or open, re-placed by `renderMindBanner`), so an open note is never covered. When the rows outgrow the room the oldest is pushed past the top under a 32px fade (`.over`, set when the first lit row's offsetTop goes negative).
- Probe: tools/probe-react.mjs (voice off in its own page only; finds the newest reply with a block). Patch: tools/patch-react-turns.py. SW shell v55.

**Beat tracker (2026-12-07, user: "make the beat tracker at the bottom easier to navigate and understand… specific icons for beats with reactions as sometimes I can skip past them").** The ribbon keeps its 2px track and knot. Speaker ticks print only where a new voice takes over (`.scrub-tick.turn`, 3×7px in the roster colour; a run of lines by one speaker is one tick), so a long reply reads as turns instead of a dot per line. A beat that carries `<react>` lines gets a vermilion reaction glyph standing 12px above the ribbon (`.scrub-tick.react`, an SVG mask of `#i-react`, the two-bubble symbol). The obi row prints `BEAT 8 / 18` (`#pageno`) and, while such a beat is on screen, `#react-mark` (glyph + `REACTS` + count, vermilion underline; below 441px glyph + count only; `.seen` turns it to Printed Grey once they have played; a tap plays them now). Next never skips reactions: on a reaction beat the first tap (button, stage tap, key) plays them and stays (`S.rxDone = rxKey()`), the second moves on; autoplay is unchanged. Dragging the ribbon shows `#scrub-tip` above it (ink, vermilion top rule, `BEAT 17` + speaker in accent-text + reaction count, two lines of the beat in Mincho), gone 900 ms after release. `#scrub-row` margin-bottom 16px makes room for the glyphs. Probe: `tools/check-beats.mjs`. SW shell v68.
