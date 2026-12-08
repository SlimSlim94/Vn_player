// The story being played (2026-11-08): runs.json names each run's ST group, writer profile and lorebooks; POST /api/run switches.
// Read here once for the server and cast-dev.mjs (2026-11-10: each parsed it with its own fallback). A runs.json that will not
// parse is NOT taken for "no runs": the old fallback quietly played Run 2, filed notes into Run 2's books, and /api/run then
// wrote Run 2 alone over the file. The engine stays down with the reason on the phone until the file is fixed (it is hand-edited
// config, so it is left in place); a missing file still means the original single story, Run 2.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readState, writeState } from './state-file.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const RUNS_FILE = path.join(HERE, 'runs.json');
const DEFAULT = () => ({ active: 'run2', runs: { run2: { label: 'Run 2', group: '1792128267185', groupName: 'Rajin Boom' } } });

let runs = DEFAULT(), error = null;
try {
    const r = readState(RUNS_FILE, DEFAULT, { aside: false });
    if (r.corrupt) error = 'runs.json is unreadable: fix it, then restart the player';
    else { runs = r.data; if (r.missing) console.warn('[runs] no runs.json: playing Run 2'); }
} catch (e) { error = `${e.message}: fix it, then restart the player`; }
if (!error && !runs.runs?.[runs.active]) error = `runs.json names no run "${runs.active}" as active`;
if (error) console.error(`\n[runs] !!! ${error}\n`);

export const RUNS = runs;
export const RUNS_ERROR = error;   // set: the engine must not start (it would open some other run's chat)
export const RUN = error ? {} : { id: runs.active, ...runs.runs[runs.active] };
/** Make another run the active one (the launcher restarts the server on it). */
export function setActive(id) { if (error) throw new Error(error); writeState(RUNS_FILE, { ...runs, active: id }, 2, '\n'); }
