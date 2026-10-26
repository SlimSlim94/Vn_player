// Relay a localhost-only page to the LAN/Tailscale interface.   node tools/tcp-relay.mjs <listenPort> <targetPort>
import net from 'node:net';
const [lp, tp] = process.argv.slice(2).map(Number);
net.createServer((c) => { const t = net.connect(tp, '127.0.0.1'); c.pipe(t); t.pipe(c); c.on('error', () => t.destroy()); t.on('error', () => c.destroy()); }).listen(lp, '0.0.0.0', () => console.log(`relay 0.0.0.0:${lp} -> 127.0.0.1:${tp}`));
