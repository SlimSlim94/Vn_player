# VN Player

A phone-first player for the MHA visual-novel story. SillyTavern stays the engine: `server.js` drives a headless SillyTavern tab (`engine.mjs`, Playwright) and serves the phone UI in `public/` on port 8010. Voices are rendered on the PC through Breeze TTS (port 8004) by `voices.mjs` and cached in `voices/`.

## Run

- Start with `Start-VN-Player.bat` (it waits for SillyTavern, then restarts the server whenever it exits).
- Restart the server: end the process listening on 8010; the launcher brings it back in about 20 seconds.
- Never open the same chat in a SillyTavern browser tab while the player runs: two tabs on one chat overwrite each other.
- The active story is chosen in `runs.json` (Player sheet, "Which run").

## Check

| Command | What it does |
|---|---|
| `npm run check` | Syntax check of every server and browser module. |
| `npm run smoke` | Read-only phone test of the running player: loads, no errors, header clock, Back closes sheets, log markup. |
| `npm run shots` | Phone screenshots of every player state into `.impeccable/review/`. |

The other scripts in `tools/` are one-off patches, probes and A/B tests kept for reference.

## Files

| Path | Role |
|---|---|
| `server.js` | HTTP API, event stream, static files, voice and push jobs. |
| `engine.mjs` | Everything done inside the SillyTavern tab (send, takes, edits, lore, memory). |
| `voices.mjs`, `sing.mjs`, `fish.mjs` | Voice rendering, sung lines, the optional Fish provider. |
| `cast-dev.mjs`, `sprite-pool.mjs`, `push.mjs` | Cast development notes, generic sprites for walk-ons, Web Push. |
| `runs.mjs`, `state-file.mjs` | `runs.json` read once for everyone; safe reads and atomic writes of the state files (a file that won't parse is set aside as `.corrupt-<time>`, never silently replaced). |
| `public/app.js` | The player core: stage, script, playback, sheets. `window.vnp` is its API for the add-ons. |
| `public/parse.mjs` | Reply markup to pages; shared by the phone and the server so voice cache keys agree. |
| `public/extras.mjs`, `public/dock.mjs`, `public/overlay.mjs` | Add-ons: extra sheets, the dock, the effects overlay. |
| `public/style.css`, `dock.css`, `bunko.css`, `extras.css` | Styles, in load order; `extras.css` is appended last at runtime. `bunko.css` is the current skin. |
| `DESIGN.md`, `PRODUCT.md` | Design system, engine contract and history. |

## State that is not in git

`cast-dev.json`, `pool-assigned.json`, `sprite-assigned.json`, `speaker-hints.json`, `fish-voices.json`, `push.json` (the Web Push keys), `tts-provider.txt`, `certs/`, `fish.key` and `voices/` are local state and are gitignored. Back them up with the folder; losing `push.json` means every phone has to turn notifications on again.

Backups made by patch scripts live in `_bak/`, outside `public/`, so the server never serves them.
