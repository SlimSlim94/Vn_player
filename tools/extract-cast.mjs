// Pull the voice cast out of VN-FX (REAL_VOICES, REAL_ALIASES, VOICE_ALIASES, VOICE_DIRECTION, VOICE_FEMALE) into
// cast.json so the player and VN-FX never disagree about who sounds like what.   node tools/extract-cast.mjs
import fs from 'node:fs';
const SRC = process.env.VNFX || 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/public/scripts/extensions/third-party/VN-Reaction-FX/index.js';
const src = fs.readFileSync(SRC, 'utf8');

function literal(name) {   // the `{ ... }` (or `new Set([...])`) after `const NAME = `, braces balanced, comments allowed
    const at = src.indexOf(`const ${name} = `); if (at < 0) throw new Error(`${name} not found`);
    let i = src.indexOf('=', at) + 1; while (/\s/.test(src[i])) i++;
    if (src[i] === "'" || src[i] === '"') {   // a plain string constant
        let k = i + 1; while (src[k] !== src[i]) { if (src[k] === '\\') k++; k++; }
        return new Function(`return (${src.slice(i, k + 1)})`)();
    }
    const open = src[i] === 'n' ? src.indexOf('(', i) : i; const pair = { '{': '}', '[': ']', '(': ')' };
    let depth = 0, j = open, quote = null;
    for (; j < src.length; j++) {
        const c = src[j];
        if (quote) { if (c === '\\') j++; else if (c === quote) quote = null; continue; }
        if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
        if (c === '/' && src[j + 1] === '/') { j = src.indexOf('\n', j); continue; }
        if (c === '/' && src[j + 1] === '*') { j = src.indexOf('*/', j) + 1; continue; }
        if (pair[c]) depth++;
        else if (c === '}' || c === ']' || c === ')') { depth--; if (depth === 0) break; }
    }
    return new Function(`return (${src.slice(i, j + 1)})`)();
}

const voices = literal('REAL_VOICES'), directions = literal('VOICE_DIRECTION');
// the stage roster (key -> [label, colour, names]) decides who is who, and the female list is keyed by it
const stage = fs.readFileSync(SRC.replace(/index\.js$/, 'pixel-stage.js'), 'utf8'); const rAt = stage.indexOf('const ROSTER = ');
const roster = (() => { let i = stage.indexOf('{', rAt), depth = 0, j = i, quote = null; for (; j < stage.length; j++) { const c = stage[j]; if (quote) { if (c === '\\') j++; else if (c === quote) quote = null; continue; } if (c === '"' || c === "'" || c === '`') { quote = c; continue; } if (c === '/' && stage[j + 1] === '/') { j = stage.indexOf('\n', j); continue; } if (c === '{' || c === '[') depth++; else if (c === '}' || c === ']') { depth--; if (depth === 0) break; } } return new Function(`return (${stage.slice(i, j + 1)})`)(); })();
const m = src.match(/for \(const \[a, b\] of (\[\[[\s\S]*?\]\])\) VOICE_DIRECTION\[a\] = VOICE_DIRECTION\[b\]/);
if (m) for (const [a, b] of new Function(`return (${m[1]})`)()) directions[a] = directions[b];
const cast = {
    voices, directions,
    aliases: { ...literal('VOICE_ALIASES'), ...literal('REAL_ALIASES') },
    female: [...literal('VOICE_FEMALE')],
    roster: Object.fromEntries(Object.entries(roster).map(([k, r]) => [k, Array.isArray(r) ? r[2] : (r.names || [])])),   // key -> the names that mean this character
    male: literal('REAL_MALE'),
    any: literal('VOICE_DIRECTION_ANY'),
    moods: literal('VOICE_MOOD_DIRECTION'),
    source: { file: SRC, version: (src.match(/const VERSION = '([^']+)'/) || [])[1], at: new Date().toISOString() },
};
fs.writeFileSync(new URL('../cast.json', import.meta.url), JSON.stringify(cast, null, 1));
// the outfit detector is a pure module in VN-FX (no ST imports): the player uses a verbatim copy
fs.copyFileSync(SRC.replace(/index\.js$/, 'outfits.js'), new URL('../public/outfits.mjs', import.meta.url));
console.log(`cast.json: ${Object.keys(roster).length} roster keys, ${Object.keys(voices).length} voices, ${Object.keys(directions).length} directions, from VN-FX ${cast.source.version}`);
