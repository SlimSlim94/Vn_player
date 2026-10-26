# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Plain static HTML/CSS/JS served by the project's own Node server (no framework, no build step); the user's existing choice for this project.

## Users

One user: the author-player of a long-form, adult, My Hero Academia-world visual-novel story ("Rajin Boom"), playing on an Android phone
(Pixel), mostly in the evening, often one-handed, over Tailscale to the PC that runs SillyTavern. They write short directions for their
character Sean Kasura and read/listen to the narrator's reply. They also tune the story engine constantly (models, prompts, voices), so they
need to judge a reply fast (skim the whole thing, swipe if it's bad) as much as they need to savor a good one.

## Product Purpose

A phone-first player for the story that replaces SillyTavern's chat page on the phone. SillyTavern stays the engine (prompt assembly,
lorebooks, memory extensions, swipes, the Subscriptions plugin) in a headless tab on the PC; the player renders the reply as a visual novel:
background, character sprites with moods, the dialogue line being voiced, and controls. Success: a reply is read or heard without fighting
the UI, bad replies are judged and swiped in seconds, and nothing about the story files changes.

## Positioning

The only front end that is a true visual-novel player for this exact story: it speaks the story's own markup (`<say who>`, `<scene bg>`,
`<mood>`, `<moment>`, `<hud>`, `<peek>`), uses the story's own cast of cloned anime voices (Breeze) including Sean's sung lyrics, its own
backgrounds and sprite sets, and keeps SillyTavern underneath so everything stays reversible.

## Operating Context

- Flow per turn: the user types a direction → the engine streams the narrator's reply (3–6 s to first text on Opus, replies of 300–450
  words with 10–25 lines) → the player formats it live, prefetches voices (Breeze, ~1–3 s per line, batched), then plays it as pages.
- Replies carry: narration paragraphs, `<say who="Name">` lines, `<scene bg="slug" time="…"/>`, `<mood who type level/>`,
  `<moment who type/>`, a `<peek>` (a character's private thought) and a `<hud>` block (when / where / arc / sean / threads / mind X /
  milestone), plus `[tone:]`/`[hot]`/`[soft]` acting cues meant for the voice, not the reader.
- Swipes are frequent (comparing models, rejecting a bad generation); regenerate, continue, delete-last and profile switching are part of play.
- Assets: ST backgrounds (`/backgrounds/<file>`, slug→file map and regex aliases from VN-Scene-Backgrounds), ST expression sprites
  (`/characters/<Folder>/<emotion>.webp`, 28 emotions; Sean has outfit folders Boom Casual / Hero / Vigilante / Sleep / Gown), the
  VN-FX cast table (cast.json), Breeze TTS on port 8004 (`/tts`, `/sing`).
- Network: the player is reached at http://100.92.189.70:8010/ over Tailscale; latency is low but the PC may be busy (GPU shared with TTS).

## Capabilities and Constraints

- Engine bridge (done): state, send, swipe left/right, regenerate, stop, SSE events (generation start, stream text, message rendered/swiped).
- To build: live-formatted streaming view that hands off to page mode once voices are ready; a Read/Play toggle; background + sprites
  with moods and moments; HUD panel and peek; auto mode with voice prefetch; profile switch, continue, delete last; PWA install.
- Never run the player and a SillyTavern tab on the same chat at once. The engine never switches profiles on its own.
- Undecided: "memories that influenced this part of the reply" as a translucent pop-up (idea from the user; only if cheap).
- Undecided: whether the HUD content should be visible on the stage at all times or only in its panel.

## Brand Commitments

Name "VN Player" (working title). The story is a dark, adult anime action drama with real romance and humor; the player must feel like a
premium visual novel, not a chat app. No SillyTavern chrome. The existing cast voices, sprites and backgrounds are the art; the player frames them.

## Evidence on Hand

- Real story content: the full chat (86+ messages) via the engine; sample replies in `vn-setup/ui-shot/dry.json`.
- Real assets: 178 backgrounds, 60+ sprite folders, cast.json (25 voices, 29 directions), Breeze voices online.
- No logo, no icon set yet (PWA icon to be made). No analytics, no other users.

## Product Principles

1. The story leads; the interface recedes until it's needed, then it's one tap away.
2. Judge fast, savor slow: the whole reply is skimmable the moment it streams; the page mode is for listening.
3. Every element is driven by the story's own markup and assets; nothing decorative that the story didn't call for.
4. Reversible by construction: SillyTavern underneath, same files, same voices.
5. One-handed on a phone in low light: big tap targets, bottom-weighted controls, no horizontal scroll.

## Accessibility & Inclusion

Low-light reading: body text ≥ 17px with ≥ 4.5:1 contrast; all actions reachable by tap targets ≥ 44px; voice is an aid, never required.
