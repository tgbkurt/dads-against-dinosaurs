// The aiming rule, checked in plain Node: a dad fires by himself, but only at what is inside his gun's range and cone.
import { createServer } from 'vite';
import { spawn } from 'node:child_process';

if (process.argv[2] !== 'run') {
  const codes = await Promise.all(['alex', 'murat'].map((dad) => new Promise((done) => { spawn(process.execPath, [process.argv[1], 'run', dad], { stdio: 'inherit' }).on('close', done); })));
  console.log(codes.some(Boolean) ? 'failed' : 'all passed');
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const dad = process.argv[3];
globalThis.window = { location: { search: `?map=trout-lake&dad=${dad}` } };
const server = await createServer({ configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const load = (name) => server.ssrLoadModule(`/src/${name}.js`);
const { MAP } = await load('level/maps/index'), { game } = await load('game/state'), c = await load('game/combat');
const { lead, partner } = await load('game/dads'), { aimDad } = await load('game/aim'), { settings } = await load('game/settings'), { resetFlags } = await load('game/flags');
(await load('game/progress')).resetProgress(); // hands both dads their guns
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${dad}: ${name} ${detail}`); };
const rad = Math.PI / 180, { range, angle: cone } = lead.stats;

/** One motionless raptor at `deg` from where `d` looks. turns: nobody points the gun for him. */
function shootAt(d, deg, away, turns = false) {
  resetFlags(MAP);
  c.resetCombat();
  c.combat.trickleAt = Infinity;
  for (const e of c.enemies) Object.assign(e, { active: false, state: 'off' });
  const { x, z } = MAP.zones[0]; // open ground
  for (const q of [lead, partner]) { q.body.position.set(x, 0, z); q.stats.damage = q === d ? 5 : 0; }
  d.input.angle = turns ? null : 0;
  d.body.heading = 0;
  const e = Object.assign(c.spawn('raptor', x + Math.sin(deg * rad) * away, z + Math.cos(deg * rad) * away), { stun: 1e9, hp: 500 });
  let first = null;
  for (let i = 0; i < 60; i++) {
    game.time += 1 / 60;
    aimDad(d, 1 / 60);
    c.updateCombat(1 / 60);
    if (first === null && e.hp < 500) first = i / 60;
  }
  return { hit: e.hp < 500, first, turned: Math.abs(d.body.heading) / rad };
}
const hits = (deg, away) => shootAt(lead, deg, away).hit;

check('the mouse aims unless switched off', settings.manualAim === true);
check('fires inside the cone', hits(0, 5) && hits(cone - 3, 6) && hits(3 - cone, 6), `${cone} degrees to each side`);
check('does not fire outside the cone', !hits(cone + 12, 6) && !hits(-cone - 12, 6) && !hits(180, 4));
check('does not fire beyond the range', !hits(0, range + 2) && hits(0, range - 1), `${range} m`);
check('does not turn away from where the player points', shootAt(lead, 90, 5).turned < 0.1);
const auto = shootAt(lead, 170, 5, true);
check('automatic aim turns to the dinosaur and fires', auto.hit && auto.turned > 90);
const buddy = shootAt(partner, 170, 5, true);
check('the second dad turns round first, then fires', buddy.hit && buddy.turned > 90 && buddy.first > 0.04, `first hit after ${buddy.first?.toFixed(2)} s`);
await server.close();
process.exit(failed ? 1 : 0);
