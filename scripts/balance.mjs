// Difficulty check: a simple bot plays every map at high speed and prints the results.
// Usage: npm run balance -- [runs=10]. The bot is not a person; use the numbers for comparison only.
// SOLO=1 plays without the second dad; OVERTIME=1 takes Overtime every time it is offered (otherwise never).
// Runs the game's logic files directly in Node, without a browser; each dad+map is its own process.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [, self, runs = '10', dad, id] = process.argv;

if (!dad) {
  const jobs = ['alex', 'murat'].flatMap((d) => ['trout-lake', 'kitsilano', 'chinatown', 'downtown', 'gastown', 'granville', 'stanley'].map((m) => [d, m]));
  await Promise.all(jobs.map(([d, m]) => new Promise((done) => {
    let out = '';
    const child = spawn(process.execPath, [self, runs, d, m], { stdio: ['ignore', 'pipe', 'inherit'] });
    child.stdout.on('data', (b) => { out += b; });
    child.on('close', () => { process.stdout.write(out); done(); });
  })));
  process.exit(0);
}

globalThis.window = { location: { search: `?map=${id}&dad=${dad}${process.env.SOLO ? '&partner=0' : ''}` } };
const { createServer } = await import('vite');

async function play() {
  // modules are loaded afresh so that every run starts clean
  const server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
  });
  const load = (name) => server.ssrLoadModule(`/src/${name}.js`);
  const { game } = await load('game/state');
  const { MAP } = await load('level/maps/index');
  if (process.env.BIG) MAP.big = true; // tries the heavy dinosaurs on an ordinary map
  const { combat, DINOS, enemies, resetCombat, updateCombat, startOvertime } = await load('game/combat');
  const { stats, progress, pickups, choose, UPGRADES } = await load('game/progress');
  const { world, footing } = await load('game/world');
  const { gates, rewards } = await load('game/gates');
  const { resetFlags, updateFlags } = await load('game/flags');
  const { aimDad, aimPlayer } = await load('game/aim');
  const { lead, partner } = await load('game/dads');
  const { steerPartner } = await load('game/partner');
  const { DASH, updateDash } = await load('game/skills');
  const { openSpot } = await load('game/combat');
  const { leash } = await load('game/move');
  const { press } = await load('game/input');
  const { PLAYER } = await load('config');
  if (!MAP.zones.some((z) => z.final)) MAP.zones.at(-1).final = true; // unfinished map: treat its last flag as the boss flag
  resetFlags(MAP);
  resetCombat();
  const p = game.player.position.set(...MAP.spawn);
  const b = partner?.body.position.set(MAP.spawn[0] + 1, 0, MAP.spawn[2]);
  const duo = { downs: 0, leadDowns: 0, warps: 0, far: 0, frames: 0, was: false, wasLead: false };

  const { HALF } = await load('level/maps/builder'); // half the map's width: 70, more on a big one
  const dt = 1 / 30, S = 0.5, N = HALF * 4 + 1;
  const walls = MAP.colliders.slice(1);
  const free = new Uint8Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = i * S - HALF, z = j * S - HALF;
    free[i * N + j] = !walls.some((c) => c.y - c.hy < 1.6 && (c.r !== undefined ? Math.hypot(x - c.x, z - c.z) < c.r + 0.4 : Math.abs(x - c.x) < c.hx + 0.4 && Math.abs(z - c.z) < c.hz + 0.4));
  }
  const open = free.slice();
  const block = () => {
    free.set(open);
    for (const g of gates) if (!g.open) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (Math.abs(i * S - HALF - g.x) < g.w / 2 + 0.4 && Math.abs(j * S - HALF - g.z) < g.d / 2 + 0.4) free[i * N + j] = 0;
    return gates.filter((g) => g.open).length;
  };
  let opened = block();
  const cell = (x, z) => Math.round((x + HALF) / S) * N + Math.round((z + HALF) / S);
  const path = (tx, tz) => { // distance field to the target
    const f = new Int32Array(N * N).fill(-1), q = [cell(tx, tz)];
    f[q[0]] = 0;
    for (let h = 0; h < q.length; h++) for (const d of [N, -N, 1, -1]) { const n = q[h] + d; if (free[n] && f[n] < 0) { f[n] = f[q[h]] + 1; q.push(n); } }
    return f;
  };
  // Aims like a person with a mouse: picks somebody about three times a second, swings over in about a quarter of a
// second and is a few degrees off. AUTO=1 lets the dad pick his own targets instead.
const hand = { angle: 0, at: 0, off: 0, e: null };
function pointGun(near, dir, dt) {
  if (process.env.AUTO) return;
  if (game.time >= hand.at || hand.at - game.time > 1 || !hand.e?.active || hand.e.state === 'die') {
    hand.at = game.time + 0.3;
    hand.off = (Math.random() - 0.5) * 0.2;
    const sleeping = () => enemies.find((e) => e.active && e.state === 'wait' && Math.hypot(e.x - p.x, e.z - p.z) < stats.range);
    hand.e = near.length && near[0].d < stats.range + 3 ? near[0].e : sleeping() ?? null;
  }
  const want = hand.e ? Math.atan2(hand.e.x - p.x, hand.e.z - p.z) + hand.off : dir.x || dir.z ? Math.atan2(dir.x, dir.z) : hand.angle;
  hand.angle += Math.atan2(Math.sin(want - hand.angle), Math.cos(want - hand.angle)) * (1 - Math.exp(-dt / 0.09));
  lead.input.angle = hand.angle;
}
const van = { id: 'van', x: (MAP.escape ?? MAP.spawn)[0], z: (MAP.escape ?? MAP.spawn)[2] };
  const paths = () => Object.fromEntries([...MAP.zones, van].map((z) => [z.id, path(z.x, z.z)]));
  let fields = paths(), toStash = {};
  const stashPath = (r) => (toStash[r.id] ??= path(r.x, r.z));
  const onMark = (w, q) => {
    if (w.r !== undefined) return Math.hypot(q.x - w.x, q.z - w.z) < w.r + 0.5;
    const ox = q.x - w.x, oz = q.z - w.z, along = ox * Math.sin(w.angle) + oz * Math.cos(w.angle);
    return along > -0.5 && along < w.len + 0.5 && Math.abs(ox * Math.cos(w.angle) - oz * Math.sin(w.angle)) < w.width + 0.5;
  };
  const dir = { x: 0, z: 0, lengthSq() { return this.x ** 2 + this.z ** 2; } };
  const flagTimes = [];
  const overtime = { tried: 0, won: 0, last: null };
  let fleeUntil = 0, low = 100, stuck = 0; // stuck: frames spent against a wall while fleeing
  while (!combat.dead && !combat.won && game.time < 900) {
    if (progress.choices) {
      if (process.env.OVERTIME && startOvertime()) overtime.tried++;
      else choose(progress.choices[Math.floor(Math.random() * progress.choices.length)]);
    }
    game.time += dt;
    if (gates.filter((g) => g.open).length !== opened) { opened = block(); fields = paths(); toStash = {}; }
    const near = enemies.filter((e) => e.active && e.state !== 'die' && e.state !== 'wait').map((e) => ({ e, d: Math.hypot(e.x - p.x, e.z - p.z) })).sort((a, b) => a.d - b.d);
    const safe = combat.hp < stats.maxHp * 0.5 && !near.length && MAP.zones.find((z) => game.flags[z.id].raised); // rests in a safe zone when low on health
    const stash = rewards.find((r) => !r.taken && !near.length && stashPath(r)[cell(p.x, p.z)] >= 0 && Math.hypot(r.x - p.x, r.z - p.z) < 26);
    const held = combat.overtime && MAP.zones.find((z) => z.id === combat.overtime.zone);
    const zone = held || (partner?.self.down && { id: 'partner', x: b.x, z: b.z }) || safe || stash || (combat.escape && van) || (MAP.zones.find((z) => !z.final && !game.flags[z.id].raised && fields[z.id][cell(p.x, p.z)] >= 0) ?? MAP.zones.find((z) => z.final));
    dir.x = 0; dir.z = 0;
    const close = near.filter((q) => q.d < 2.6);
    const boss = near.find((q) => q.e === combat.boss);
    const dodge = boss && boss.e.state === 'attack' && !boss.e.struck && boss.e.t > 0.25 && boss.d < DINOS[boss.e.type].range + 0.8; // 0.25 s human reaction
    if (close.length >= 3 && game.time > fleeUntil + 0.5) fleeUntil = game.time + 0.9;
    const mark = combat.warnings.find((w) => (w.boss || w.lunge) && game.time - w.from > 0.3 && w.kind !== 'together' && !(w.kind === 'apart' && w.on === lead) && onMark(w, p));
    const meet = combat.warnings.find((w) => w.kind === 'together' && game.time - w.from > 0.3);
    if (mark) {
      if (mark.r !== undefined) { dir.x = p.x - mark.x || 0.1; dir.z = p.z - mark.z; }
      else { const side = (p.x - mark.x) * Math.cos(mark.angle) - (p.z - mark.z) * Math.sin(mark.angle) >= 0 ? 1 : -1; dir.x = Math.cos(mark.angle) * side; dir.z = -Math.sin(mark.angle) * side; }
      if (mark.at - game.time < 0.3 && mark.at > game.time) press('dash');
    }
    else if (meet && Math.hypot(meet.x - p.x, meet.z - p.z) > 1) { dir.x = meet.x - p.x; dir.z = meet.z - p.z; }
    else if (dodge) { dir.x = p.x - boss.e.x; dir.z = p.z - boss.e.z; }
    else if (held && Math.hypot(held.x - p.x, held.z - p.z) > held.r - 0.6) { dir.x = held.x - p.x; dir.z = held.z - p.z; } // stays in the ring
    else if (game.time < fleeUntil && near.length) {
      for (const q of near.slice(0, 8)) { dir.x += (p.x - q.e.x) / q.d ** 2; dir.z += (p.z - q.e.z) / q.d ** 2; }
      dir.x += (zone.x - p.x) * 0.02; dir.z += (zone.z - p.z) * 0.02;
    } else {
      const cap = pickups.find((q) => game.time - q.born < 12 && Math.hypot(q.x - p.x, q.z - p.z) < 9 && free[cell(q.x, q.z)]);
      const f = zone === stash ? stashPath(stash) : zone.id === 'partner' ? path(b.x, b.z) : fields[zone.id], here = cell(p.x, p.z);
      if (cap && !near.length) { dir.x = cap.x - p.x; dir.z = cap.z - p.z; }
      else if (Math.hypot(zone.x - p.x, zone.z - p.z) > 1) {
        let best = Infinity;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { // to the centre of the next cell, never across a corner
          const n = here + i * N + j, v = f[n];
          if (v < 0 || v >= best || !free[here + i * N] || !free[here + j]) continue;
          best = v; dir.x = Math.floor(n / N) * S - HALF - p.x; dir.z = (n % N) * S - HALF - p.z;
        }
      }
    }
    const len = Math.hypot(dir.x, dir.z) || 1;
    dir.x /= len; dir.z /= len;
    if (combat.down) dir.x = dir.z = 0;
    const v = PLAYER.speed * stats.speed * footing(p.x, p.z) * dt;
    if (free[cell(p.x + dir.x * v, p.z)]) p.x += dir.x * v;
    if (free[cell(p.x, p.z + dir.z * v)]) p.z += dir.z * v;
    if (game.time < fleeUntil && near.length && !free[cell(p.x + dir.x * 0.4, p.z + dir.z * 0.4)]) stuck++;
    if (near.filter((q) => q.d < 7).length >= 4) press('ability');
    game.player.velocity.set(dir.x * PLAYER.speed, 0, dir.z * PLAYER.speed);
    pointGun(near, dir, dt);
    aimPlayer(dir, dt);
    if (partner) { // the same rules as in game/move.js, on the bot's own grid
      const { input, skills: s, self } = partner;
      steerPartner(partner, lead, dt);
      const spot = leash(dt);
      if (spot) { b.set(spot[0], 0, spot[1]); duo.warps++; }
      if (self.down) input.move.set(0, 0, 0);
      updateDash(partner);
      const pace = s.dashLeft > 0 ? DASH.speed * dt : PLAYER.speed * partner.stats.speed * input.rush * footing(b.x, b.z) * dt;
      const [mx, mz] = s.dashLeft > 0 ? [s.dashX, s.dashZ] : [input.move.x, input.move.z];
      s.dashLeft -= dt;
      if (free[cell(b.x + mx * pace, b.z)]) b.x += mx * pace;
      if (free[cell(b.x, b.z + mz * pace)]) b.z += mz * pace;
      if (!self.down) aimDad(partner, dt);
      duo.frames++;
      if (Math.hypot(b.x - p.x, b.z - p.z) > 8) duo.far++;
      if (self.down && !duo.was) duo.downs++;
      if (combat.down && !duo.wasLead) duo.leadDowns++;
      duo.was = self.down; duo.wasLead = combat.down;
    }
    updateCombat(dt);
    updateFlags(MAP, dt);
    if (combat.overtimeResult && combat.overtimeResult !== overtime.last) { overtime.last = combat.overtimeResult; if (overtime.last.won) overtime.won++; }
    low = Math.min(low, (combat.hp / stats.maxHp) * 100);
    if (combat.raised > flagTimes.length) flagTimes.push(Math.round(game.time));
  }
  await server.close();
  return { result: combat.won ? 'WON' : combat.dead ? 'died' : 'time up', minutes: +(game.time / 60).toFixed(1), escape: combat.escape ? Math.round(game.time - combat.escape.since) : '-', ...(partner && { partnerDowns: duo.downs, leadDowns: duo.leadDowns, warps: duo.warps, farPct: Math.round((duo.far / duo.frames) * 100), partnerCards: Object.values(partner.build.owned).reduce((a, c) => a + c, 0), partnerRole: partner.build.subclass }), overtime: `${overtime.won}/${overtime.tried}`, jobs: world.done, stashes: rewards.filter((r) => r.taken).length, evolved: Object.keys(progress.owned).filter((q) => UPGRADES[q].evolution).join(' '), level: progress.level, dinos: combat.kills, lowestHp: Math.round(low), flags: flagTimes.join(' '), stuckPct: Math.round((stuck / game.time / 30) * 100), hurtBy: combat.hurtBy, bossHp: combat.boss ? Math.max(0, Math.round(combat.boss.hp)) : '-' };
}

const list = [];
for (let i = 0; i < Number(runs); i++) list.push(await play());
console.log(`${dad} ${id}: ${list.filter((r) => r.result === 'WON').length}/${list.length} won`);
for (const r of list) console.log(`   ${JSON.stringify(r)}`);
process.exit(0);
