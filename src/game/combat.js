// Dinosaurs, gangs waiting on the route, flag waves and the dad's automatic fire.
// Runs on the rescue maps only. ?dinos=0 turns it off.
import * as THREE from 'three';
import { game } from './state.js';
import { HALF } from '../level/maps/builder.js';
import { MAP } from '../level/maps/index.js';
import { checkLevel, drop, progress, pullAll, resetProgress, stats, updatePickups } from './progress.js';

const params = new URLSearchParams(window.location.search);
export const COMBAT = !!MAP && params.get('dinos') !== '0';

// speed in m/s, range is the attack distance, pool is the most alive at once, xp is the caps it drops,
// threat is how many metres closer it counts when the gun picks a target
export const DINOS = {
  compy: { file: 'Compy', hp: 14, speed: 4.6, damage: 2, threat: 0, range: 1.0, radius: 0.4, scale: 1.6, run: 2.8, hit: 0.224, attack: 0.53, die: 0.9, pool: 44, xp: 1 },
  raptor: { file: 'Raptor_OfficeWorker', hp: 46, speed: 5.4, damage: 5, threat: 1, range: 1.7, radius: 0.6, scale: 1, run: 3.18, hit: 0.308, attack: 0.73, die: 1.2, pool: 18, xp: 3 },
  pachy: { file: 'Pachy_Salesman', hp: 120, speed: 4.4, damage: 8, threat: 1.5, range: 1.7, radius: 0.7, scale: 1, run: 2.89, hit: 0.45, attack: 0.9, die: 1.2, pool: 6, xp: 8 },
  gary: { file: 'Boss_Gary', boss: 'Gary', hp: 1200, speed: 3.2, damage: 14, threat: 2.5, range: 3.8, radius: 1.6, scale: 1, run: 1.28, hit: 0.55, attack: 1.1, die: 1.5, pool: 1 },
  linda: { file: 'Boss_Linda', boss: 'Linda', hp: 1100, speed: 4.6, damage: 10, threat: 2.5, range: 2.4, radius: 0.9, scale: 1.3, run: 6, hit: 0.715, attack: 1.3, die: 1.6, pool: 1 },
  kevin: { file: 'Boss_Kevin', boss: 'Kevin', hp: 1200, speed: 4.4, damage: 11, threat: 2.5, range: 2.6, radius: 1.1, scale: 2, run: 3.18, hit: 0.308, attack: 0.73, die: 1.2, pool: 1 },
  msrex: { file: 'Boss_MsRex', boss: 'Ms. Rex', hp: 1800, speed: 3.8, damage: 15, threat: 2.5, range: 4.2, radius: 1.8, scale: 0.8, run: 2.98, hit: 0.504, attack: 1.2, die: 1.7, pool: 1 },
};
// A boss hit is in slow motion: you can walk out until the red circle on the ground fills up (Gear.jsx).
export const BOSS_SLOW = 1.8;
for (const spec of Object.values(DINOS)) if (spec.boss) { spec.hit *= BOSS_SLOW; spec.attack *= BOSS_SLOW; }
export const REACH = 0.5; // a hit still lands this far beyond the range
export const BOSS = { 'trout-lake': 'gary', kitsilano: 'linda', downtown: 'msrex', chinatown: 'kevin' }[MAP?.id];

// Small packs that keep coming from outside the map; every raised flag thins them out.
export const TRICKLE = { first: 8, every: 6.5, perFlag: 0.35, pack: 4, growEvery: 40, maxPack: 8, distance: 23 };
// The area around a raised flag is a safe zone: the dad heals, dinosaurs slow down.
export const SAFE = { margin: 1.5, heal: 14, slow: 0.5 };
export const SHOTS = 10; // most bullet trails drawn at once
const WAKE = 18; // a gang wakes up at this distance
const CAP = 28; // most dinosaurs attacking at once (waves wait)

// ---- grid: which cells can be walked and which block fire, from the collision boxes ----
const CELL = 1;
const N = (HALF * 2) / CELL;
const index = (x, z) => {
  const i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL);
  return i < 0 || j < 0 || i >= N || j >= N ? -1 : i + j * N;
};
const centre = (k) => [(k % N) * CELL - HALF + CELL / 2, Math.floor(k / N) * CELL - HALF + CELL / 2];
const walk = new Uint8Array(N * N);
const wall = new Uint8Array(N * N);

function buildGrid() {
  walk.fill(1);
  wall.fill(0);
  for (const c of MAP.colliders.slice(1)) { // the first one is the ground
    const hx = c.r ?? c.hx, hz = c.r ?? c.hz;
    const tall = c.y + c.hy > 1.6 && (c.r === undefined || c.r > 1);
    for (let k = 0; k < N * N; k++) {
      const [x, z] = centre(k);
      const dx = Math.abs(x - c.x), dz = Math.abs(z - c.z);
      const near = (pad) => (c.r !== undefined ? Math.hypot(dx, dz) < c.r + pad : dx < hx + pad && dz < hz + pad);
      if (near(0.4)) walk[k] = 0;
      if (tall && near(0)) wall[k] = 1;
    }
  }
}

// Distance field outwards from the player: dinosaurs walk around walls.
const field = new Int32Array(N * N);
const queue = new Int32Array(N * N);
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function nearestOpen(x, z, ok = (k) => walk[k]) {
  for (let r = 0; r < 14; r++) {
    for (let i = -r; i <= r; i++) {
      for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const k = index(x + i * CELL, z + j * CELL);
        if (k >= 0 && ok(k)) return k;
      }
    }
  }
  return -1;
}

function buildField(x, z) {
  field.fill(-1);
  const start = nearestOpen(x, z);
  if (start < 0) return;
  field[start] = 0;
  queue[0] = start;
  for (let head = 0, tail = 1; head < tail; head++) {
    const k = queue[head];
    const i = k % N, j = (k / N) | 0;
    for (const [di, dj] of STEPS) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= N || b >= N) continue;
      const n = a + b * N;
      if (field[n] >= 0 || !walk[n] || !walk[i + b * N] || !walk[a + j * N]) continue;
      field[n] = field[k] + 1;
      queue[tail++] = n;
    }
  }
}

function clear(grid, open, ax, az, bx, bz) {
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
  for (let s = 1; s < steps; s++) {
    const k = index(ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps);
    if (k >= 0 && grid[k] !== open) return false;
  }
  return true;
}

// ---- state ----
export const enemies = [];
export const combat = {
  hp: 100, maxHp: 100, dead: false, won: false, kills: 0, hurtAt: -10,
  target: null, targetAt: 0, shooting: false, cooldown: 0, muzzle: new THREE.Vector3(), shots: [],
  volley: { at: -1, angle: 0, hits: [] }, // the last shot fired, for drawing the bullets
  message: '', messageUntil: 0, started: new Set(), queue: [], boss: null,
  trickleAt: TRICKLE.first, raised: 0, hurtBy: {},
  sandals: [], // {x, z}
  grillAt: 0, grillRadius: 0, nextGrill: 0, // last grill burst
  jokeAt: 0, jokeRadius: 0, joke: '', nextJoke: 0,
};
let fieldAge = 0;

export const isSafe = (x, z) => MAP.zones.some((q) => game.flags[q.id].raised && Math.hypot(x - q.x, z - q.z) < q.r + SAFE.margin);
const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function resetCombat() {
  resetProgress();
  if (!COMBAT) return;
  buildGrid();
  for (const [type, spec] of Object.entries(DINOS)) {
    if (spec.boss && type !== BOSS) continue;
    for (let i = 0; i < spec.pool; i++) enemies.push({ type, active: false, state: 'off', x: 0, z: 0, facing: 0, hp: 0, t: 0, struck: false, speed: 0, gang: -1, stun: 0, hitAt: -1, smackAt: -1 });
  }
  MAP.gangs.forEach((g, gang) => {
    const members = ['compy', 'compy', 'compy', 'compy', 'compy', 'compy', 'raptor', 'raptor', ...(gang === 2 ? ['pachy'] : [])];
    members.forEach((type, i) => {
      const a = (i / members.length) * Math.PI * 2;
      const k = nearestOpen(g.x + Math.cos(a) * 1.8, g.z + Math.sin(a) * 1.8);
      if (k >= 0) spawn(type, ...centre(k), 'wait', gang);
    });
  });
}

function spawn(type, x, z, state = 'chase', gang = -1) {
  const e = enemies.find((q) => !q.active && q.type === type);
  if (!e) return null;
  Object.assign(e, { active: true, state, x, z, gang, hp: DINOS[type].hp, t: Math.random(), struck: false, stun: 0, hitAt: -1, smackAt: -1, speed: 0, facing: Math.random() * 6, lost: 0 });
  return e;
}

const say = (text, seconds = 2.5) => { combat.message = text; combat.messageUntil = game.time + seconds; };

// The first step on a flag queues its wave; directions come from the raid arrows on the map.
function startWave(zone) {
  combat.started.add(zone.id);
  const n = combat.started.size;
  const list = [];
  for (let i = 0; i < 12 + n * 4; i++) list.push('compy');
  for (let i = 0; i < 3 + n * 2; i++) list.splice((i * 4 + 3) % list.length, 0, 'raptor');
  for (let i = 1; i <= n; i++) list.push('pachy');
  if (zone.final && BOSS) list.push(BOSS); // the pack first, the boss last
  list.forEach((type, i) => combat.queue.push({ type, zone, at: game.time + 0.6 + i * 0.4 }));
  say(zone.final ? 'Final wave!' : `Wave incoming: ${zone.name}`);
}

function spawnFromRaid(item) {
  const { zone, type } = item;
  const raid = MAP.raids[Math.floor(Math.random() * MAP.raids.length)];
  const len = Math.hypot(raid.dx, raid.dz);
  const x = zone.x - (raid.dx / len) * 19 + (Math.random() - 0.5) * 5;
  const z = zone.z - (raid.dz / len) * 19 + (Math.random() - 0.5) * 5;
  const { player } = game;
  const k = nearestOpen(x, z, (c) => field[c] >= 0 && Math.hypot(centre(c)[0] - player.position.x, centre(c)[1] - player.position.z) > 11);
  const at = k >= 0 ? centre(k) : centre(nearestOpen(zone.x, zone.z));
  const e = spawn(type, ...at);
  if (e && DINOS[type].boss) { combat.boss = e; say(`Here comes ${DINOS[type].boss}!`, 3); }
  return e;
}

/** The flag does not rise while there is a dinosaur in the zone (or, at the last flag, a boss alive). */
export function contested(zone) {
  if (!COMBAT) return false;
  if (zone.final && BOSS && (!combat.started.has(zone.id) || combat.queue.some((q) => q.type === BOSS) || (combat.boss?.active && combat.boss.state !== 'die'))) return true;
  return enemies.some((e) => e.active && e.state !== 'die' && Math.hypot(e.x - zone.x, e.z - zone.z) < zone.r + 0.5);
}

// Keep up the pressure between waves: a small pack near the player, from one of the raid directions.
function trickle(px, pz, chasing) {
  if (game.time < combat.trickleAt) return;
  const left = 1 - TRICKLE.perFlag * (combat.raised / Math.max(1, MAP.zones.length - 1));
  combat.trickleAt = game.time + TRICKLE.every / left;
  if (combat.queue.length || chasing > CAP - 8) return;
  const size = Math.min(TRICKLE.maxPack, TRICKLE.pack + Math.floor(game.time / TRICKLE.growEvery));
  const far = (c) => field[c] >= 0 && Math.hypot(centre(c)[0] - px, centre(c)[1] - pz) > TRICKLE.distance - 5;
  const first = Math.floor(Math.random() * MAP.raids.length);
  for (let n = 0; n < MAP.raids.length; n++) { // if that direction is off the map, try the next
    const raid = MAP.raids[(first + n) % MAP.raids.length];
    const len = Math.hypot(raid.dx, raid.dz);
    const x = px - (raid.dx / len) * TRICKLE.distance, z = pz - (raid.dz / len) * TRICKLE.distance;
    if (nearestOpen(x, z, far) < 0) continue;
    for (let i = 0; i < size; i++) {
      const k = nearestOpen(x + (Math.random() - 0.5) * 6, z + (Math.random() - 0.5) * 6, far);
      if (k >= 0) spawn(i % 4 === 3 ? 'raptor' : 'compy', ...centre(k));
    }
    return;
  }
}

// A short immunity after a hit, so that health does not melt away inside a pack.
const GRACE = 0.5;
function hurt(amount, type) {
  if (combat.dead || combat.won || game.time - combat.hurtAt < GRACE) return;
  combat.hp = Math.max(0, combat.hp - amount);
  combat.hurtAt = game.time;
  combat.hurtBy[type] = (combat.hurtBy[type] ?? 0) + amount; // read by the balance script
  if (combat.hp === 0) { combat.dead = true; combat.target = null; combat.shooting = false; }
}

function turnTo(e, angle, dt) {
  e.facing += Math.atan2(Math.sin(angle - e.facing), Math.cos(angle - e.facing)) * Math.min(1, dt * 10);
}

function move(e, dx, dz) {
  const open = (x, z) => { const k = index(x, z); return k >= 0 && walk[k]; };
  const stuck = !open(e.x, e.z);
  if (stuck || open(e.x + dx, e.z + dz)) { e.x += dx; e.z += dz; }
  else if (open(e.x + dx, e.z)) e.x += dx;
  else if (open(e.x, e.z + dz)) e.z += dz;
}

const wake = (gang) => { for (const q of enemies) if (q.active && q.gang === gang && q.state === 'wait') q.state = 'chase'; };

/** The hit shared by all weapons: health drops, the dinosaur is pushed back, and it drops caps when it dies. */
function hit(e, damage, push = 0) {
  const spec = DINOS[e.type];
  const { x: px, z: pz } = game.player.position;
  e.hp -= damage;
  e.hitAt = game.time;
  if (e.state === 'wait') wake(e.gang);
  if (push && !spec.boss) {
    const d = Math.hypot(e.x - px, e.z - pz) || 1, k = (push / spec.radius) * 0.4;
    move(e, ((e.x - px) / d) * k, ((e.z - pz) / d) * k);
  }
  if (e.hp > 0) return;
  e.state = 'die';
  e.t = 0;
  combat.kills++;
  drop('cap', e.x, e.z, spec.xp ?? 20);
  if (Math.random() < { compy: 0.015, raptor: 0.1, pachy: 0.5 }[e.type]) drop('sandwich', e.x, e.z, 20);
}

function updateEnemy(e, dt, px, pz) {
  const spec = DINOS[e.type];
  e.t += dt;
  if (e.state === 'die') {
    if (e.t > spec.die + 0.8) { e.active = false; e.state = 'off'; }
    return;
  }
  const dist = Math.hypot(px - e.x, pz - e.z);
  if (e.stun > 0) { e.stun -= dt; e.speed = 0; return; }
  if (e.state === 'wait') {
    if (dist < WAKE) { wake(e.gang); say('The gang is awake!'); }
    return;
  }
  const toPlayer = Math.atan2(px - e.x, pz - e.z);
  if (e.state === 'attack') {
    turnTo(e, toPlayer, dt);
    if (!e.struck && e.t >= spec.hit) {
      e.struck = true;
      if (dist < spec.range + REACH) hurt(spec.damage, e.type);
    }
    if (e.t >= spec.attack) { e.state = 'chase'; e.t = 0; }
    return;
  }
  if (dist < spec.range && !combat.dead && !combat.won) { e.state = 'attack'; e.t = 0; e.struck = false; e.speed = 0; return; }

  // direction: straight ahead if the way is clear, otherwise to the next lower cell of the distance field
  let dx = px - e.x, dz = pz - e.z;
  if (dist > 9 || !clear(walk, 1, e.x, e.z, px, pz)) {
    const k = index(e.x, e.z);
    let best = k >= 0 && field[k] >= 0 ? field[k] : Infinity;
    const i = k % N, j = (k / N) | 0;
    for (const [di, dj] of STEPS) {
      const a = i + di, b = j + dj;
      if (k < 0 || a < 0 || b < 0 || a >= N || b >= N) continue;
      const v = field[a + b * N];
      if (v < 0 || v >= best || !walk[i + b * N] || !walk[a + j * N]) continue;
      best = v;
      const [cx, cz] = centre(a + b * N);
      dx = cx - e.x; dz = cz - e.z;
    }
  }
  const len = Math.hypot(dx, dz) || 1;
  dx /= len; dz /= len;
  for (const q of enemies) { // keep them from walking into each other
    if (q === e || !q.active || q.state === 'die') continue;
    const ox = e.x - q.x, oz = e.z - q.z, d = Math.hypot(ox, oz), min = spec.radius + DINOS[q.type].radius;
    if (d < min && d > 0.001) { dx += (ox / d) * (1 - d / min) * 1.6; dz += (oz / d) * (1 - d / min) * 1.6; }
  }
  // walled in or caught on something far from the dad: back onto the nearest way that leads to him
  const here = index(e.x, e.z);
  e.lost = here < 0 || field[here] < 0 ? e.lost + dt : 0;
  if (e.lost > 2) {
    e.lost = 0;
    const k = nearestOpen(e.x, e.z, (c) => field[c] >= 0);
    if (k >= 0) [e.x, e.z] = centre(k);
  }
  const speed = combat.dead || combat.won ? 0 : spec.speed * (isSafe(e.x, e.z) ? SAFE.slow : 1);
  e.speed = speed;
  if (!speed) return;
  move(e, dx * speed * dt, dz * speed * dt);
  turnTo(e, Math.atan2(dx, dz), dt);
}

/** Metres of free line of fire from a point in a direction, up to `far`. */
export function freeLine(x, z, angle, far) {
  const dx = Math.sin(angle), dz = Math.cos(angle);
  for (let d = 0.5; d < far; d += 0.5) { const k = index(x + dx * d, z + dz * d); if (k >= 0 && wall[k]) return d; }
  return far;
}

// The gun picks its own target in every direction: the nearest dinosaur in the line of fire, where a
// dangerous one counts as closer (`threat`), and so does one that is about to bite.
function shoot(dt, px, pz) {
  combat.cooldown -= dt;
  const seen = [];
  let target = null, best = Infinity;
  for (const e of enemies) {
    if (!e.active || e.state === 'die') continue;
    const spec = DINOS[e.type], d = Math.hypot(e.x - px, e.z - pz) - spec.radius;
    if (d > stats.range || !clear(wall, 0, px, pz, e.x, e.z)) continue;
    seen.push({ e, d });
    let score = d - spec.threat;
    if (e.state === 'attack') score -= 1.5;
    if (e.state === 'wait') score += 4;
    if (e === combat.target) score -= 0.8; // no flicker between two equals
    if (score < best) { best = score; target = e; }
  }
  if (target !== combat.target) { combat.target = target; combat.targetAt = game.time; }
  combat.shooting = !!target;
  if (!target || combat.cooldown > 0) return;
  const angle = Math.atan2(target.x - px, target.z - pz);
  if (angleGap(angle, game.player.heading) > 0.4) return; // the gun is still swinging round (aim.js)
  combat.cooldown = stats.interval;

  const covered = stats.line
    ? ({ e }) => { // piercing shot: everyone in line with the target
      const x = e.x - px, z = e.z - pz, ux = Math.sin(angle), uz = Math.cos(angle);
      return x * ux + z * uz > 0 && Math.abs(x * uz - z * ux) < DINOS[e.type].radius + stats.width;
    }
    : ({ e }) => angleGap(Math.atan2(e.x - px, e.z - pz), angle) < (stats.angle * Math.PI) / 180;
  const struck = [target, ...seen.sort((q, r) => q.d - r.d).filter((q) => q.e !== target && covered(q)).map((q) => q.e)].slice(0, stats.targets);
  combat.volley = { at: game.time, angle, hits: [] };
  for (const e of struck) {
    const shot = { x: e.x, y: DINOS[e.type].boss ? 1.8 : e.type === 'compy' ? 0.5 : 0.9, z: e.z, at: game.time };
    combat.shots.push(shot);
    if (combat.shots.length > SHOTS) combat.shots.shift();
    hit(e, stats.damage, stats.push);
    combat.volley.hits.push({ ...shot, killed: e.hp <= 0, big: DINOS[e.type].radius });
  }
}

const JOKES = [
  "You're not extinct. You're just past your bedtime.",
  'What do you call a sleeping dinosaur? A dino-snore.',
  "I'm not angry. I'm just disappointed. And armed.",
  "Hi, Hungry. I'm Dad.",
  'Sixty-six million years and still no manners.',
  "I'd tell you an asteroid joke, but it would go over your head. Last one didn't.",
  "Don't make me turn this minivan around.",
  'Do you think he saurus?',
  "I'd tell you a pterodactyl joke, but the P is silent.",
  'Back in my day, meteors were bigger.',
];

// ---- extra weapons that work by themselves ----
const around = (px, pz, radius, fn) => {
  for (const e of enemies) {
    if (e.active && e.state !== 'die' && Math.hypot(e.x - px, e.z - pz) < radius + DINOS[e.type].radius) fn(e);
  }
};

function gear(px, pz) {
  const { sandals, grill, joke } = stats;
  combat.sandals.length = sandals;
  for (let i = 0; i < sandals; i++) {
    const a = game.time * 3.4 + (i / sandals) * Math.PI * 2;
    const s = (combat.sandals[i] ??= {});
    s.x = px + Math.sin(a) * 2.3;
    s.z = pz + Math.cos(a) * 2.3;
    around(s.x, s.z, 0.35, (e) => {
      if (game.time - e.smackAt < 0.45) return;
      e.smackAt = game.time;
      hit(e, 7 + sandals * 2, 0.7);
    });
  }
  if (grill && game.time >= combat.nextGrill) {
    const radius = 3.2 + grill * 0.5;
    let any = false;
    around(px, pz, radius, () => { any = true; });
    if (any) { // does not go off for nothing, only when a dinosaur is close
      combat.nextGrill = game.time + 5 - grill * 0.6;
      combat.grillAt = game.time;
      combat.grillRadius = radius;
      around(px, pz, radius, (e) => hit(e, 12 + grill * 8, 1));
    }
  }
  if (joke && game.time >= combat.nextJoke) {
    const radius = 5 + joke;
    let near = 0;
    around(px, pz, radius, () => { near++; });
    if (near >= 3 || (combat.boss?.active && near)) {
      combat.nextJoke = game.time + 11 - joke;
      combat.jokeAt = game.time;
      combat.jokeRadius = radius;
      combat.joke = JOKES[Math.floor(Math.random() * JOKES.length)];
      around(px, pz, radius, (e) => {
        e.stun = (1.3 + joke * 0.5) * (DINOS[e.type].boss ? 0.4 : 1);
        if (e.state === 'wait') wake(e.gang);
        if (e.state === 'attack') { e.state = 'chase'; e.t = 0; }
      });
    }
  }
}

function collect(kind, value) {
  if (kind === 'cap') progress.xp += value;
  else combat.hp = Math.min(stats.maxHp, combat.hp + value);
}

export function updateCombat(dt) {
  if (!COMBAT || game.paused) return;
  const { x: px, z: pz } = game.player.position;
  fieldAge -= dt;
  if (fieldAge <= 0) { fieldAge = 0.3; buildField(px, pz); }

  if (!combat.dead) {
    if (stats.maxHp > combat.maxHp) { combat.hp += stats.maxHp - combat.maxHp; combat.maxHp = stats.maxHp; }
    const raised = MAP.zones.filter((q) => game.flags[q.id].raised).length;
    if (raised > combat.raised) { // new flag: all caps on the ground fly to the dad
      combat.raised = raised;
      pullAll();
      if (raised < MAP.zones.length) say('Safe zone! Rest here to heal.', 3);
    }
    for (const zone of MAP.zones) {
      const s = game.flags[zone.id];
      if (!combat.started.has(zone.id) && !s.raised && !s.locked && Math.hypot(px - zone.x, pz - zone.z) < zone.r) startWave(zone);
    }
    if (!combat.won && raised === MAP.zones.length) {
      combat.won = true;
      combat.queue.length = 0;
      for (const e of enemies) if (e.active && e.state !== 'die') { e.state = 'die'; e.t = 0; }
    }
    if (!combat.won) {
      const chasing = enemies.filter((e) => e.active && (e.state === 'chase' || e.state === 'attack')).length;
      const next = combat.queue[0];
      if (next && game.time >= next.at && (chasing < CAP || DINOS[next.type].boss) && spawnFromRaid(next)) combat.queue.shift();
      else if (next && game.time >= next.at && chasing < CAP && !DINOS[next.type].boss) combat.queue.push(combat.queue.shift()); // pool is full: change the order
      trickle(px, pz, chasing);
    }
    shoot(dt, px, pz);
    gear(px, pz);
    updatePickups(dt, px, pz, collect);
    if (!combat.won) checkLevel();
    const heal = (game.time - combat.hurtAt > stats.regenDelay ? stats.regen : 0) + (isSafe(px, pz) ? SAFE.heal : 0);
    combat.hp = Math.min(stats.maxHp, combat.hp + heal * dt);
  }
  for (const e of enemies) if (e.active) updateEnemy(e, dt, px, pz);
}
