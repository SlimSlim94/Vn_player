// 2026-10-29: the "Claude Opus 4.6 - Tight" connection profile (bridge model claude-opus-4-6@high, preset "Claude Story
// Engine - Opus 4.6"), a clone of the Opus 5.5 profile written straight into settings.json. Run it ONLY while the engine
// tab is down (the tab overwrites settings.json on its next save): Stop-Process the player, run this, let the launcher
// bring the engine back.      node tools/add-profile-opus46.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
const F = 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/data/default-user/settings.json';
const NAME = 'Claude Opus 4.6 - Tight', MODEL = 'claude-opus-4-6@high', PRESET = 'Claude Story Engine - Opus 4.6';
const raw = fs.readFileSync(F, 'utf8'); const s = JSON.parse(raw);
const cm = s.extension_settings.connectionManager; const profiles = cm.profiles || (cm.profiles = []);
if (profiles.some((p) => p.name === NAME)) { console.log('already there'); process.exit(0); }
const src = profiles.find((p) => p.name === 'Claude Opus 5.5 - Tight'); if (!src) throw new Error('no Opus 5.5 profile to clone');
fs.copyFileSync(F, F + '.pre-opus46-20261029.bak');
profiles.push({ ...src, id: crypto.randomUUID(), name: NAME, model: MODEL, preset: PRESET });
fs.writeFileSync(F, JSON.stringify(s, null, 4));
console.log(`added "${NAME}" (${MODEL}, preset "${PRESET}")`);
