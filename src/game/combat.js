// Dinosaurs, gangs waiting on the route, flag waves and the dad's automatic fire.
// Runs on the rescue maps only. ?dinos=0 turns it off.
import * as THREE from 'three';
import { game } from './state.js';
import { HALF } from '../level/maps/builder.js';
import { MAP } from '../level/maps/index.js';
import { resetSkills, untouchable, updateAbility } from './skills.js';
import { ELITE, footing, resetWorld, updateWorld } from './world.js';
import { gates, updateRewards } from './gates.js';
import { settings } from './settings.js';
import { checkLevel, drop, progress, pullAll, resetProgress, stats, updatePickups } from './progress.js';

const params = new URLSearchParams(window.location.search);
export const COMBAT = !!MAP && params.get('dinos') !== '0';

// speed in m/s, range is the attack distance, pool is the most alive at once, xp is the caps it drops,
// threat is how many metres closer it counts when the gun picks a target
export const DINOS = {
  compy: { file: 'Compy', hp: 14, speed: 4.6, damage: 2, threat: 0, range: 1.0, radius: 0.4, scale: 1.6, run: 2.8, hit: 0.224, attack: 0.53, die: 0.9, pool: 44, xp: 1 },
  raptor: { file: 'Raptor_OfficeWorker', hp: 46, speed: 5.4, damage: 5, threat: 1, range: 1.7, radius: 0.6, scale: 1, run: 3.18, hit: 0.308, attack: 0.73, die: 1.2, pool: 18, xp: 3 },
  pachy: { file: 'Pachy_Salesman', hp: 120, speed: 4.4, damage: 8, threat: 1.5, range: 1.7, radius: 0.7, scale: 1, run: 2.89, hit: 0.45, attack: 0.9, die: 1.2, pool: 6, xp: 8 },
  // roles: the spitter keeps its distance, the bomber runs in and blows up, the caller sends for more
  dilo: { file: 'Dilo_Spitter', hp: 40, speed: 4.2, damage: 8, threat: 2, range: 9, radius: 0.6, scale: 1, run: 2.81, hit: 0.5, attack: 1, die: 1.2, pool: 5, xp: 4, keep: 6, wait: 2.8, splash: 1.5, flight: 0.95 },
  bomber: { file: 'Kevin_CoffeeBreak', hp: 34, speed: 6, damage: 14, threat: 3, range: 1.9, radius: 0.6, scale: 1, run: 3.18, hit: 0.9, attack: 0.95, die: 1.2, pool: 5, xp: 4, blast: 2.8 },
  caller: { file: 'Parasaur_Caller', hp: 170, speed: 4, damage: 0, threat: 2.5, range: 12, radius: 0.8, scale: 1.15, run: 3.03, hit: 0.576, attack: 1.8, die: 1.2, pool: 2, xp: 14, keep: 8, wait: 7 },
  gary: { file: 'Boss_Gary', boss: 'Gary', hp: 1200, speed: 3.2, damage: 14, threat: 2.5, range: 3.8, radius: 1.6, scale: 1, run: 1.28, hit: 0.55, attack: 1.1, die: 1.5, pool: 1 },
  linda: { file: 'Boss_Linda', boss: 'Linda', hp: 1100, speed: 4.6, damage: 10, threat: 2.5, range: 2.4, radius: 0.9, scale: 1.3, run: 6, hit: 0.715, attack: 1.3, die: 1.6, pool: 1 },
  kevin: { file: 'Boss_Kevin', boss: 'Kevin', hp: 1200, speed: 4.4, damage: 11, threat: 2.5, range: 2.6, radius: 1.1, scale: 2, run: 3.18, hit: 0.308, attack: 0.73, die: 1.2, pool: 1 },
  msrex: { file: 'Boss_MsRex', boss: 'Ms. Rex', hp: 1800, speed: 3.8, damage: 15, threat: 2.5, range: 4.2, radius: 1.8, scale: 0.8, run: 2.98, hit: 0.504, attack: 1.2, die: 1.7, pool: 1 },
};
// A boss hit is in slow motion: you can walk out until the red circle on the ground fills up (Gear.jsx).
export const BOSS_SLOW = 1.8;
for (const spec of Object.values(DINOS)) if (spec.boss) { spec.hit *= BOSS_SLOW; spec.attack *= BOSS_SLOW; }
export const REACH = 0.5; // a hit still lands this far beyond the range
// The salesman lowers his head and runs down a lane: `wind` seconds of warning, then `time` seconds of running.
export const CHARGE = { from: 3.5, to: 9, wind: 0.75, time: 0.7, speed: 13, damage: 12, width: 1.1, wait: 6 };
// Everything that lingers on a dinosaur. Fire on a chilled one (or the other way round) bursts into steam;
// a dazed one takes more damage from everything.
export const STATUS = { burn: 3, burnEvery: 0.5, burnDamage: 6, spread: 2.6, steam: 34, steamRadius: 2.8, dazed: 1.5, shatter: 22, shatterRadius: 2.4 };
// After the last flag the dad runs back to the minivan while the whole neighbourhood comes after him.
export const ESCAPE = { radius: 4.5, seconds: 2.5, every: 2.6, pack: 7 };
export const HITBOX = 0.25; // the dad's own size for paint, charges and blasts: smaller than he looks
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
let fieldAge = 0;
const N = (HALF * 2) / CELL;
const index = (x, z) => {
  const i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL);
  return i < 0 || j < 0 || i >= N || j >= N ? -1 : i + j * N;
};
const centre = (k) => [(k % N) * CELL - HALF + CELL / 2, Math.floor(k / N) * CELL - HALF + CELL / 2];
const walk = new Uint8Array(N * N);
const wall = new Uint8Array(N * N);
const openWalk = new Uint8Array(N * N), openWall = new Uint8Array(N * N); // the same with every barricade open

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
  openWalk.set(walk);
  openWall.set(wall);
  refreshGrid();
}

/** Puts the closed barricades into the grid; called again whenever one opens. */
export function refreshGrid() {
  walk.set(openWalk);
  wall.set(openWall);
  for (const g of gates) {
    if (g.open) continue;
    for (let k = 0; k < N * N; k++) {
      const [x, z] = centre(k), dx = Math.abs(x - g.x), dz = Math.abs(z - g.z);
      if (dx < g.w / 2 + 0.4 && dz < g.d / 2 + 0.4) walk[k] = 0;
      if (dx < g.w / 2 + 0.1 && dz < g.d / 2 + 0.1) wall[k] = 1;
    }
  }
  fieldAge = 0;
}

// Distance field outwards from the player: dinosaurs walk around walls.
const field = new Int32Array(N * N), toPlayerField = field, toVan = new Int32Array(N * N);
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

function buildField(x, z, field = toPlayerField) {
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

/** Middle of the nearest cell that can be walked and that leads to the dad. */
export function openSpot(x, z) {
  const k = nearestOpen(x, z);
  return k < 0 ? null : centre(k);
}
/** Can the dad walk there in about this many metres? */
export function reachable(x, z, most) {
  const k = index(x, z);
  return k >= 0 && toPlayerField[k] >= 0 && toPlayerField[k] < most;
}

/** Points along the shortest way from (x, z) to the minivan, for the arrows on the ground. */
export function wayToVan(x, z, length = 16) {
  const way = [];
  let k = nearestOpen(x, z, (c) => toVan[c] >= 0);
  for (let n = 0; k >= 0 && n < length && toVan[k] > 0; n++) {
    const i = k % N, j = (k / N) | 0;
    let best = k;
    for (const [di, dj] of STEPS) {
      const a = i + di, b = j + dj, q = a + b * N;
      if (a < 0 || b < 0 || a >= N || b >= N || toVan[q] < 0 || toVan[q] >= toVan[best] || !walk[i + b * N] || !walk[a + j * N]) continue;
      best = q;
    }
    if (best === k) break;
    k = best;
    way.push(centre(k));
  }
  return way;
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
  escape: null, // the run to the minivan: {x, z, r, name, progress 0-1, since}
  arcs: [], // jumps of the jumper cables to draw: {x0, z0, x, z, at}
  warnings: [], // marks on the ground before something hits: {x, z, r, from, until, by} or a lane {x, z, angle, len, width, ...}
  globs: [], // paint in the air: {x0, z0, x, z, at, land}
  blasts: [], // explosions to draw: {x, z, r, at, kind}
};

export const isSafe = (x, z) => MAP.zones.some((q) => game.flags[q.id].raised && Math.hypot(x - q.x, z - q.z) < q.r + SAFE.margin);
const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function resetCombat() {
  resetProgress();
  resetSkills();
  if (!COMBAT) return;
  buildGrid();
  resetWorld();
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

export function spawn(type, x, z, state = 'chase', gang = -1) {
  const e = enemies.find((q) => !q.active && q.type === type);
  if (!e) return null;
  Object.assign(e, { active: true, state, x, z, gang, hp: DINOS[type].hp, t: Math.random(), struck: false, stun: 0, hitAt: -1, smackAt: -1, speed: 0, facing: Math.random() * 6, lost: 0, next: 0, pushX: 0, pushZ: 0, chillUntil: 0, rageUntil: 0, burnUntil: 0, burnAt: 0, elite: false });
  return e;
}

export const say = (text, seconds = 2.5) => { combat.message = text; combat.messageUntil = game.time + seconds; };

// The first step on a flag queues its wave; directions come from the raid arrows on the map.
function startWave(zone) {
  combat.started.add(zone.id);
  const n = combat.started.size;
  const list = [];
  for (let i = 0; i < 12 + n * 4; i++) list.push('compy');
  for (let i = 0; i < 3 + n * 2; i++) list.splice((i * 4 + 3) % list.length, 0, 'raptor');
  for (let i = 1; i <= n; i++) list.push('pachy');
  const mix = (type, count) => { for (let i = 0; i < count; i++) list.splice(Math.floor(((i + 0.6) / count) * list.length), 0, type); };
  mix('dilo', n);
  mix('bomber', n);
  if (n > 1) mix('caller', 1);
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
  const { escape } = combat;
  const left = 1 - TRICKLE.perFlag * (combat.raised / Math.max(1, MAP.zones.length - 1));
  combat.trickleAt = game.time + (escape ? ESCAPE.every : TRICKLE.every / left);
  if (combat.queue.length || chasing > CAP - 8) return;
  spawnPack(px, pz, escape ? ESCAPE.pack : Math.min(TRICKLE.maxPack, TRICKLE.pack + Math.floor(game.time / TRICKLE.growEvery)));
}

export function spawnPack(px, pz, size) {
  const far = (c) => field[c] >= 0 && Math.hypot(centre(c)[0] - px, centre(c)[1] - pz) > TRICKLE.distance - 5;
  const first = Math.floor(Math.random() * MAP.raids.length);
  for (let n = 0; n < MAP.raids.length; n++) { // if that direction is off the map, try the next
    const raid = MAP.raids[(first + n) % MAP.raids.length];
    const len = Math.hypot(raid.dx, raid.dz);
    const x = px - (raid.dx / len) * TRICKLE.distance, z = pz - (raid.dz / len) * TRICKLE.distance;
    if (nearestOpen(x, z, far) < 0) continue;
    const special = game.time > 45 && Math.random() < 0.45 ? (Math.random() < 0.5 ? 'dilo' : 'bomber') : null;
    for (let i = 0; i < size; i++) {
      const k = nearestOpen(x + (Math.random() - 0.5) * 6, z + (Math.random() - 0.5) * 6, far);
      if (k >= 0) spawn(i === 0 && special ? special : i % 4 === 3 ? 'raptor' : 'compy', ...centre(k));
    }
    return;
  }
}

// A short immunity after a hit, so that health does not melt away inside a pack.
const GRACE = 0.5;
export function hurt(amount, type) {
  if (combat.dead || combat.won || untouchable() || game.time - combat.hurtAt < GRACE) return;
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

const SLIDE = 9; // how fast a push dies down; pushes are speeds, so dinosaurs slide back instead of jumping

/** Dazes a dinosaur and breaks off what it was doing. */
export function stun(e, seconds) {
  if (e.state === 'die') return;
  e.stun = Math.max(e.stun, seconds * (DINOS[e.type].boss ? 0.4 : 1));
  if (e.state === 'wait') wake(e.gang);
  if (e.state === 'attack' || e.state === 'charge') { e.state = 'chase'; e.t = 0; }
}

const burning = (e) => game.time < e.burnUntil, chilled = (e) => game.time < e.chillUntil;
function steam(e) {
  e.burnUntil = e.chillUntil = 0;
  combat.blasts.push({ x: e.x, z: e.z, r: STATUS.steamRadius, at: game.time, kind: 'steam' });
  around(e.x, e.z, STATUS.steamRadius, (q) => hit(q, STATUS.steam, 1));
}
export function ignite(e) {
  if (e.state === 'die') return;
  if (chilled(e)) { steam(e); return; }
  if (!burning(e)) e.burnAt = game.time + STATUS.burnEvery;
  e.burnUntil = game.time + STATUS.burn;
}
export function chill(e, seconds) {
  if (e.state === 'die') return;
  if (burning(e)) { steam(e); return; }
  e.chillUntil = Math.max(e.chillUntil, game.time + seconds * (DINOS[e.type].boss ? 0.5 : 1));
}

/** The hit shared by all weapons: health drops, the dinosaur is pushed back, and it drops caps when it dies. */
export function hit(e, damage, push = 0) {
  if (e.state === 'die' || !e.active) return;
  const spec = DINOS[e.type];
  const { x: px, z: pz } = game.player.position;
  e.hp -= damage * (e.stun > 0 ? STATUS.dazed : 1);
  e.hitAt = game.time;
  if (e.state === 'wait') wake(e.gang);
  if (push && !spec.boss && !e.elite) {
    const d = Math.hypot(e.x - px, e.z - pz) || 1, k = (push / spec.radius) * 0.4 * SLIDE;
    e.pushX = Math.max(-30, Math.min(30, e.pushX + ((e.x - px) / d) * k));
    e.pushZ = Math.max(-30, Math.min(30, e.pushZ + ((e.z - pz) / d) * k));
  }
  if (e.hp > 0) return;
  e.state = 'die';
  e.t = 0;
  combat.kills++;
  drop('cap', e.x, e.z, e.elite ? ELITE.xp : spec.xp ?? 20);
  if (Math.random() < { compy: 0.015, raptor: 0.1, pachy: 0.5, caller: 1 }[e.type]) drop('sandwich', e.x, e.z, 20);
  if (spec.blast) blast(e, false);
  if (stats.fire && burning(e)) around(e.x, e.z, STATUS.spread, ignite);
  if (stats.freeze && chilled(e)) {
    combat.blasts.push({ x: e.x, z: e.z, r: STATUS.shatterRadius, at: game.time, kind: 'ice' });
    around(e.x, e.z, STATUS.shatterRadius, (q) => hit(q, STATUS.shatter, 0.5));
  }
}

// The bomber goes off: next to the dad it hurts him, and in any case the dinosaurs around it.
function blast(e, reached) {
  const { blast: r, damage } = DINOS[e.type], { x, z } = game.player.position;
  combat.blasts.push({ x: e.x, z: e.z, r, at: game.time, kind: 'fire' });
  if (reached && Math.hypot(x - e.x, z - e.z) < r + HITBOX) hurt(damage, e.type);
  around(e.x, e.z, r, (q) => { if (q !== e) hit(q, 40, 1.5); });
}

const warn = (e, seconds, mark) => combat.warnings.push({ x: e.x, z: e.z, from: game.time, until: game.time + seconds, by: e, ...mark });

// What happens at the moment an attack lands.
function strike(e, spec, dist) {
  if (e.type === 'dilo') { // paint flies to where the dad stands now
    const { x, z } = game.player.position;
    combat.globs.push({ x0: e.x + Math.sin(e.facing) * 0.9, z0: e.z + Math.cos(e.facing) * 0.9, x, z, at: game.time, land: game.time + spec.flight, r: spec.splash, damage: spec.damage });
    warn(e, spec.flight, { x, z, r: spec.splash, by: null });
  } else if (e.type === 'bomber') {
    e.state = 'die'; // gone with its own blast: no caps for this one
    e.t = 0;
    combat.kills++;
    blast(e, true);
  } else if (e.type === 'caller') {
    combat.blasts.push({ x: e.x, z: e.z, r: 9, at: game.time, kind: 'call' });
    around(e.x, e.z, 12, (q) => { q.rageUntil = game.time + 4; if (q.state === 'wait') wake(q.gang); });
    for (let i = 0; i < 3; i++) {
      const k = nearestOpen(e.x + (Math.random() - 0.5) * 5, e.z + (Math.random() - 0.5) * 5, (c) => field[c] >= 0);
      if (k >= 0) spawn('compy', ...centre(k));
    }
  } else if (dist < spec.range + REACH) hurt(spec.damage * (e.elite ? ELITE.damage : 1), e.type);
}

function charge(e, dt, dist) {
  const running = e.t - CHARGE.wind;
  if (running < 0) { e.speed = 0; return; }
  const { x, z } = e;
  e.speed = CHARGE.speed;
  move(e, Math.sin(e.facing) * CHARGE.speed * dt, Math.cos(e.facing) * CHARGE.speed * dt);
  if (!e.struck && dist < CHARGE.width + HITBOX) { e.struck = true; hurt(CHARGE.damage, e.type); }
  const stopped = Math.hypot(e.x - x, e.z - z) < CHARGE.speed * dt * 0.3;
  if (stopped || running > CHARGE.time) {
    e.state = 'chase';
    e.t = 0;
    e.next = game.time + CHARGE.wait;
    e.stun = stopped ? 1.4 : 0.35; // ran into a wall: sees stars
  }
}

function updateGlobs() {
  const { x, z } = game.player.position;
  for (const g of combat.globs) {
    if (game.time < g.land) continue;
    combat.blasts.push({ x: g.x, z: g.z, r: g.r, at: game.time, kind: 'paint' });
    if (Math.hypot(x - g.x, z - g.z) < g.r + HITBOX) hurt(g.damage, 'dilo');
  }
  combat.globs = combat.globs.filter((g) => game.time < g.land);
  combat.arcs = combat.arcs.filter((a) => game.time - a.at < 0.18);
  combat.blasts = combat.blasts.filter((b) => game.time - b.at < 1);
  combat.warnings = combat.warnings.filter((w) => game.time < w.until && (!w.by || (w.by.active && (w.by.state === 'attack' || w.by.state === 'charge'))));
}

function updateEnemy(e, dt, px, pz) {
  const spec = DINOS[e.type];
  const cold = chilled(e);
  e.t += dt * (cold ? 0.6 : 1);
  if (e.state !== 'die' && burning(e) && game.time >= e.burnAt) { e.burnAt += STATUS.burnEvery; hit(e, STATUS.burnDamage * stats.power); }
  if (Math.abs(e.pushX) + Math.abs(e.pushZ) > 0.05) {
    move(e, e.pushX * dt, e.pushZ * dt);
    const k = Math.exp(-dt * SLIDE);
    e.pushX *= k; e.pushZ *= k;
  }
  if (e.state === 'die') {
    if (e.t > spec.die + 0.8) { e.active = false; e.state = 'off'; }
    return;
  }
  const dist = Math.hypot(px - e.x, pz - e.z);
  if (e.stun > 0) { e.stun -= dt; e.speed = 0; return; }
  if (e.state === 'wait') {
    const steps = field[index(e.x, e.z)]; // a closed barricade keeps them asleep
    if (dist < WAKE && steps >= 0 && steps < WAKE * 2) { wake(e.gang); say('The gang is awake!'); }
    return;
  }
  const toPlayer = Math.atan2(px - e.x, pz - e.z);
  if (e.state === 'charge') { charge(e, dt, dist); return; }
  if (e.state === 'attack') {
    turnTo(e, toPlayer, dt);
    if (!e.struck && e.t >= spec.hit) {
      e.struck = true;
      strike(e, spec, dist);
      if (e.state === 'die') return;
    }
    if (e.t >= spec.attack) { e.state = 'chase'; e.t = 0; e.next = game.time + (spec.wait ?? 0); }
    return;
  }
  const fighting = !combat.dead && !combat.won, sees = !spec.keep || (dist < spec.range && clear(wall, 0, e.x, e.z, px, pz));
  if (fighting && dist < spec.range && sees && game.time >= e.next) {
    e.state = 'attack'; e.t = 0; e.struck = false; e.speed = 0;
    if (spec.blast) warn(e, spec.hit, { r: spec.blast });
    return;
  }
  if (e.type === 'pachy' && fighting && game.time >= e.next && dist > CHARGE.from && dist < CHARGE.to && clear(walk, 1, e.x, e.z, px, pz)) {
    e.state = 'charge'; e.t = 0; e.struck = false; e.speed = 0; e.facing = toPlayer;
    warn(e, CHARGE.wind + CHARGE.time * 0.6, { angle: toPlayer, len: CHARGE.speed * CHARGE.time, width: CHARGE.width, full: CHARGE.wind });
    return;
  }
  // spitter and caller stop once they see him, and step back when he comes close
  const back = spec.keep && sees && dist < spec.keep;
  if (spec.keep && sees && !back) { e.speed = 0; turnTo(e, toPlayer, dt); return; }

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
  if (back) { dx = e.x - px; dz = e.z - pz; }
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
  const speed = combat.dead || combat.won ? 0 : spec.speed * (isSafe(e.x, e.z) ? SAFE.slow : 1) * (cold ? 0.45 : 1) * (game.time < e.rageUntil ? 1.35 : 1) * footing(e.x, e.z);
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
    const off = settings.manualAim ? angleGap(Math.atan2(e.x - px, e.z - pz), game.player.heading) : 0;
    seen.push({ e, d });
    if (off > 0.4) continue; // aiming by hand: only what the gun points at
    let score = d - spec.threat + off * 12;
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
  if (stats.back) struck.push(...seen.filter(({ e }) => !struck.includes(e) && angleGap(Math.atan2(e.x - px, e.z - pz), angle + Math.PI) < (stats.angle * Math.PI) / 180).slice(0, stats.targets).map((q) => q.e));
  combat.volley = { at: game.time, angle, hits: [] };
  for (const e of struck) {
    const shot = { x: e.x, y: DINOS[e.type].boss ? 1.8 : e.type === 'compy' ? 0.5 : 0.9, z: e.z, at: game.time };
    combat.shots.push(shot);
    if (combat.shots.length > SHOTS) combat.shots.shift();
    hit(e, stats.damage, stats.push);
    combat.volley.hits.push({ ...shot, killed: e.hp <= 0, big: DINOS[e.type].radius });
    if (stats.fire) ignite(e);
    if (stats.freeze) chill(e, 1.6);
  }
  let last = struck.at(-1);
  for (let i = 0; i < stats.chain; i++) { // on to the nearest one that was not hit yet
    let next = null, near = 5;
    around(last.x, last.z, near, (e) => { const d = Math.hypot(e.x - last.x, e.z - last.z); if (d < near && !struck.includes(e)) { near = d; next = e; } });
    if (!next) break;
    combat.arcs.push({ x0: last.x, z0: last.z, x: next.x, z: next.z, at: game.time });
    struck.push(next);
    last = next;
    hit(next, stats.damage * 0.6, stats.push);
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
export const around = (px, pz, radius, fn) => {
  for (const e of enemies) {
    if (e.active && e.state !== 'die' && Math.hypot(e.x - px, e.z - pz) < radius + DINOS[e.type].radius) fn(e);
  }
};

function gear(px, pz) {
  const { sandals, grill, joke } = stats;
  const flying = sandals * (stats.storm ? 2 : 1); // the evolution adds a wider ring turning the other way
  combat.sandals.length = flying;
  for (let i = 0; i < flying; i++) {
    const outer = i >= sandals, reach = outer ? 4.1 : 2.3;
    const a = game.time * (outer ? -2.6 : 3.4) + (i / sandals) * Math.PI * 2;
    const s = (combat.sandals[i] ??= {});
    s.x = px + Math.sin(a) * reach;
    s.z = pz + Math.cos(a) * reach;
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
      around(px, pz, radius, (e) => { hit(e, 12 + grill * 8, 1); if (stats.embers) ignite(e); });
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
        stun(e, 1.3 + joke * 0.5);
        if (stats.punchline) hit(e, stats.punchline);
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
      progress.rerolls += raised - combat.raised;
      combat.raised = raised;
      pullAll();
      if (raised < MAP.zones.length) say('Safe zone! Rest here to heal.', 3);
    }
    for (const zone of MAP.zones) {
      const s = game.flags[zone.id];
      if (!combat.started.has(zone.id) && !s.raised && !s.locked && Math.hypot(px - zone.x, pz - zone.z) < zone.r) startWave(zone);
    }
    if (!combat.escape && raised === MAP.zones.length) {
      const [x, , z] = MAP.escape ?? MAP.spawn; // the minivan is parked where the night began
      combat.escape = { x, z, r: ESCAPE.radius, name: 'The minivan', progress: 0, since: game.time };
      combat.queue.length = 0;
      combat.trickleAt = game.time + 1.5;
      buildField(x, z, toVan);
      say('Everyone is awake! Run to the minivan', 4);
    }
    const { escape } = combat;
    if (escape && !combat.won) {
      const inside = Math.hypot(px - escape.x, pz - escape.z) < escape.r;
      escape.progress = Math.max(0, Math.min(1, escape.progress + (inside ? dt : -dt) / ESCAPE.seconds));
      if (escape.progress >= 1) {
        combat.won = true;
        for (const e of enemies) if (e.active && e.state !== 'die') { e.state = 'die'; e.t = 0; }
      }
    }
    if (!combat.won) {
      const chasing = enemies.filter((e) => e.active && e.state !== 'wait' && e.state !== 'die').length;
      const next = combat.queue[0];
      if (next && game.time >= next.at && (chasing < CAP || DINOS[next.type].boss) && spawnFromRaid(next)) combat.queue.shift();
      else if (next && game.time >= next.at && chasing < CAP && !DINOS[next.type].boss) combat.queue.push(combat.queue.shift()); // pool is full: change the order
      trickle(px, pz, chasing);
    }
    shoot(dt, px, pz);
    gear(px, pz);
    updateWorld(dt, px, pz);
    updateRewards(dt, px, pz);
    updateAbility(px, pz);
    updatePickups(dt, px, pz, collect);
    if (!combat.won) checkLevel();
    const heal = (game.time - combat.hurtAt > stats.regenDelay ? stats.regen : 0) + (isSafe(px, pz) ? SAFE.heal : 0);
    combat.hp = Math.min(stats.maxHp, combat.hp + heal * dt);
  }
  for (const e of enemies) if (e.active) updateEnemy(e, dt, px, pz);
  updateGlobs();
}
