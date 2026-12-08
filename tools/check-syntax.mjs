// Syntax check of every server module and every browser module (node --check), so a typo shows up before a restart.
//   npm run check
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const files = [
    ...fs.readdirSync(root).filter((f) => /\.(m?js)$/.test(f)).map((f) => path.join(root, f)),
    ...fs.readdirSync(path.join(root, 'public')).filter((f) => /\.(m?js)$/.test(f)).map((f) => path.join(root, 'public', f)),
];
let bad = 0;
for (const f of files) {
    const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    if (r.status !== 0) { bad++; console.log(`FAIL ${path.relative(root, f)}\n${(r.stderr || '').trim()}\n`); }
}
console.log(`${files.length - bad} / ${files.length} files OK`);
process.exit(bad ? 1 : 0);
