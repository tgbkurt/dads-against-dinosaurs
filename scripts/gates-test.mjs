// Barricades, roadblocks that change per run, and stashes, without a browser.  Usage: npm run test:gates
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

globalThis.window = { location: { search: '?map=downtown&dad=alex' } };
const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const load = (name) => server.ssrLoadModule(`/src/${name}.js`);
const { game } = await load('game/state');
const { MAP } = await load('level/maps/index');
const { combat, enemies, reachable, resetCombat, updateCombat } = await load('game/combat');
const { progress } = await load('game/progress');
const { resetFlags, updateFlags } = await load('game/flags');
const { gates, rewards } = await load('game/gates');
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };
const step = (n = 1) => { for (let i = 0; i < n; i++) { game.time += 1 / 30; updateCombat(1 / 30); updateFlags(MAP, 1 / 30); combat.hp = 100; if (progress.choices) { progress.choices = null; game.choosing = false; } } };
const start = () => { for (const e of enemies) e.active = false; enemies.length = 0; resetFlags(MAP); resetCombat(); game.player.position.set(...MAP.spawn); step(); };

const shut = new Set();
for (let i = 0; i < 40; i++) {
  resetFlags(MAP);
  for (const group of new Set(gates.filter((g) => g.group).map((g) => g.group))) {
    const closed = gates.filter((g) => g.group === group && !g.open);
    if (closed.length !== 1) failed++;
    shut.add(closed[0].id);
  }
}
check('one roadblock per group, a different one from run to run', !failed && shut.size > 1, [...shut].join(' '));

start();
combat.trickleAt = Infinity;
const order = MAP.zones.map((z) => z.id);
check('every flag gate is closed at the start', gates.filter((g) => g.opens).every((g) => !g.open));
for (const id of order) {
  const zone = MAP.zones.find((z) => z.id === id);
  check(`${id}: can be reached when its turn comes`, reachable(zone.x, zone.z, 9999));
  game.flags[id].raised = true;
  if (id !== order.at(-1)) step(12);
  check(`${id}: opens its barricades`, gates.filter((g) => g.opens === id).every((g) => g.open || id === order.at(-1)));
}
for (const r of rewards) {
  game.player.position.set(r.x, 0, r.z);
  const guards = enemies.filter((e) => e.gang === r.gang && e.active);
  if (r.gang !== null) {
    step(40);
    check(`${r.id}: closed while guards live`, !r.taken && r.guarded, `${guards.length} guards`);
    for (const e of guards) e.active = false;
  }
  const before = progress.rerolls;
  step(40);
  check(`${r.id}: pays`, r.taken && progress.rerolls === before + 1);
}
await server.close();
process.exit(failed ? 1 : 0);
