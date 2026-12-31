// The boss fights of all seven maps in plain Node: phases, big moves, warnings and openings. node scripts/bosses-test.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [, self, id] = process.argv;
const MAPS = ['trout-lake', 'kitsilano', 'chinatown', 'downtown', 'gastown', 'granville', 'stanley'];

if (!id) {
  let bad = 0;
  for (const map of MAPS) bad += await new Promise((done) => spawn(process.execPath, [self, map], { stdio: 'inherit' }).on('close', (code) => done(code ? 1 : 0)));
  console.log(bad ? `${bad} maps failed` : 'all good');
  process.exit(bad ? 1 : 0);
}

globalThis.window = { location: { search: `?map=${id}&dad=alex` } };
const { createServer } = await import('vite');
const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const load = (name) => server.ssrLoadModule(`/src/${name}.js`);
const { game } = await load('game/state');
const { MAP } = await load('level/maps/index');
const C = await load('game/combat');
const { BOSSES, MOVE } = await load('game/bosses');
const { dads } = await load('game/dads');
const { resetFlags } = await load('game/flags');
const { combat, enemies, DINOS, BOSS } = C;
const [one, two] = dads;
const plan = BOSSES[BOSS], dt = 1 / 30;

let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name} ${extra}`); };

let boss;
/** A fresh fight: the other flags are up, the boss is awake, the dads stand by and cannot die. */
function fight() {
  resetFlags(MAP);
  enemies.length = 0;
  C.resetCombat();
  for (const z of MAP.zones) Object.assign(game.flags[z.id], z.final ? { locked: false } : { raised: true, locked: false });
  combat.raised = MAP.zones.length - 1;
  for (const e of enemies) if (e.gang !== 'boss') e.active = false;
  boss = enemies.find((e) => e.gang === 'boss');
  const z = C.MAP_END;
  place(one, 6, 0); place(two, -6, 0);
  combat.trickleAt = 1e9;
  run(0.5, () => { boss.hp = DINOS[BOSS].hp; });
  return z;
}
function place(d, dx, dz) {
  const spot = C.openSpot(boss.x + dx, boss.z + dz);
  d.body.position.set(spot[0], 0, spot[1]);
}
const seen = { moves: new Set(), lanes: 0, circles: 0, kinds: new Set(), hurt: 0, open: 0 };
function run(seconds, each) {
  for (let t = 0; t < seconds; t += dt) {
    game.time += dt;
    for (const d of dads) { d.self.cooldown = 1e9; d.self.hp = d.stats.maxHp; d.self.down = false; }
    for (const e of enemies) if (e !== boss) { e.active = false; }
    combat.queue.length = 0; combat.moreAt = 1e9; combat.trickleAt = 1e9; combat.jokeAt = 0;
    for (const d of dads) { d.self.nextJoke = 1e9; d.self.nextGrill = 1e9; }
    C.updateCombat(dt);
    if (boss.act) seen.moves.add(boss.act.name);
    for (const w of combat.warnings) if (w.boss) { if (w.r) seen.circles++; else seen.lanes++; if (w.kind) seen.kinds.add(w.kind); }
    if (boss.mark === 'open') seen.open++;
    if (each?.() === false) return;
  }
}

fight();
check('the boss is awake', combat.boss === boss && boss.state !== 'wait', boss.state);

// every phase, its moves in turn, the dads kept beside it
for (let phase = 1; phase <= plan.moves.length; phase++) {
  seen.moves.clear(); seen.open = 0;
  if (phase > 1) {
    boss.hp = DINOS[BOSS].hp * plan.phases[phase - 2];
    let roared = false, hpAt = 0;
    run(MOVE.roar + 0.3, () => {
      if (boss.state !== 'roar') return;
      if (!roared) { roared = true; hpAt = boss.hp; C.hit(boss, 500); check(`phase ${phase} begins with a moment without damage`, boss.hp === hpAt && !combat.strikes.length); }
    });
    check(`phase ${phase} begins with a roar`, roared && boss.phase === phase && boss.state !== 'roar', `${boss.phase} ${boss.state}`);
  }
  run(60, () => { if (boss.state === 'chase' && Math.hypot(boss.x - one.body.position.x, boss.z - one.body.position.z) > 9) { place(one, 6, 0); place(two, -6, 0); } });
  // the chase can end in the middle of a move
  const want = plan.moves[phase - 1].map((m) => (m === 'double' ? 'charge' : m));
  check(`phase ${phase} uses its moves`, want.every((m) => seen.moves.has(m) || seen.kinds.has(m)), `${[...seen.moves]} of ${want}`);
  check(`phase ${phase} leaves openings`, seen.open > 10, String(seen.open));
}

// a warning before every hit: standing still in one hurts only once it is full
fight();
let first = null, early = false, late = false;
for (const d of dads) d.self.hurtAt = -10;
run(30, () => {
  const w = combat.warnings.find((q) => q.boss);
  if (w && !first) first = w;
  if (first && game.time < first.at - dt && dads.some((d) => d.self.hurtAt > first.from + dt && boss.state === 'move')) early = true;
  if (first) for (const d of dads) if (d.self.hurtAt >= first.at - dt) late = true;
});
check('a move shows its warning first', !!first && first.at - first.from >= 0.9, first ? (first.at - first.from).toFixed(2) : 'none');
check('nothing hurts before the warning is full', !early);

// one blow cannot jump over a phase
fight();
C.hit(boss, 1e6);
check('one huge hit stops at the next phase', boss.hp > 0 && Math.abs(boss.hp - DINOS[BOSS].hp * plan.phases[0]) < 1, String(Math.round(boss.hp)));
run(MOVE.roar + 0.5);
boss.hp = 1; run(MOVE.roar + 3);
C.hit(boss, 1e6);
check('it can be killed, and its marks go with it', boss.state === 'die' && !combat.strikes.length && !combat.warnings.some((w) => w.boss));

// a hit in the opening counts double, and the gold mark says so
fight();
boss.openUntil = game.time + 2;
run(0.2);
const before = boss.hp;
C.hit(boss, 10);
check('an opening doubles damage', boss.mark === 'open' && Math.abs(before - boss.hp - 20) < 0.01, (before - boss.hp).toFixed(1));

// armour: only part of a hit gets through until he stands open
if (BOSSES[BOSS].armour) {
  fight();
  const hp = boss.hp;
  C.hit(boss, 100);
  check('his armour takes part of a hit', Math.abs(hp - boss.hp - 100 * BOSSES[BOSS].armour) < 0.01, (hp - boss.hp).toFixed(1));
}

// Spino: a charge that ends against a wall leaves him open for longer than one that only misses
if (BOSSES[BOSS].charge?.crash) {
  fight();
  boss.turn = 0; boss.nextMove = 0;
  const home = { x: boss.x, z: boss.z };
  while (C.openGround(boss.x + 0.5, boss.z)) boss.x += 0.5;
  const edge = boss.x;
  boss.x = edge - 9;
  for (const d of [one, two]) d.body.position.set(edge - 1.5, 0, boss.z);
  let crashed = false, stepped = false;
  run(5, () => {
    if (!stepped && boss.act?.name === 'charge') { stepped = true; for (const d of [one, two]) d.body.position.set(edge - 1.5, 0, boss.z + 4); }
    if (boss.act?.name === 'rest' && boss.act.after === BOSSES[BOSS].charge.crash) crashed = true;
  });
  check('he runs into walls and stands open for it', stepped && crashed, `charged ${stepped}, crashed ${crashed}`);
  Object.assign(boss, home);
}

// ...and one that starts against a wall is not made at all
if (BOSSES[BOSS].charge?.short) {
  const least = BOSSES[BOSS].charge.short;
  let shortest = Infinity, instead = 0;
  for (let n = 0; n < 8; n++) {
    fight();
    boss.phase = 3; boss.hp = 1;
    // walk him east until the wall is close, with a dad just beyond him
    const home = { x: boss.x, z: boss.z };
    while (C.openGround(boss.x + 1.5, boss.z)) boss.x += 0.5;
    boss.turn = 0; boss.nextMove = 0;
    for (const d of [one, two]) d.body.position.set(boss.x + 1, 0, boss.z + (n - 4) * 0.1);
    let began = null;
    run(1, () => { if (!began && boss.state === 'move') began = { ...boss.act }; });
    if (began?.name === 'charge') shortest = Math.min(shortest, began.len);
    if (began?.name === 'sides') instead++;
    Object.assign(boss, home);
  }
  check('against a wall he does not charge a few steps', shortest >= least && instead > 0, `shortest charge ${shortest}, tail instead ${instead}`);
}

// the two-dad moves
if (BOSS === 'msrex') {
  const { updateStrikes } = await load('game/bosses');
  const strikeNow = (w, spots) => {
    combat.warnings.push(w); combat.strikes.push({ w, type: BOSS, damage: w.kind === 'apart' ? MOVE.apart.damage : 40, tick: 0, done: false });
    dads.forEach((d, i) => { d.body.position.set(spots[i][0], 0, spots[i][1]); d.self.hp = 100; d.self.hurtAt = -10; d.self.down = false; d.skills.safeUntil = 0; });
    game.time = w.at; updateStrikes(); combat.strikes.length = 0;
    return dads.map((d) => Math.round(100 - d.self.hp));
  };
  const c = (kind, on) => ({ x: 0, z: 0, r: 4, from: game.time, at: game.time + 1, until: game.time + 1, boss: true, kind, on });
  let hurt = strikeNow(c('apart', one), [[0, 0], [20, 0]]);
  check('apart: your own circle does not hurt you', hurt[0] === 0 && hurt[1] === 0, String(hurt));
  hurt = strikeNow(c('apart', one), [[0, 0], [1, 0]]);
  check('apart: standing in the other one does', hurt[0] === 0 && hurt[1] > 0, String(hurt));
  const both = strikeNow(c('together'), [[0, 0], [1, 0]]), alone = strikeNow(c('together'), [[0, 0], [20, 0]]);
  check('together: shared it hurts far less', both[0] > 0 && both[0] * 2 < alone[0], `${both} / ${alone}`);
  two.self.down = true;
  fight();
}

console.log(failed ? `${id}: ${failed} failed` : `${id}: all passed`);
await server.close();
process.exit(failed ? 1 : 0);
