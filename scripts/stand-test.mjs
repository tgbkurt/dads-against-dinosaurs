// Flag stands without a browser: surges, where packs appear, the flag's progress and the rewards.
// Usage: npm run test:stand
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

globalThis.window = { location: { search: '?map=chinatown&dad=alex' } };
const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const load = (name) => server.ssrLoadModule(`/src/${name}.js`);
const { game } = await load('game/state');
const { MAP } = await load('level/maps/index');
const { combat, enemies, inView, resetCombat, updateCombat, STAND, SURGE } = await load('game/combat');
const { progress, choose, reroll, banish, lock } = await load('game/progress');
const { flagSeconds, resetFlags, updateFlags } = await load('game/flags');
const { dads } = await load('game/dads');
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };

resetFlags(MAP);
resetCombat();
const zones = MAP.zones.filter((z) => !z.final);
const bad = { seen: 0, close: 0, spawned: 0 };
const known = new Set();
const surges = [];
let lowest = Infinity, waiting = null;
// one step with nobody getting hurt; surge dinosaurs are removed at once, so that the flag keeps rising
const step = (clear = true) => {
  game.time += 1 / 30;
  for (const d of dads) { d.self.hp = d.stats.maxHp; d.stats.damage = 0; }
  updateCombat(1 / 30);
  updateFlags(MAP, 1 / 30);
  if (combat.surge && combat.surge !== waiting) { waiting = combat.surge; surges.push({ ...combat.surge, told: combat.surge.at - game.time }); }
  for (const e of enemies) {
    if (!e.active) { known.delete(e); continue; }
    if (e.state === 'wait' || known.has(e)) continue;
    known.add(e);
    bad.spawned++;
    if (inView(e.x, e.z, 1)) bad.seen++; // on the screen itself, without the margin spawns keep
    if (dads.some((d) => Math.hypot(e.x - d.body.position.x, e.z - d.body.position.z) < SURGE.clear - 0.5)) bad.close++;
    if (clear) { e.active = false; known.delete(e); }
  }
};
for (const e of enemies) e.active = false; // the gangs stay out of this
combat.camps.length = 0; // and so do the other waiting groups

const results = [];
for (const [i, zone] of zones.entries()) {
  game.player.position.set(zone.x, 0, zone.z);
  dads[1]?.body.position.set(zone.x + 1, 0, zone.z);
  // The dad is put here at once: hold the flag as raised for a moment, so that the walking field catches up
  // before the first surge picks its side.
  game.flags[zone.id].raised = true;
  for (let n = 0; n < 45; n++) step();
  game.flags[zone.id].raised = false;
  combat.queue.length = 0;
  const from = surges.length, began = game.time;
  for (let n = 0; n < 30 * 80 && !game.flags[zone.id].raised; n++) { game.player.position.set(zone.x, 0, zone.z); step(); }
  step();
  results.push({ raised: game.flags[zone.id].raised, seconds: game.time - began, surges: surges.slice(from), choices: progress.choices && [...progress.choices] });
  if (i === 0) check('the reward cards cannot be rerolled, locked or banished', !reroll() && !lock('aidkit') && !banish('zapper'));
  if (progress.choices) choose(progress.choices[i % 3]); // aid kit, zapper, extra card in turn
  step();
  if (i === 1) check('the zapper is running', combat.zapUntil > game.time);
  if (i === 2) check('the extra card opens another card screen', !!progress.choices && progress.choices.every((q) => !['aidkit', 'zapper', 'bonus'].includes(q)), String(progress.choices));
  progress.choices = null;
  game.choosing = false;
}
check('every flag went up', results.every((r) => r.raised));
check('a stand takes about 25 seconds', results.every((r) => r.seconds >= STAND.seconds - 0.5 && r.seconds < STAND.seconds + 20), results.map((r) => r.seconds.toFixed(0)).join(' '));
check('three surges each, announced before they come', results.every((r) => r.surges.length === 3 && r.surges.every((s) => s.told >= SURGE.warn - 0.1)), results.map((r) => r.surges.length).join(' '));
check('the first flag comes from one side at a time', results[0].surges.every((s) => s.sides.length === 1));
check('later flags come from two or three sides', results.slice(1).every((r) => r.surges.every((s) => s.sides.length >= 2)), results.map((r) => r.surges.map((s) => s.sides.length).join('')).join(' '));
check('one side of the map always stays free', surges.every((s) => s.sides.length < MAP.raids.length));
check('a raised flag offers the three rewards', results.every((r) => r.choices?.join() === 'aidkit,zapper,bonus'));
check('nothing appears in view', bad.spawned > 50 && !bad.seen, `${bad.seen} of ${bad.spawned}`);
check('nothing appears close to a dad', !bad.close, `${bad.close} of ${bad.spawned}`);

// progress: a dinosaur in the ring pauses it, leaving drains it only to the last third reached
resetFlags(MAP);
const zone = zones[0], flag = game.flags[zone.id];
flag.progress = flagSeconds(zone) * 0.5;
game.player.position.set(zone.x + 30, 0, zone.z);
for (let n = 0; n < 30 * 60; n++) { game.time += 1 / 30; updateFlags(MAP, 1 / 30); lowest = Math.min(lowest, flag.progress); }
check('away from the flag it drains, but only to the last third', Math.abs(flag.progress - flagSeconds(zone) / 3) < 0.1 && lowest > 1, flag.progress.toFixed(1));

await server.close();
process.exit(failed ? 1 : 0);
