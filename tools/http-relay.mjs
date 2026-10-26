// Relay a localhost-only page to the Tailscale interface, rewriting Host so the page accepts it.
//   node tools/http-relay.mjs <listenPort> <targetPort>
import http from 'node:http';
const [lp, tp] = process.argv.slice(2).map(Number);
http.createServer((req, res) => {
    const headers = { ...req.headers, host: `127.0.0.1:${tp}`, origin: `http://127.0.0.1:${tp}` };
    if (headers.referer) headers.referer = headers.referer.replace(/^http:\/\/[^/]+/, `http://127.0.0.1:${tp}`);
    const up = http.request({ host: '127.0.0.1', port: tp, method: req.method, path: req.url, headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    up.on('error', () => { res.writeHead(502); res.end('relay: upstream down'); });
    req.pipe(up);
}).listen(lp, '0.0.0.0', () => console.log(`http relay 0.0.0.0:${lp} -> 127.0.0.1:${tp}`));
