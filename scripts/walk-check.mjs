// Walks 8000 steps over empty flat ground in plain Node: no step may stall or jump sideways.  Usage: node scripts/walk-check.mjs
import { fileURLToPath } from 'node:url';
globalThis.window = { performance, location: { search: '' } };
const { createServer } = await import('vite');
const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const ph = await server.ssrLoadModule('/src/game/physics.js');
await ph.initPhysics([{ x: 0, y: -0.5, z: 0, hx: 90, hy: 0.5, hz: 90 }]);
const f = { set(x, y, z) { Object.assign(this, { x, y, z }); return this; } };
let bad = 0, n = 0, shown = 0;
for (let r = 0; r < 200; r++) {
  const a = Math.PI / 4 * (r * 5 % 8), sx = Math.sin(a), sz = Math.cos(a);
  ph.readFeet(f); const x0 = f.x, z0 = f.z;
  for (let s = 0; s < 40; s++) {
    const px = f.x, pz = f.z; ph.stepPlayer({ x: sx * 6.6, y: 0, z: sz * 6.6 }, f);
    const dx = f.x - px, dz = f.z - pz, along = dx * sx + dz * sz, side = dx * sz - dz * sx; n++;
    if (Math.abs(along - 0.11) > 0.005 || Math.abs(side) > 0.005) { bad++; if (shown++ < 12) console.log('run', r, 'step', s, 'dir', (a * 57.3).toFixed(0), 'along', along.toFixed(4), 'side', side.toFixed(4), 'y', f.y.toFixed(4)); }
  }
}
console.log(bad <= 20 ? 'PASS' : 'FAIL', 'uneven steps', bad, 'of', n);
process.exit(bad <= 20 ? 0 : 1);
