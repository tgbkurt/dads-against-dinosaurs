// The wave mode without a browser: the sealed plaza, dinosaurs breaking in, repairs, the ten waves.
// Usage: npm run test:waves. `node scripts/waves-test.mjs bot [runs] [alex|murat]` lets a simple bot play whole
// nights instead (SOLO=1: without the second dad); its numbers are for comparison only.
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const [, , mode, runs = '5', dad = 'alex'] = process.argv;
globalThis.window = { location: { search: `?map=art-gallery&dad=${dad}${process.env.SOLO ? '&partner=0' : ''}` } };
const open = () => createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const dt = 1 / 30;

async function night() {
  const server = await open(); // loaded afresh, so that every night starts clean
  const load = (name) => server.ssrLoadModule(`/src/${name}.js`);
  const M = {
    ...(await load('game/state')), ...(await load('level/maps/index')), ...(await load('game/combat')), ...(await load('game/waves')),
    ...(await load('game/progress')), ...(await load('game/flags')), ...(await load('game/dads')), ...(await load('game/partner')),
    ...(await load('game/aim')), ...(await load('game/skills')), ...(await load('game/input')), ...(await load('game/move')), ...(await load('config')),
  };
  M.resetFlags(M.MAP);
  M.resetCombat();
  M.game.player.position.set(...M.MAP.spawn);
  M.partner?.body.position.set(M.MAP.spawn[0] + 1.6, 0, M.MAP.spawn[2]);
  return { server, M };
}

// walks a dad straight towards a spot on the 1 m grid the dinosaurs use (the plaza has nothing in the middle)
function walkTo(M, d, x, z, speed) {
  const p = d.body.position, dx = x - p.x, dz = z - p.z, far = Math.hypot(dx, dz);
  if (far < 0.3) return;
  const step = Math.min(far, speed);
  if (M.openGround(p.x + (dx / far) * step, p.z)) p.x += (dx / far) * step;
  if (M.openGround(p.x, p.z + (dz / far) * step)) p.z += (dz / far) * step;
}

function frame(M) {
  M.game.time += dt;
  M.updateCombat(dt);
  M.updateFlags(M.MAP, dt);
}

if (mode === 'bot') {
  const results = [];
  for (let run = 0; run < Number(runs); run++) {
    const { server, M } = await night();
    const { combat, waves, barricades, enemies, progress, stats, lead, partner, game } = M;
    const p = lead.body.position, own = M.ownSide(lead);
    let leadDowns = 0, wasLead = false, warps = 0, lost = 0, downs = 0, wasDown = false, broken = new Set(), low = 1, restedAt = [];
    while (!combat.dead && !combat.won && game.time < 1200) {
      if (progress.choices) M.choose(progress.choices[Math.floor(Math.random() * progress.choices.length)]);
      const out = enemies.filter((e) => e.active && e.state !== 'die');
      const near = out.map((e) => ({ e, d: Math.hypot(e.x - p.x, e.z - p.z) })).sort((a, b) => a.d - b.d);
      let to;
      if (partner?.self.down) to = partner.body.position;
      else if (waves.state === 'rest') {
        const hurt = barricades.filter((b) => b.hp < M.SIEGE.hp && (b.side === own || b.side === 'south' || !partner)).sort((a, b) => a.hp - b.hp)[0];
        const [dx, dz] = hurt ? M.MAP.entrances[hurt.side].dir : [0, 0];
        to = hurt ? { x: hurt.x - dx * 1.3, z: hurt.z - dz * 1.3 } : { x: M.MAP.entrances[own].post[0], z: M.MAP.entrances[own].post[1] };
      } else {
        const side = waves.sides.includes(own) ? own : waves.sides.find((s) => s === 'south') ?? waves.sides[0];
        const [x, z] = M.MAP.entrances[partner ? side : near[0]?.e.side ?? side].post;
        to = { x, z };
        if (near[0] && near[0].d < 2.5) to = { x: p.x * 2 - near[0].e.x, z: p.z * 2 - near[0].e.z };
        else if (near.length && near.length < 5 && near[0].d > stats.range && !combat.queue.length) to = { x: near[0].e.x, z: near[0].e.z }; // the last stragglers
      }
      if (!combat.down) walkTo(M, lead, to.x, to.z, M.PLAYER.speed * stats.speed * dt);
      const aim = near.find((q) => q.d < stats.range + 2);
      if (aim) lead.input.angle = Math.atan2(aim.e.x - p.x, aim.e.z - p.z) + (Math.random() - 0.5) * 0.15;
      M.aimPlayer({ x: 0, z: 0, lengthSq: () => 0 }, dt);
      if (near.filter((q) => q.d < 7).length >= 4) M.press('ability');
      if (partner) {
        const { input, skills: s, self, body: { position: b } } = partner;
        M.steerPartner(partner, lead, dt);
        const back = M.leash(dt); // the game's own rule for bringing him back
        if (back) { b.set(back[0], 0, back[1]); warps++; }
        if (self.down) input.move.set(0, 0, 0);
        M.updateDash(partner);
        const pace = s.dashLeft > 0 ? M.DASH.speed * dt : M.PLAYER.speed * partner.stats.speed * input.rush * dt;
        const [mx, mz] = s.dashLeft > 0 ? [s.dashX, s.dashZ] : [input.move.x, input.move.z];
        s.dashLeft -= dt;
        if (M.openGround(b.x + mx * pace, b.z)) b.x += mx * pace;
        if (M.openGround(b.x, b.z + mz * pace)) b.z += mz * pace;
        if (!self.down) M.aimDad(partner, dt);
        if (self.down && !wasDown) downs++;
        wasDown = self.down;
      }
      frame(M);
      if (combat.down && !wasLead) leadDowns++;
      wasLead = combat.down;
      for (const b of barricades) if (b.state === 'wrecked' && !broken.has(b)) { broken.add(b); lost++; } else if (b.state !== 'wrecked') broken.delete(b);
      low = Math.min(low, combat.hp / stats.maxHp);
      if (waves.state === 'rest' && restedAt.length < waves.n) restedAt.push(Math.round(game.time));
    }
    results.push({ result: combat.won ? 'WON' : combat.dead ? 'died' : 'time up', wave: waves.n, minutes: +(game.time / 60).toFixed(1), level: progress.level, dinos: combat.kills, lowestHp: Math.round(low * 100), sectionsLost: lost, partnerDowns: downs, leadDowns, warps, partnerHurt: partner && Math.round(Object.values(partner.self.hurtBy).reduce((a, b) => a + b, 0)), clearedAt: restedAt.join(' '), hurtBy: Object.fromEntries(Object.entries(combat.hurtBy).map(([k, v]) => [k, Math.round(v)])) });
    await server.close();
  }
  console.log(`${dad}${process.env.SOLO ? ' alone' : ''}: ${results.filter((r) => r.result === 'WON').length}/${results.length} won`);
  for (const r of results) console.log(`   ${JSON.stringify(r)}`);
  process.exit(0);
}

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };
const { server, M } = await night();
const { MAP, combat, waves, barricades, enemies, progress, dads, lead, partner, game, field, index, refreshGrid, buildField, SIEGE, PLAN } = M;
const sides = Object.keys(MAP.entrances);
const reached = (side) => MAP.entrances[side].spawns.every(([x, z]) => field[index(x, z)] >= 0);
const ways = () => { refreshGrid(); buildField([lead.body.position], field); return sides.filter(reached); };

check('three ways in, four sections each', sides.length === 3 && sides.every((s) => barricades.filter((b) => b.side === s).length === 4));
check('with every barricade whole there is no way in', ways().length === 0, ways().join());
for (const side of sides) {
  const b = barricades.find((q) => q.side === side);
  b.state = 'wrecked';
  check(`a broken section opens ${side}, and only that side`, ways().join() === side, ways().join());
  b.state = 'whole';
}
refreshGrid();

if (partner) { // he stays at his post, however far the other dad is
  const [x, z] = MAP.entrances.west.post, before = partner.body.position.clone(), him = lead.body.position.clone();
  lead.body.position.set(x, 0, z);
  partner.body.position.set(MAP.entrances.east.post[0], 0, MAP.entrances.east.post[1]);
  let moved = 0;
  for (let n = 0; n < 30 * 8; n++) if (M.leash(dt)) moved++;
  check('the computer dad is not pulled back from his side', moved === 0, `${lead.body.position.distanceTo(partner.body.position).toFixed(0)} m apart`);
  lead.body.position.copy(him);
  partner.body.position.copy(before);
}

// nobody gets hurt and nobody shoots: the first wave has to break in by itself
const safe = () => { for (const d of dads) { d.self.hp = d.stats.maxHp; d.stats.damage = 0; d.stats.sandals = d.stats.grill = d.stats.joke = 0; } };
const told = combat.surge;
check('the first wave is told in advance', waves.n === 0 && told?.n === 1 && told.sides.length === 1 && told.at > game.time);
let firstHit = null, firstGap = null, inside = null;
for (let n = 0; n < 30 * 90 && inside === null; n++) {
  safe();
  frame(M);
  if (firstHit === null && barricades.some((b) => b.hp < SIEGE.hp)) firstHit = game.time;
  if (firstGap === null && barricades.some((b) => b.state === 'wrecked')) firstGap = game.time;
  if (enemies.some((e) => e.active && Math.abs(e.x) < 13 && e.z > -13 && e.z < 8)) inside = game.time;
}
check('they stop at the barricade and break it', firstHit !== null && firstGap !== null && firstGap > firstHit, `first blow ${firstHit?.toFixed(0)} s, first section down ${firstGap?.toFixed(0)} s`);
check('a broken one lets them through', inside !== null && firstGap !== null && inside >= firstGap, `in the plaza at ${inside?.toFixed(0)} s`);

// wave 1 ends: a rest, a card, and repairs
const clearOut = () => { for (const e of enemies) e.active = false; waves.queue.length = 0; };
const levelBefore = progress.level;
clearOut();
frame(M);
check('a beaten wave starts a rest', waves.state === 'rest' && Math.abs(waves.at - game.time - SIEGE.rest) < 1, `${(waves.at - game.time).toFixed(1)} s`);
check('the next wave is told at once', combat.surge?.n === 2);
for (let n = 0; n < 60 && !progress.choices; n++) { safe(); frame(M); }
check('the rest brings an upgrade', !!progress.choices && progress.level > levelBefore);
while (progress.choices) M.choose(progress.choices[0]);
const broken = barricades.find((b) => b.state === 'wrecked');
const [bx, bz] = MAP.entrances[broken.side].dir;
lead.body.position.set(broken.x - bx * 1.3, 0, broken.z - bz * 1.3);
partner?.body.position.set(0, 0, -2);
let mended = null;
const began = game.time;
for (let n = 0; n < 30 * 12 && mended === null; n++) { safe(); frame(M); if (broken.state === 'whole') mended = game.time - began; }
check('standing by a broken section rebuilds it', mended !== null && mended >= SIEGE.rebuild - 0.1, `${mended?.toFixed(1)} s`);
check('and it closes the way again', barricades.every((b) => b.side !== broken.side || b.state !== 'wrecked') ? !ways().includes(broken.side) : true);

// the other nine
const seen = { bosses: new Set(), sides: [], waves: 1 };
for (let n = 0; n < 30 * 600 && !combat.won; n++) {
  safe();
  while (progress.choices) M.choose(progress.choices[0]);
  frame(M);
  if (waves.n > seen.waves) { seen.waves = waves.n; seen.sides.push(waves.sides.join('+')); }
  for (const e of enemies) if (e.active && M.DINOS[e.type].boss) seen.bosses.add(`${waves.n}:${e.type}`);
  // each wave is wiped out once all of it has arrived
  if (waves.state === 'fight' && (waves.queue.every((q) => ['bomber', 'caller', 'pachy'].includes(q.type)) || enemies.filter((e) => e.active).length >= 30)) for (const e of enemies) if (e.active && e.state !== 'die') { e.active = false; }
}
check('ten waves, then the night is won', combat.won && waves.n === PLAN.length, `wave ${waves.n}, ${((game.time) / 60).toFixed(1)} min with instant kills`);
check('Kevin comes in wave 5 and Doug in wave 10', seen.bosses.has('5:kevin') && seen.bosses.has('10:doug') && seen.bosses.size === 2, [...seen.bosses].join());
check('later waves come from more than one side', seen.sides.some((s) => s.split('+').length === 2) && seen.sides.some((s) => s.split('+').length === 3), seen.sides.join(', '));

await server.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
