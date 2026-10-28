// Render a Fish library voice into a Breeze reference clip (wav + transcript), so a Fish voice the user likes keeps
// working after the move back to Breeze (2026-10-27: Nezu, Kirishima, Kaminari, Mirko were done this way by hand).
//   node tools/render-fish-clip.mjs <fish voice id> <clip stem> "<line to read>" [model]
// Writes <VNP_REFS>/<stem>.wav (mono 44.1k PCM like the other clips) and D:/AI/breeze-tts/refs/<stem>.txt; model defaults
// to s2.1-pro-free (free until 2026-11-30). Needs vn-player/fish.key (or FISH_API_KEY).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { apiKey } from '../fish.mjs';

const [id, stem, text, model = 's2.1-pro-free'] = process.argv.slice(2);
if (!id || !stem || !text) { console.error('usage: node tools/render-fish-clip.mjs <voice id> <stem> "<text>" [model]'); process.exit(2); }
const REFS = process.env.VNP_REFS || 'D:/AI/Chatterbox-TTS-Server/reference_audio';
const TEXTS = process.env.VNP_REF_TEXTS || 'D:/AI/breeze-tts/refs';
const key = apiKey(); if (!key) { console.error('no Fish key'); process.exit(2); }

const body = { text, reference_id: id, format: 'wav', latency: 'normal', temperature: 0.7, top_p: 0.7, prosody: { speed: 1, volume: 0, normalize_loudness: true } };
const t0 = Date.now();
const r = await fetch('https://api.fish.audio/v1/tts', { method: 'POST', headers: { Authorization: `Bearer ${key}`, model, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
if (!r.ok) { console.error(`fish ${model} ${r.status} ${(await r.text()).slice(0, 200)}`); process.exit(1); }
const raw = path.join(REFS, `${stem}.raw.wav`); fs.writeFileSync(raw, Buffer.from(await r.arrayBuffer()));
const out = path.join(REFS, `${stem}.wav`);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-ac', '1', '-ar', '44100', '-c:a', 'pcm_s16le', out]);
fs.unlinkSync(raw);
fs.writeFileSync(path.join(TEXTS, `${stem}.txt`), text + '\n');
const dur = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out]).toString().trim();
console.log(`${out} ${(fs.statSync(out).size / 1024).toFixed(0)}KB ${Number(dur).toFixed(1)}s (${((Date.now() - t0) / 1000).toFixed(1)}s, ${model}, voice ${id})`);
