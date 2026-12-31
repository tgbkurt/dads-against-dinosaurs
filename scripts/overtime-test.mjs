// Overtime at the flag, charges that hit dinosaurs, and saved best times, without a browser.
// Usage: npm run test:overtime
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

globalThis.window = { location: { search: '?map=chinatown&dad=alex' } };
const cookies = { text: '' };
globalThis.document = { get cookie() { return cookies.text; }, set cookie(v) { cookies.text = v.split(';')[0]; } };
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
// an old save, without best times
cookies.text = `dad_save=${encodeURIComponent(JSON.stringify({ points: 70, tree: { health: 1 }, counts: { home: 2 }, maps: ['chinatown'], done: ['home'], at: 1 }))}`;

const open = () => createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const server = await open();
const load = (name) => server.ssrLoadModule(`/src/${name}.js`);
const { game } = await load('game/state');
const { MAP } = await load('level/maps/index');
const C = await load('game/combat');
const { combat, enemies, spawn, stun, isSafe, resetCombat, updateCombat, overtimeOffered, startOvertime, bowl, CHARGE, OVERTIME, DINOS } = C;
const { progress, choose, reroll, banish, lock, goldenCards, stats, UPGRADES } = await load('game/progress');
const { resetFlags, updateFlags } = await load('game/flags');
const { dads, lead, partner } = await load('game/dads');
const { joinCoop, leaveCoop } = await load('game/coop');
const M = await load('game/meta');
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };

check('an old save still loads', M.meta.points === 70 && M.meta.tree.health === 1 && M.meta.counts.home === 2 && !Object.keys(M.meta.best).length);

resetFlags(MAP);
resetCombat();
const zones = MAP.zones.filter((z) => !z.final);
const clearAll = () => { for (const e of enemies) { e.active = false; e.state = 'off'; } };
const at = (d, x, z) => d.body.position.set(x, 0, z);
const DT = 1 / 30;
// one step with nobody getting hurt and no dinosaur left standing, unless asked
const step = ({ clear = true, heal = true } = {}) => {
  game.time += DT;
  for (const d of dads) { if (heal) d.self.hp = d.stats.maxHp; d.stats.damage = 0; }
  if (clear) clearAll();
  updateCombat(DT);
  updateFlags(MAP, DT);
};
const run = (seconds, o) => { for (let t = 0; t < seconds; t += DT) step(o); };
const close = () => { progress.choices = null; progress.second = null; combat.prize = null; game.choosing = false; };

/** Raises a flag with both dads on it and returns with its reward screen open. */
function raise(zone) {
  close();
  combat.overtime = null;
  combat.queue.length = 0;
  combat.surge = null;
  clearAll();
  game.flags[zone.id].raised = false;
  game.flags[zone.id].progress = 0;
  at(lead, zone.x, zone.z);
  if (partner) at(partner, zone.x + 1, zone.z);
  run(1);
  combat.queue.length = 0;
  game.flags[zone.id].progress = 1e9;
  step(); step();
  return !!progress.choices;
}

const zone = zones[0];
check('a raised flag opens the rewards and offers Overtime', raise(zone) && overtimeOffered() === zone, String(progress.choices));
check('the flag is safe before Overtime is chosen', isSafe(zone.x, zone.z));
check('taking a reward instead ends the offer', choose('zapper') && !overtimeOffered() && !startOvertime());

raise(zone);
const rerolls = lead.build.rerolls;
check('Overtime closes the cards and starts', startOvertime() && !progress.choices && !game.choosing && combat.overtime.zone === zone.id);
const surge = combat.surge, queued = combat.queue.filter((q) => q.overtime).length;
const last = combat.stand[zone.id].chunks.at(-1).length;
check('its surge is bigger than the last one by OVERTIME.more, announced', surge.overtime && surge.at - game.time > 2.4 && queued === Math.round(last * OVERTIME.more), `${queued} after ${last}`);
check('the safe zone is off during Overtime', !isSafe(zone.x, zone.z));
check('it cannot be started twice', !startOvertime());
const bitten = (run) => { const kept = combat.overtime; combat.overtime = run; Object.assign(lead.self, { hp: lead.stats.maxHp, hurtAt: -10 }); C.hurt(10, 'raptor'); combat.overtime = kept; return lead.stats.maxHp - lead.self.hp; };
check('dinosaurs hit harder during Overtime', Math.abs(bitten(combat.overtime) - bitten(null) * OVERTIME.bite) < 0.01);
run(OVERTIME.seconds - 0.5);
check('not won before 15 seconds', !!combat.overtime && !progress.choices, combat.overtime?.progress.toFixed(1));
run(1);
check('won after holding the ring', !combat.overtime && combat.overtimeResult?.won === true);
check('the safe zone is on once it is over', isSafe(zone.x, zone.z));
check('pick 1 of 2 is open, without reroll, lock or banish', progress.pick === 1 && progress.picks === 2 && progress.choices.length === 3 && !reroll() && !lock('aidkit') && !banish('zapper'), String(progress.choices));
check('Overtime is not offered again on it', !overtimeOffered());
combat.zapUntil = 0;
choose('zapper');
step();
check('pick 2 of 2 shows the other two', progress.pick === 2 && progress.choices?.length === 2 && !progress.choices.includes('zapper'), String(progress.choices));
check('the first reward took effect', combat.zapUntil > game.time);
choose('aidkit');
lead.self.hp = 10;
step({ heal: false });
check('the second one too, then no more cards', !progress.choices && lead.self.hp >= lead.stats.maxHp - 1, lead.self.hp.toFixed(0));
check('the free reroll stayed', lead.build.rerolls === rerolls);

// lost by leaving
raise(zone); startOvertime();
at(lead, zone.x + 30, zone.z);
run(OVERTIME.leave - 0.3);
check('a short step out is allowed', !!combat.overtime);
const clock = combat.overtime.progress;
check('the clock stands while he is out', clock < 0.2, clock.toFixed(1));
run(0.6);
check('lost after 2 seconds out of the ring', !combat.overtime && combat.overtimeResult.why === 'left' && !progress.choices);
check('its pack is called off, the flag stays and is safe', !combat.queue.some((q) => q.overtime) && !combat.surge && game.flags[zone.id].raised && isSafe(zone.x, zone.z));

// lost by a dad down
for (const [who, d] of [['the player', lead], ['the second dad', partner]]) {
  raise(zone); startOvertime();
  Object.assign(d.self, { down: true, downAt: game.time, revive: 0 });
  step({ heal: false });
  check(`lost when ${who} goes down`, !combat.overtime && combat.overtimeResult.why === 'down' && !progress.choices);
  Object.assign(d.self, { down: false, hp: d.stats.maxHp });
}

// a dinosaur in the ring stops the clock
raise(zone); startOvertime();
run(1);
const before = combat.overtime.progress;
clearAll(); combat.queue.length = 0;
const blocker = spawn('pachy', zone.x, zone.z);
for (let n = 0; n < 30; n++) { blocker.stun = 9; step({ clear: false }); }
check('a dinosaur in the ring stops the clock', Math.abs(combat.overtime.progress - before) < 0.1, `${before.toFixed(1)} ${combat.overtime.progress.toFixed(1)}`);
run(20);

// golden card
close(); progress.second = null;
const random = Math.random;
raise(zone); startOvertime();
const golds = goldenCards();
run(OVERTIME.seconds - 0.5);
Math.random = () => 0.05;
run(1);
Math.random = random;
const gold = progress.golden;
check('a lucky win offers a golden evolution in place of the extra card', golds.includes(gold) && progress.choices.join() === `aidkit,zapper,${gold}`, String(progress.choices));
choose(gold);
step();
check('it is his at once, and pick 2 follows', lead.build.owned[gold] === 1 && progress.choices?.join() === 'aidkit,zapper', String(progress.choices));
choose('aidkit'); step();
for (const id of Object.keys(UPGRADES)) if (UPGRADES[id].evolution) lead.build.owned[id] = 1;
check('with every evolution there is no golden card', !goldenCards().length);

// no Overtime with a side job on the way out, no job starts during it
const { world } = await load('game/world');
world.job = { kind: 'x', name: 'x', x: zone.x + 20, z: zone.z, r: 1, seconds: 99, progress: 0, until: game.time + 999, elite: null, pack: 8, packAt: 0 };
raise(zone);
world.job.packAt = 0;
check('it can be chosen with a side job running', startOvertime() && !!world.job);
combat.queue.length = 0; clearAll();
step({ clear: false });
check('no small packs during Overtime', !enemies.some((e) => e.active));
world.job = null; world.nextJob = 0;
step();
check('no new side job during Overtime', !world.job);
run(20); close();

// the last flag never offers it
check('the last flag pays no reward screen and no Overtime', (() => { close(); combat.rewardsDue = 0; combat.rewardZones.length = 0; combat.rewardZone = null; return !overtimeOffered(); })());

// co-op
joinCoop();
raise(zone);
check('co-op offers it too', overtimeOffered() === zone);
startOvertime();
at(lead, zone.x + 8, zone.z); at(partner, zone.x, zone.z);
run(3);
check('co-op: one player in the ring is enough', !!combat.overtime && combat.overtime.progress > 2);
leaveCoop();
step();
check('the run is remembered as co-op', combat.coopUsed);
run(20); close();

// ---- charges ----
clearAll(); resetFlags(MAP); close();
at(lead, 60, 60); if (partner) at(partner, 61, 60);
const charger = spawn('pachy', 0, 0);
charger.facing = 0; // towards +z
const small = spawn('compy', 0.3, 0.2), big = spawn('pachy', -0.4, 0.3), aside = spawn('raptor', 6, 0), boss = spawn('kevin', 0.2, 0.4), golden = spawn('raptor', 0.5, -0.2);
golden.elite = true; golden.hp = 500;
const kills = combat.kills, swept = new Set();
bowl(charger, CHARGE.width, swept);
bowl(charger, CHARGE.width, swept);
check('a charge knocks out a small one, for the player', small.state === 'die' && combat.kills === kills + 1);
check('a big one is hurt once, thrown aside and dazed', big.hp === DINOS.pachy.hp - 40 && big.pushX < 0 && big.stun >= 0.99, `${big.hp} ${big.pushX} ${big.stun}`);
check('a golden one is hurt but not thrown', golden.hp === 460 && !golden.pushX, `${golden.hp}`);
check('not the charger, not a boss, not one beside the lane', charger.hp === DINOS.pachy.hp && boss.hp === DINOS.kevin.hp && aside.hp === DINOS.raptor.hp);
clearAll();
const bomb = spawn('bomber', 0, 0.5); bomb.hp = 30;
const near = spawn('raptor', 0, 2.5);
combat.blasts.length = 0;
bowl(charger.active ? charger : spawn('pachy', 0, 0), CHARGE.width, new Set());
check('a bomber hit this way goes off', bomb.state === 'die' && combat.blasts.some((b) => b.kind === 'fire') && near.hp < DINOS.raptor.hp);
// a real salesman charge
clearAll();
const runner = spawn('pachy', zone.x, zone.z), inWay = spawn('raptor', zone.x, zone.z + 3);
Object.assign(runner, { state: 'charge', t: CHARGE.wind, facing: 0, swept: new Set() });
for (let n = 0; n < 20; n++) { inWay.stun = 0.5; step({ clear: false }); }
// held still by a daze, which makes every hit count for more
check('a salesman charge hits its own side once', inWay.hp === DINOS.raptor.hp - 40 * C.STATUS.dazed, `${inWay.hp}`);

// ---- best times ----
const win = (seconds, mode = 'partner', map = 'chinatown') => {
  M.meta.earned = null; M.meta.record = null;
  M.finish({ won: true, map, kills: 10, flags: 3, jobs: 0, stashes: 0, time: seconds, flagTimes: [80.4, 190, 300], mode });
  return M.meta.record;
};
let r = win(412.3);
check('a first win is a new best, with nothing before it', r.isNew && r.best === null && r.time === 412);
r = win(424);
check('a slower one is 12 s behind', !r.isNew && r.best === 412 && r.behind === 12);
r = win(400);
check('a faster one is a new best', r.isNew && r.best === 412 && M.bestTime('chinatown', 'partner').time === 400 && M.bestTime('chinatown', 'partner').flags.join() === '80,190,300');
check('alone and co-op are kept apart', win(500, 'alone').best === null && win(600, 'coop').best === null);
M.meta.earned = null; M.meta.record = null;
M.finish({ won: false, map: 'chinatown', kills: 0, flags: 0, jobs: 0, stashes: 0, time: 5, mode: 'partner' });
check('a loss saves no time', M.meta.record === null && M.bestTime('chinatown', 'partner').time === 400);
for (const map of ['trout-lake', 'kitsilano', 'downtown', 'chinatown', 'gastown', 'granville', 'stanley']) for (const mode of ['alone', 'partner', 'coop']) win(1234, mode, map);
Object.assign(M.meta.counts, { home: 999, kills: 999999, jobs: 999, stashes: 999, bursts: 99999, tour: 4 });
for (const id in M.TREE) M.meta.tree[id] = M.TREE[id].max;
M.meta.done = Object.keys(M.GOALS);
win(1234);
check('a full save fits in a cookie', cookies.text.length < 4000, `${cookies.text.length} characters`);
const again = await open();
const M2 = await again.ssrLoadModule('/src/game/meta.js');
check('and loads again', Object.keys(M2.meta.best).length === 21 && M2.bestTime('stanley', 'coop').time === 1234);
for (const id in M2.meta.tree) delete M2.meta.tree[id];
M2.meta.points = 0;
check('the next upgrade is the cheapest one that can be bought', M2.nextUpgrade().cost === 20 && M2.nextUpgrade().missing === 20);
await again.close();

// ---- the run's time ----
clearAll(); close(); resetFlags(MAP);
for (const d of dads) Object.assign(d.self, { down: false, hp: d.stats.maxHp });
M.meta.earned = null; M.meta.record = null;
at(lead, MAP.spawn[0], MAP.spawn[2]);
for (const z of MAP.zones) game.flags[z.id].raised = true;
step();
const [vx, , vz] = MAP.escape ?? MAP.spawn;
at(lead, vx, vz);
run(4);
const ended = combat.endedAt;
run(3);
check('the finishing time is frozen at the minivan', combat.won && ended > 0 && combat.endedAt === ended && game.time > ended + 2);
check('and handed to the end screen', combat.record?.time === Math.round(ended) && 'best' in combat.record, JSON.stringify(combat.record));

await server.close();
process.exit(failed ? 1 : 0);
