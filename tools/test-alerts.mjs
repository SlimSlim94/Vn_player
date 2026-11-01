// 2026-11-01 probe: ST's toasts in a read-only engine tab reach onEvent as { type: 'toast' } (Group Utilities' harmless
// failure filtered out). node tools/test-alerts.mjs -> prints the events; nothing is saved (readonly engine).
import { Engine } from '../engine.mjs';

const got = [];
const engine = new Engine({ st: 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging', url: 'http://127.0.0.1:8000/', groupId: '1792128267185', groupName: 'Rajin Boom', readonly: true, onEvent: (ev) => { if (ev.type === 'toast') got.push(ev); } });
await engine.start();
await engine.page.evaluate(() => {
    toastr.error('Vertex AI returned an error: 429 Resource exhausted', 'API returned an error');
    toastr.warning('Got empty response from the API.');
    const e = new Error('getGroup is not defined'); e.stack = 'ReferenceError at rearrangeChat (/scripts/extensions/third-party/st-group-utils/index.js:121)';
    try { toastr.error(e, 'An Error Occurred!'); } catch { /* toastr itself chokes on an Error object, as in the real case */ }
    toastr.error('<b>Bold</b> message with <i>markup</i>', 'Text generation error');
});
await new Promise((r) => setTimeout(r, 500));
console.log(JSON.stringify(got, null, 1));
await engine.browser.close();
