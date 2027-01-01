// What the map itself does: hazards along the route and side jobs away from it.
import { count } from './meta.js';
import { dads, distanceTo, nearestPlayer, players } from './dads.js';
import { MAP } from '../level/maps/index.js';
import { game } from './state.js';
import { drop, pickups, progress } from './progress.js';
import { around, chill, combat, DINOS, HITBOX, hurt, ignite, isSafe, openSpot, reachable, say, spawn, spawnPack, hit, stun } from './combat.js';

// One hazard per neighbourhood. They hurt dinosaurs far more than the dad, so luring a pack over one pays off.
// every: seconds between two eruptions; warn: seconds the circle on the ground fills before it goes off
export const HAZARDS = {
  'trout-lake': { kind: 'mud', name: 'Deep mud', r: 2.6, slow: 0.55 }, // no eruption: slows whoever walks through
  'trout-lake-big': { kind: 'mud', name: 'Deep mud', r: 2.6, slow: 0.55 },
  kitsilano: { kind: 'water', name: 'Burst water main', r: 2.3, every: 7, warn: 1.3, hurt: 6, damage: 30, touch: (e) => chill(e, 3) },
  downtown: { kind: 'steam', name: 'Steam vent', r: 2.2, every: 6.5, warn: 1.2, hurt: 8, damage: 40, touch: (e) => stun(e, 1.2) },
  chinatown: { kind: 'fire', name: 'Firecracker crate', r: 2.4, every: 7.5, warn: 1.3, hurt: 8, damage: 34, touch: ignite },
  // the three newer maps reuse these kinds
  gastown: { kind: 'steam', name: 'Steam vent', r: 2.2, every: 6.5, warn: 1.2, hurt: 8, damage: 40, touch: (e) => stun(e, 1.2) },
  granville: { kind: 'water', name: 'Burst water main', r: 2.3, every: 7, warn: 1.3, hurt: 6, damage: 30, touch: (e) => chill(e, 3) },
  stanley: { kind: 'mud', name: 'Deep mud', r: 2.6, slow: 0.55 },
};
export const hazard = HAZARDS[MAP?.id];
export const vents = []; // {x, z, next, struck}
const SPACING = 17, NEAR = 24; // metres between two of them along the route; only those near the dad go off

// Side jobs: optional, on a timer, somewhere off the route. One at a time.
export const JOBS = {
  first: 28, every: 34, time: 45, near: 16, far: 34,
  kinds: {
    cooler: { name: 'Forgotten cooler', task: 'Grab the cooler', r: 2.2, seconds: 1.2 },
    alarm: { name: 'Car alarm', task: 'Shut off the alarm before it wakes everyone', r: 2.8, seconds: 4, pack: 7 },
    elite: { name: 'Regional manager', task: 'Fire the regional manager', r: 0, seconds: 0 },
  },
};
// The elite is an ordinary dinosaur made bigger, tougher and golden.
export const ELITE = { hp: 6, scale: 1.45, damage: 1.5, xp: 25 };
export const world = { job: null, nextJob: JOBS.first, done: 0, order: [] };

export function resetWorld() {
  vents.length = 0;
  Object.assign(world, { job: null, nextJob: JOBS.first, done: 0, order: Object.keys(JOBS.kinds).sort(() => Math.random() - 0.5) });
  if (!hazard) return;
  let left = SPACING; // the first one is not right at the start
  // a map without a drawn route: from the start past every flag
  const routes = MAP.paths.length ? MAP.paths : [{ points: [[MAP.spawn[0], MAP.spawn[2]], ...MAP.zones.map((q) => [q.x, q.z])] }];
  for (const { points } of routes.slice(0, 1)) {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i], len = Math.hypot(bx - ax, bz - az);
      for (; left < len; left += SPACING) {
        const k = left / len, side = vents.length % 2 ? 1.6 : -1.6;
        const spot = openSpot(ax + (bx - ax) * k - ((bz - az) / len) * side, az + (bz - az) * k + ((bx - ax) / len) * side);
        if (!spot) continue;
        const [x, z] = spot;
        const clearOf = (q, d) => Math.hypot(q.x - x, q.z - z) > d;
        if (MAP.zones.every((q) => clearOf(q, q.r + hazard.r + 1)) && vents.every((q) => clearOf(q, SPACING * 0.6)) && Math.hypot(MAP.spawn[0] - x, MAP.spawn[2] - z) > 9) vents.push({ x, z, next: 3 + Math.random() * 5, struck: true });
      }
      left -= len;
    }
  }
}

/** How fast something at this spot can walk: 1, or less in the mud. */
export const footing = (x, z) => (hazard?.slow && vents.some((v) => Math.hypot(v.x - x, v.z - z) < hazard.r) ? hazard.slow : 1);

function updateVents(px, pz) {
  if (!hazard?.every) return;
  for (const v of vents) {
    if (!v.struck && game.time >= v.next) {
      v.struck = true;
      v.next = game.time + hazard.every * (0.8 + Math.random() * 0.4);
      combat.blasts.push({ x: v.x, z: v.z, r: hazard.r, at: game.time, kind: hazard.kind });
      for (const d of dads) if (distanceTo(d, v.x, v.z) < hazard.r + HITBOX) hurt(hazard.hurt, 'hazard', d);
      around(v.x, v.z, hazard.r, (e) => { if (e.state === 'wait') return; hit(e, hazard.damage, 0.8); hazard.touch(e); }); // a waiting group is left waiting
    } else if (v.struck && game.time >= v.next) {
      if (Math.hypot(px - v.x, pz - v.z) > NEAR) { v.next = game.time + 1; continue; }
      v.struck = false;
      v.next = game.time + hazard.warn;
      combat.warnings.push({ x: v.x, z: v.z, r: hazard.r, from: game.time, until: v.next, by: null });
    }
  }
}

function reward({ x, z }) {
  world.done++;
  count('jobs');
  for (const d of players()) d.build.rerolls++;
  for (let i = 0; i < 5; i++) drop('cap', x, z, 3 + progress.level);
  drop('sandwich', x, z, 30);
  for (const p of pickups.slice(-6)) p.pull = 1;
  say('Job done! One more reroll', 2.5);
}

function startJob(px, pz) {
  for (let n = 0; n < 24; n++) {
    const a = Math.random() * Math.PI * 2, d = JOBS.near + Math.random() * (JOBS.far - JOBS.near);
    const spot = openSpot(px + Math.sin(a) * d, pz + Math.cos(a) * d);
    const off = spot && Math.hypot(spot[0] - px, spot[1] - pz); // the nearest free spot can lie elsewhere, for example across the lake
    if (!spot || off < JOBS.near || off > JOBS.far + 2 || !reachable(...spot, d * 1.7) || isSafe(...spot) || vents.some((v) => Math.hypot(v.x - spot[0], v.z - spot[1]) < 5)) continue;
    if (MAP.zones.some((q) => Math.hypot(q.x - spot[0], q.z - spot[1]) < q.r + 4)) continue; // would start a wave by accident
    const kind = world.order[(world.done + (world.started ?? 0)) % world.order.length], [x, z] = spot;
    let elite = null;
    if (kind === 'elite') {
      elite = spawn('raptor', x, z);
      if (!elite) return false;
      Object.assign(elite, { elite: true, hp: DINOS.raptor.hp * ELITE.hp });
    }
    world.started = (world.started ?? 0) + 1;
    world.job = { kind, ...JOBS.kinds[kind], x, z, progress: 0, until: game.time + JOBS.time, elite, packAt: game.time + 6 };
    say(`Side job: ${JOBS.kinds[kind].name}`, 3);
    return true;
  }
  return false;
}

function updateJob(dt, px, pz) {
  if (MAP.mode === 'waves') return; // no side jobs while the barricades are to be held
  const { job } = world;
  if (combat.escape || combat.won) { world.job = null; return; }
  if (!job) {
    if (game.time < world.nextJob) return;
    // not in the middle of a wave or a boss fight
    if (combat.queue.length || combat.overtime || (combat.boss?.active && combat.boss.state !== 'die')) world.nextJob = game.time + 3;
    else if (!startJob(px, pz)) world.nextJob = game.time + 2;
    return;
  }
  const over = () => { world.job = null; world.nextJob = game.time + JOBS.every; };
  if (job.elite) {
    const e = job.elite;
    job.x = e.x; job.z = e.z;
    if (e.state === 'die' || !e.active) { reward(job); over(); }
    return; // he follows the dad, so he has no time limit
  }
  const who = nearestPlayer(job.x, job.z);
  if (!who.self.down && distanceTo(who, job.x, job.z) < job.r) job.progress += dt / job.seconds;
  if (job.pack && !combat.overtime && game.time >= job.packAt && distanceTo(who, job.x, job.z) < job.r + 10) { job.packAt = game.time + 12; spawnPack(px, pz, job.pack); }
  if (job.progress >= 1) { reward(job); over(); } else if (game.time > job.until) { say('Too late for that job', 2); over(); }
}

export function updateWorld(dt, px, pz) {
  updateVents(px, pz);
  updateJob(dt, px, pz);
}
