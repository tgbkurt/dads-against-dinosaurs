// Dinosaurs, gangs waiting on the route, flag waves and the dad's automatic fire.
// Runs on the rescue maps only. ?dinos=0 turns it off.
import * as THREE from 'three';
import { game } from './state.js';
import { HALF } from '../level/maps/builder.js';
import { MAP } from '../level/maps/index.js';
import { resetSkills, untouchable, updateAbility } from './skills.js';
import { ELITE, footing, resetWorld, updateWorld, world } from './world.js';
import { gates, rewards, updateRewards } from './gates.js';
import { count, finish, GOALS, meta } from './meta.js';
import { checkLevel, closeRewards, drop, goldenCards, offerBonus, offerRewards, progress, pullAll, resetProgress, stats, UPGRADES, updatePickups } from './progress.js';
import { CAMERA } from '../config.js';
import { settings } from './settings.js';
import { NOTICE, notices, pickPrey, steerDino } from './ai/dinos.js';
import { coop, dads, distanceTo, freshSelf, lead, nearestPlayer, partner, players, viewCentre } from './dads.js';
import { updateTalk } from './talk.js';
import { bossDamage, clearBoss, setupBosses, updateBoss, updateStrikes, wakeBoss } from './bosses.js';
import { barricades, damage as damageBarricade, gapTo, resetBarricades, resetWaves, SIEGE, target as siegeTarget, updateWaves, waves } from './waves.js';
import { BIG, enlarge } from './big.js';

const params = new URLSearchParams(window.location.search);
export const COMBAT = !!MAP && params.get('dinos') !== '0';
const WAVE_MAP = MAP?.mode === 'waves';

const SIEGE_BOSS = { kevin: 0.35, doug: 0.85, duo: 1.4 }; // share of their health as a flag's guard; duo: more for two
// speed in m/s, range is the attack distance, pool is the most alive at once, xp is the caps it drops,
// threat is how many metres closer it counts when the gun picks a target
export const DINOS = {
  compy: { file: 'Compy', hp: 14, speed: 4.6, damage: 2.6, threat: 0, range: 1.0, radius: 0.4, scale: 1.6, run: 2.8, hit: 0.224, attack: 0.53, die: 0.9, pool: 120, xp: 1 },
  raptor: { file: 'Raptor_OfficeWorker', hp: 46, speed: 5.4, damage: 6.5, threat: 1, range: 1.7, radius: 0.6, scale: 1, run: 3.18, hit: 0.308, attack: 0.73, die: 1.2, pool: 45, xp: 3 },
  pachy: { file: 'Pachy_Salesman', hp: 120, speed: 4.4, damage: 10.4, threat: 1.5, range: 1.7, radius: 0.7, scale: 1, run: 2.89, hit: 0.45, attack: 0.9, die: 1.2, pool: 6, xp: 8 },
  // roles: the spitter keeps its distance, the bomber runs in and blows up, the caller sends for more
  dilo: { file: 'Dilo_Spitter', hp: 40, speed: 4.2, damage: 10.4, threat: 2, range: 9, radius: 0.6, scale: 1, run: 2.81, hit: 0.5, attack: 1, die: 1.2, pool: 5, xp: 4, keep: 6, wait: 2.8, splash: 1.5, flight: 0.95 },
  bomber: { file: 'Kevin_CoffeeBreak', hp: 34, speed: 6, damage: 18.2, threat: 3, range: 1.9, radius: 0.6, scale: 1, run: 3.18, hit: 0.9, attack: 0.95, die: 1.2, pool: 5, xp: 4, blast: 2.8 },
  caller: { file: 'Parasaur_Caller', hp: 170, speed: 4, damage: 0, threat: 2.5, range: 12, radius: 0.8, scale: 1.15, run: 3.03, hit: 3, attack: 3.6, die: 1.2, pool: 2, xp: 14, keep: 8, wait: 7 },
  gary: { file: 'Boss_Gary', boss: 'Gary', hp: 3000, speed: 3.2, damage: 18.2, threat: 2.5, range: 3.8, radius: 1.6, scale: 1, run: 1.28, hit: 0.55, attack: 1.1, die: 1.5, pool: 1 },
  linda: { file: 'Boss_Linda', boss: 'Linda', hp: 3600, speed: 4.6, damage: 13, threat: 2.5, range: 2.4, radius: 0.9, scale: 1.3, run: 6, hit: 0.715, attack: 1.3, die: 1.6, pool: 1 },
  kevin: { file: 'Boss_Kevin', boss: 'Kevin', hp: 5400, speed: 4.4, damage: 14.3, threat: 2.5, range: 2.6, radius: 1.1, scale: 2, run: 3.18, hit: 0.308, attack: 0.73, die: 1.2, pool: 1 },
  msrex: { file: 'Boss_MsRex', boss: 'Ms. Rex', hp: 4600, speed: 3.8, damage: 19.5, threat: 2.5, range: 4.2, radius: 1.8, scale: 0.8, run: 2.98, hit: 0.504, attack: 1.2, die: 1.7, pool: 1 },
  // Ankylosaurus: slow, armoured (bosses.js) and most dangerous at the tail end
  doug: { file: 'Boss_Doug', boss: 'Doug', hp: 3800, speed: 2.7, damage: 19, threat: 2.5, range: 3.6, radius: 1.7, scale: 0.9, run: 0.89, hit: 0.715, attack: 1.3, die: 1.7, pool: 1 },
  // Spinosaurus: holds lanes and clears his sides with the tail. Therizinosaurus: slow, with the longest reach
  spino: { file: 'Boss_Spino', boss: 'Spino', hp: 3600, speed: 3.6, damage: 17, threat: 2.5, range: 3.6, radius: 1.6, scale: 0.9, run: 1.74, hit: 0.45, attack: 1, die: 1.7, pool: 1 },
  theri: { file: 'Boss_Theri', boss: 'Theri', hp: 4600, speed: 2.6, damage: 18, threat: 2.5, range: 4.8, radius: 1.5, scale: 0.85, run: 1.57, hit: 0.576, attack: 1.2, die: 1.8, pool: 1 },
};
// In the wave mode Kevin is only half-way, and Doug comes without a flag to sleep on.
if (WAVE_MAP) for (const boss of ['kevin', 'doug']) DINOS[boss].hp = Math.round(DINOS[boss].hp * SIEGE_BOSS[boss] * (partner ? SIEGE_BOSS.duo : 1));
// A boss hit is in slow motion: you can walk out until the red circle on the ground fills up (Gear.jsx).
export const BOSS_SLOW = 1.8;
for (const spec of Object.values(DINOS)) if (spec.boss) { spec.hit *= BOSS_SLOW; spec.attack *= BOSS_SLOW; }
// Two dads shoot twice as much, so there are more dinosaurs and they take more.
export const DUO = partner ? { hp: 2.1, boss: 2.4, more: 1.7 } : { hp: 1, boss: 1, more: 1 };
enlarge(DINOS, !!partner); // on a big map: larger, tougher, and they leap (big.js)
for (const spec of Object.values(DINOS)) spec.hp = Math.round(spec.hp * (spec.boss ? DUO.boss : DUO.hp));
// how many small ones there are, compared with one dad on an ordinary map
const HERD = DUO.more * (BIG?.fewer ?? 1);
export const REACH = 0.5; // a hit still lands this far beyond the range
// The salesman lowers his head and runs down a lane: `wind` seconds of warning, then `time` seconds of running.
export const CHARGE = { from: 3.5, to: 9, wind: 0.75, time: 0.7, speed: 13, damage: 15.6, width: 1.1, wait: 6 };
// Everything that lingers on a dinosaur. Fire on a chilled one (or the other way round) bursts into steam;
// a dazed one takes more damage from everything.
// Kevin puts it to the vote: he stands still and takes more damage meanwhile. Shoot off `deny` of his health and the
// motion falls, which leaves him dazed; otherwise the interns come running.
export const VOTE = { first: 4, every: 10, seconds: 2.8, near: 13, weak: 1.6, deny: 0.09, interns: 6, rage: 4, dazed: 4 };
export const STATUS = { burn: 3, burnEvery: 0.5, burnDamage: 6, spread: 2.6, steam: 34, steamRadius: 2.8, dazed: 1.5, shatter: 22, shatterRadius: 2.4,
  conduct: 24, conductRadius: 4, conductMost: 5, overload: 30, overloadRadius: 2.4 }; // electricity on a chilled or a burning one
// After the last flag the dad runs back to the minivan while the whole neighbourhood comes after him.
export const ESCAPE = { radius: 4.5, seconds: 2.5, every: 1.6, pack: 14, most: 90 };
// A dad without health is down. The other one gets him up by standing next to him; the map is lost when both are down.
export const REVIVE = { radius: 2.4, seconds: 3, hp: 0.4 };
export const HITBOX = 0.25; // the dad's own size for paint, charges and blasts: smaller than he looks
// Who guards the last flag of each map.
export const GUARDS = { 'trout-lake': 'gary', kitsilano: 'linda', downtown: 'msrex', chinatown: 'kevin', gastown: 'doug', granville: 'spino', stanley: 'theri', 'trout-lake-big': 'gary' };
export const BOSS = GUARDS[MAP?.id];

// Nothing roams between the flags: groups stand waiting along the route, so that a cleared place stays quiet.
// apart: metres between two groups; spawnAt, flag: how far from where the night starts and from a flag's ring the
// nearest one stands; appear: a group is put there when a dad comes this near (further than the screen shows).
export const CAMPS = { apart: 24, spawnAt: 22, flag: 12, appear: 44 };
const CAMP_KINDS = [ // taken in turn, so that the next group is not the last one again
  { compy: 7, raptor: 2 }, { compy: 5, raptor: 1, dilo: 1 }, { compy: 4, raptor: 3 }, { compy: 7, bomber: 1 }, { compy: 5, raptor: 2, pachy: 1 },
];
// A fight is over when nothing that is after the dads is this near and no wave is on its way, for `for` seconds.
export const CALM = { near: 15, for: 1.2 };
// Standing by a flag: how long it takes (the last one is shorter, its boss is the test), at which part of it each surge
// starts, seconds of warning, sides per surge for the first, second and later flags, and how close nothing may appear.
export const STAND = { seconds: 25, final: 10, surgeAt: [0, 0.3, 0.62] };
export const SURGE = { warn: 2.5, gap: 0.16, grow: 1.45, rush: 9, clear: 12, sides: [[1, 1, 1], [2, 2, 2], [2, 2, 3]] };
// Every raised flag makes the ordinary dinosaurs hit this much harder; bosses keep their own numbers.
// The first stand has nothing else going on: its dinosaurs start at the nearest hidden spot and file in one by one.
export const FIRST = { from: 12, gap: 0.42 };
// From the second flag on, one or two small dinosaurs in the ring only slow the flag instead of stopping it; in a
// stand that has dragged on for `long` seconds, up to four.
// Charging dinosaurs run over their own side too: each one in the lane once per charge. Never a boss; golden ones are not thrown.
export const BOWL = { damage: 40, daze: 1, fling: 11 };
// One more surge at a raised flag (not the last) for two rewards instead of one. The flag's safe zone waits until it is over.
// leave: seconds with no player in the ring that lose it; more: size against the stand's last surge; golden: how often a
// won one offers an evolution; bite: how much harder ordinary dinosaurs hit while it runs.
export const OVERTIME = { seconds: 15, leave: 2, more: 2, bite: 2, golden: 0.1 };
export const DRAG = { few: 2, many: 4, long: 35, rate: 0.5, small: 60 * DUO.hp }; // small: health below this; a partner scales it like the dinosaurs'
// Aiming as a choice: three dinosaurs that pay off when the player points at them at the right moment.
export const CHOICE = {
  most: 2, near: 30, // no more than this many of the three up and after the dads at once; a bomber's mark shows this near
  leave: 3, close: 3.5, // the second dad leaves them alone until the player's cone has been off them this long
  bomb: { r: 4.5, damage: 90, pack: 3 }, // shot down: its own blast; marked while this many others stand in it
  call: { deny: 0.15, dazed: 3, more: 5 }, // share of its health that cuts the call off
  miss: { seconds: 1.8, weak: 2 }, // the salesman after a charge that hit nobody
};
const CHOOSY = new Set(['bomber', 'caller', 'pachy']);
export const PRESSURE = { perFlag: 0.65 };
// What a raised flag pays: the player picks one. The zapper hits the nearest dinosaur now and then.
export const ZAPPER = { seconds: 30, every: 0.4, damage: 18, reach: 9 };
// The area around a raised flag is a safe zone: the dad heals, dinosaurs slow down.
export const SAFE = { margin: 1.5, heal: 14, slow: 0.5 };
export const SHOTS = 10; // most bullet trails drawn at once
// How a kill feels. Small ones are thrown back and puff into dust; a big one also holds the dinosaurs still for a
// moment (the dads keep moving), at most once every `every` seconds. `fling` is the speed of the throw.
export const KILL = { fling: 13, eliteFling: 8, pops: 40, popSeconds: 0.35, hold: 0.04, every: 0.6, bigHp: 120 };
const CAP = Math.round(28 * HERD); // most dinosaurs attacking at once (waves wait)
// While the last flag goes up, more keep coming once the wave is through. The boss waits there from the start.
const REINFORCE = { every: 8, size: 7 };
const GUARD = 14; // the boss gets up at this distance, once the other flags are up

// ---- grid: which cells can be walked and which block fire, from the collision boxes ----
const CELL = 1;
let fieldAge = 0;
export const N = (HALF * 2) / CELL;
export const index = (x, z) => {
  const i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL);
  return i < 0 || j < 0 || i >= N || j >= N ? -1 : i + j * N;
};
export const centre = (k) => [(k % N) * CELL - HALF + CELL / 2, Math.floor(k / N) * CELL - HALF + CELL / 2];
export const walk = new Uint8Array(N * N);
export const wall = new Uint8Array(N * N);
const openWalk = new Uint8Array(N * N), openWall = new Uint8Array(N * N); // the same with every barricade open
const openRoomy = new Uint8Array(N * N); // cells with room for a big body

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
  if (BIG) {
    openRoomy.fill(1);
    for (const c of MAP.colliders.slice(1)) {
      for (let k = 0; k < N * N; k++) {
        const [x, z] = centre(k), dx = Math.abs(x - c.x), dz = Math.abs(z - c.z);
        if (c.r !== undefined ? Math.hypot(dx, dz) < c.r + BIG.clear : dx < c.hx + BIG.clear && dz < c.hz + BIG.clear) openRoomy[k] = 0;
      }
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
  for (const b of barricades) { // the wave mode's: they stop feet, not shots
    if (b.state === 'wrecked') continue;
    for (let k = 0; k < N * N; k++) {
      const [x, z] = centre(k);
      if (Math.abs(x - b.x) < b.w / 2 + 0.4 && Math.abs(z - b.z) < b.d / 2 + 0.4) walk[k] = 0;
    }
  }
  fieldAge = 0;
}

// Distance field outwards from the dads who are standing: dinosaurs walk around walls.
export const field = new Int32Array(N * N), toVan = new Int32Array(N * N);
const toLead = new Int32Array(N * N);
const queue = new Int32Array(N * N);
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function nearestOpen(x, z, ok = (k) => walk[k]) {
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

/** `from` is a list of {x, z}; every cell gets its distance to the nearest of them. */
export function buildField(from, field) {
  field.fill(-1);
  let tail = 0;
  for (const { x, z } of from) {
    const start = nearestOpen(x, z);
    if (start < 0 || field[start] === 0) continue;
    field[start] = 0;
    queue[tail++] = start;
  }
  for (let head = 0; head < tail; head++) {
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
  return k >= 0 && field[k] >= 0 && field[k] < most;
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

/** The next cell on the way to the lead, for the partner; null when he stands in it or there is no way. */
let leadAt = -1;
export function guide(x, z) {
  if (game.time - leadAt > 0.25 || game.time < leadAt) { leadAt = game.time; buildField([lead.body.position], toLead); }
  const k = nearestOpen(x, z, (c) => toLead[c] >= 0);
  if (k < 0) return null;
  if (k !== index(x, z)) return centre(k); // caught between two cells: back onto the way first
  const i = k % N, j = (k / N) | 0;
  let best = k;
  for (const [di, dj] of STEPS) {
    const a = i + di, b = j + dj, q = a + b * N;
    if (a < 0 || b < 0 || a >= N || b >= N || toLead[q] < 0 || toLead[q] >= toLead[best] || !walk[i + b * N] || !walk[a + j * N]) continue;
    best = q;
  }
  return best === k ? null : centre(best);
}
export const openGround = (x, z) => { const k = index(x, z); return k >= 0 && !!walk[k]; };
export const clearWalk = (ax, az, bx, bz) => clear(walk, 1, ax, az, bx, bz);

export function clear(grid, open, ax, az, bx, bz) {
  if (grid === walk) return clearCells(grid, open, ax, az, bx, bz);
  const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
  for (let s = 1; s < steps; s++) {
    const k = index(ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps);
    if (k >= 0 && grid[k] !== open) return false;
  }
  return true;
}

// Every cell the line passes through, except the ones it starts and ends in. Sampled points miss the corner of a
// wall, and a dinosaur sent along such a line stops against it or goes to and fro in front of it.
function clearCells(grid, open, ax, az, bx, bz) {
  const x = (ax + HALF) / CELL, z = (az + HALF) / CELL, u = (bx + HALF) / CELL, v = (bz + HALF) / CELL;
  let i = Math.floor(x), j = Math.floor(z);
  const ei = Math.floor(u), ej = Math.floor(v), si = u > x ? 1 : -1, sj = v > z ? 1 : -1;
  const di = 1 / Math.abs(u - x), dj = 1 / Math.abs(v - z); // Infinity when the line does not move that way
  let ti = u === x ? Infinity : (si > 0 ? i + 1 - x : x - i) * di, tj = v === z ? Infinity : (sj > 0 ? j + 1 - z : z - j) * dj;
  while (Math.min(ti, tj) <= 1) {
    if (ti < tj) { i += si; ti += di; } else { j += sj; tj += dj; }
    if (i === ei && j === ej) return true;
    if (i >= 0 && j >= 0 && i < N && j < N && grid[i + j * N] !== open) return false;
  }
  return true;
}

// ---- state ----
export const enemies = [];
// What the whole fight shares, plus the lead's own part (freshSelf in dads.js), so combat.hp is his health.
export const combat = Object.assign(lead.self, freshSelf(), {
  dead: false, won: false, kills: 0, goals: 0, // dead: every dad is down; goals: how many of meta.fresh were announced
  message: '', messageUntil: 0, started: new Set(), woken: new Set(), queue: [], boss: null,
  trickleAt: 0, moreAt: 0, packAt: 0, raised: 0, // trickleAt: the next pack on the run to the minivan; packAt: when the last one came
  camps: [], calmFor: 0, clearedAt: -99, fought: false, // groups not yet put on the map; the quiet after a fight
  escape: null, // the run to the minivan: {x, z, r, name, progress 0-1, since}
  arcs: [], // jumps of the jumper cables to draw: {x0, z0, x, z, at}
  warnings: [], // marks on the ground before something hits: {x, z, r, from, until, by} or a lane {x, z, angle, len, width, ...}
  globs: [], // paint in the air: {x0, z0, x, z, at, land}
  strikes: [], // the bosses' marks that are still to hit or still on the ground (bosses.js)
  blasts: [], // explosions to draw: {x, z, r, at, kind}
  stand: {}, standing: false, surge: null, // surges still to come per flag; the announced one: {at, zone, n, of, sides}
  rewardsDue: 0, reward: null, zapUntil: 0, zapAt: 0,
  rewardZones: [], rewardZone: null, prize: null, // the flags still to pay, the one being paid, a won Overtime's cards
  overtime: null, overtimeResult: null, // {zone, name, at, progress, seconds, away}; {won, zone, name, why, at}
  flagAt: {}, endedAt: null, record: null, coopUsed: false, // when each flag went up and when the run ended, in game.time
  waiting: [], waitingAt: 0, slowed: null, // dinosaurs held back by CHOICE.most; the flag a few are slowing
  pops: [], // dust where a dinosaur went down: {x, z, at, size}
  bigKill: null, hold: 0, heldAt: -1, // the last big one: {at, x, z, type, elite}; seconds the dinosaurs still hold
});

export const isSafe = (x, z) => MAP.zones.some((q) => game.flags[q.id].raised && combat.overtime?.zone !== q.id && Math.hypot(x - q.x, z - q.z) < q.r + SAFE.margin);
const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function resetCombat() {
  resetProgress();
  resetSkills();
  if (partner) Object.assign(partner.self, freshSelf());
  combat.strikes.length = 0;
  if (!MAP) return;
  resetBarricades();
  for (const d of dads) d.self.downs = 0;
  buildGrid();
  if (!COMBAT) return;
  resetWorld();
  for (const [type, spec] of Object.entries(DINOS)) {
    if (spec.boss && type !== BOSS && !(WAVE_MAP && (type === 'kevin' || type === 'doug'))) continue;
    for (let i = 0; i < spec.pool; i++) enemies.push({ type, active: false, state: 'off', x: 0, z: 0, facing: 0, hp: 0, t: 0, struck: false, speed: 0, gang: -1, stun: 0, hitAt: -1, smackAt: -1 });
  }
  MAP.gangs.forEach((g, gang) => {
    const members = [...Array(Math.round(6 * (BIG?.fewer ?? 1))).fill('compy'), 'raptor', 'raptor', ...(gang === 2 ? ['pachy'] : [])];
    members.forEach((type, i) => {
      const a = (i / members.length) * Math.PI * 2;
      const k = nearestOpen(g.x + Math.cos(a) * 1.8, g.z + Math.sin(a) * 1.8);
      if (k >= 0) spawn(type, ...centre(k), 'wait', gang);
    });
  });
  combat.camps = CAMP_SPOTS.map((c) => ({ ...c }));
  const last = MAP.zones.find((q) => q.final), at = BOSS && last ? nearestOpen(last.x, last.z) : -1;
  if (at >= 0) spawn(BOSS, ...centre(at), 'wait', 'boss');
  if (WAVE_MAP) resetWaves();
}
// Where the other waiting groups stand: along the map's walking route, worked out once.
function campSpots() {
  if (!COMBAT) return [];
  const taken = [...MAP.gangs], spots = [];
  const clearOf = (x, z) => Math.hypot(x - MAP.spawn[0], z - MAP.spawn[2]) >= CAMPS.spawnAt
    && MAP.zones.every((q) => Math.hypot(x - q.x, z - q.z) >= q.r + CAMPS.flag)
    && taken.every((q) => Math.hypot(x - q.x, z - q.z) >= CAMPS.apart);
  for (const { points } of MAP.paths) {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i], len = Math.hypot(bx - ax, bz - az);
      for (let d = 0; d < len; d += 2) {
        const x = ax + ((bx - ax) * d) / len, z = az + ((bz - az) * d) / len;
        if (!clearOf(x, z)) continue;
        const spot = { x, z, gang: MAP.gangs.length + spots.length, kind: spots.length % CAMP_KINDS.length };
        taken.push(spot);
        spots.push(spot);
      }
    }
  }
  return spots;
}
export const CAMP_SPOTS = campSpots();

// Puts a group on the map once a dad is on the way to it, which leaves the pools to the fight that is on.
function updateCamps() {
  combat.camps = combat.camps.filter((c) => {
    if (dads.every((d) => distanceTo(d, c.x, c.z) >= CAMPS.appear)) return true;
    const members = Object.entries(CAMP_KINDS[c.kind]).flatMap(([type, n]) => Array(Math.round(n * (type === 'compy' || type === 'raptor' ? HERD : 1))).fill(type));
    members.forEach((type, i) => {
      const a = i * 2.4, r = 0.8 + Math.sqrt(i) * 0.75; // a loose round crowd
      const k = nearestOpen(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r);
      if (k >= 0) spawn(type, ...centre(k), 'wait', c.gang);
    });
    return false;
  });
}

// Level-up cards wait for this: true once the dads have nothing on them for a moment.
function calm(dt) {
  const busy = WAVE_MAP ? waves.state === 'fight' : combat.queue.length > 0 || combat.waiting.length > 0
    || enemies.some((e) => e.active && e.state !== 'die' && e.state !== 'wait' && dads.some((d) => distanceTo(d, e.x, e.z) < CALM.near));
  if (busy) { combat.calmFor = 0; combat.fought = true; return false; }
  combat.calmFor += dt;
  if (combat.calmFor < CALM.for) return false;
  if (combat.fought) { combat.fought = false; combat.clearedAt = game.time; }
  return true;
}

export const MAP_END = MAP?.zones.find((q) => q.final); // the boss's flag
const bossAlive = () => enemies.some((e) => e.type === BOSS && e.active && e.state !== 'die');
/** The boss sleeps on the last flag until the others are up; nothing wakes or hurts him before. */
export const asleep = (e) => e.gang === 'boss' && e.state === 'wait' && MAP.zones.some((q) => q.final && game.flags[q.id].locked);

export function spawn(type, x, z, state = 'chase', gang = -1) {
  const e = enemies.find((q) => !q.active && q.type === type);
  if (!e) return null;
  Object.assign(e, { active: true, state, x, z, gang, hp: DINOS[type].hp, t: Math.random(), struck: false, stun: 0, hitAt: -1, smackAt: -1, speed: 0, facing: Math.random() * 6, lost: 0, next: 0, pushX: 0, pushZ: 0, chillUntil: 0, rageUntil: 0, burnUntil: 0, burnAt: 0, openUntil: 0, callHp: 0, mark: null, markAt: -99, nearAt: -99, coneAt: -99, elite: false, foe: null, ai: null, side: null, siege: null, born: game.time, lungeAt: 0 });
  return e;
}

export const say = (text, seconds = 2.5) => { combat.message = text; combat.messageUntil = game.time + seconds; };

// ---- where packs come from ----
// The map's raid arrows give the sides. Nothing appears on screen or close to a dad.
const SIDES = MAP ? [...new Map(MAP.raids.map((r) => { const len = Math.hypot(r.dx, r.dz); return [-r.dx / len, -r.dz / len]; }).map((s) => [s.map((v) => v.toFixed(2)).join(), s])).values()] : [];
// the other street directions, for when a barricade or a block shuts off the map's own
const COMPASS = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([x, z]) => !SIDES.some((s) => s[0] * x + s[1] * z > 0.9));
const shuffled = (list) => list.map((s) => [Math.random(), s]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);

const PITCH = (CAMERA.pitchDeg * Math.PI) / 180, YAW = (CAMERA.yawDeg * Math.PI) / 180, TAN = Math.tan((CAMERA.fov * Math.PI) / 360);
/** True if the camera, which follows the player, shows this spot (worked out for a 16:9 screen, with a margin). */
export function inView(x, z, margin = 1.06) {
  const { x: px, z: pz } = viewCentre();
  const back = [Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH)];
  const v = [x - px - back[0] * CAMERA.distance, 0.8 - back[1] * CAMERA.distance, z - pz - back[2] * CAMERA.distance];
  const depth = -(v[0] * back[0] + v[1] * back[1] + v[2] * back[2]);
  if (depth <= 0) return false;
  const across = v[0] * Math.cos(YAW) - v[2] * Math.sin(YAW);
  const up = -v[0] * Math.sin(YAW) * Math.sin(PITCH) + v[1] * Math.cos(PITCH) - v[2] * Math.cos(YAW) * Math.sin(PITCH);
  return Math.abs(up) < depth * TAN * margin && Math.abs(across) < depth * TAN * 1.75 * margin;
}
const hidden = (c) => { const [x, z] = centre(c); return field[c] >= 0 && field[c] < 90 && !inView(x, z) && dads.every((d) => distanceTo(d, x, z) >= SURGE.clear); };

// A walkable spot out of sight, going out from (cx, cz) towards one side; null if that side has none.
function spotFrom(cx, cz, [sx, sz], from = 14, spread = 5) {
  for (let d = from; d <= 44; d += 4) {
    const k = nearestOpen(cx + sx * d + (Math.random() - 0.5) * spread, cz + sz * d + (Math.random() - 0.5) * spread, hidden);
    if (k >= 0) return centre(k);
  }
  return null;
}

// The hidden spot with the shortest walk to a dad (give or take), if no side leads anywhere.
function anywhere() {
  const good = [];
  for (let k = 0; k < N * N; k++) if (hidden(k)) good.push(k);
  if (!good.length) return null;
  const near = good.reduce((a, k) => Math.min(a, field[k]), Infinity) + 6, close = good.filter((k) => field[k] <= near);
  return centre(close[Math.floor(Math.random() * close.length)]);
}

// Up to `count` different sides that lead somewhere, the map's own first; never all four, so one stays free.
function pickSides(cx, cz, count) {
  const good = [];
  for (const s of [...shuffled(SIDES), ...shuffled(COMPASS)]) {
    if (good.length >= Math.min(count, 3)) break;
    if (spotFrom(cx, cz, s)) good.push(s);
  }
  if (good.length) return good;
  const at = anywhere();
  if (!at) return [SIDES[0]];
  const len = Math.hypot(at[0] - cx, at[1] - cz) || 1;
  return [[(at[0] - cx) / len, (at[1] - cz) / len]];
}

// ---- flag stands ----
// The first step on a flag starts its stand: three surges, announced, at the start and as the flag climbs. Each later
// flag is bigger and comes from more sides. The last flag gets one big wave and the boss rule.
// The side whose hidden spot is the shortest walk away (give or take a few steps).
function nearestSide(cx, cz) {
  const found = [...SIDES, ...COMPASS].map((s) => ({ s, at: spotFrom(cx, cz, s, FIRST.from, 3) })).filter((q) => q.at);
  if (!found.length) return pickSides(cx, cz, 1);
  for (const q of found) q.steps = field[index(...q.at)];
  const best = Math.min(...found.map((q) => q.steps));
  return [shuffled(found.filter((q) => q.steps <= best + 4).map((q) => q.s))[0]];
}

function startWave(zone) {
  combat.started.add(zone.id);
  const n = combat.started.size;
  const list = [];
  const grow = n > 1 ? SURGE.grow : 1;
  for (let i = 0; i < (12 + n * 4) * HERD * grow; i++) list.push('compy');
  for (let i = 0; i < (3 + n * 2) * HERD * grow; i++) list.splice((i * 4 + 3) % list.length, 0, 'raptor');
  for (let i = 1; i <= n; i++) list.push('pachy');
  const mix = (type, count) => { for (let i = 0; i < count; i++) list.splice(Math.floor(((i + 0.6) / count) * list.length), 0, type); };
  mix('dilo', n);
  mix('bomber', n);
  if (n > 1) mix('caller', 1);
  if (zone.final) {
    const sides = pickSides(zone.x, zone.z, 3);
    list.forEach((type, i) => combat.queue.push({ type, zone, side: sides[i % sides.length], at: game.time + 0.6 + i * 0.4 }));
    say('Final wave!');
    return;
  }
  const third = Math.ceil(list.length / 3);
  combat.stand[zone.id] = { n, next: 0, since: game.time, chunks: [list.slice(0, third), list.slice(third, third * 2), list.slice(third * 2)] };
}

function surge(zone) {
  const stand = combat.stand[zone.id], i = stand.next++;
  const first = stand.n === 1;
  const sides = first ? nearestSide(zone.x, zone.z) : pickSides(zone.x, zone.z, SURGE.sides[Math.min(stand.n, SURGE.sides.length) - 1][i]);
  const at = game.time + SURGE.warn;
  stand.lastSides = sides.length;
  combat.surge = { at, zone: zone.id, n: i + 1, of: stand.chunks.length, sides: sides.map(([x, z]) => ({ x, z })) };
  stand.chunks[i].forEach((type, k) => combat.queue.push({ type, zone, side: sides[k % sides.length], at: at + k * (first ? FIRST.gap : SURGE.gap), from: first ? FIRST.from : undefined }));
  say(`Surge ${i + 1} of ${stand.chunks.length}: ${zone.name}`, SURGE.warn);
}

// ---- Overtime ----
const inRing = (zone) => players().some((d) => !d.self.down && distanceTo(d, zone.x, zone.z) < zone.r);

/** The flag whose reward screen is open, if it can be traded for Overtime right now; else null. */
export function overtimeOffered() {
  const zone = combat.rewardZone;
  if (!zone || !progress.choices || !UPGRADES[progress.choices[0]].reward || progress.picks > 1) return null;
  if (combat.overtime || combat.won || combat.dead || dads.some((d) => d.self.down) || !inRing(zone)) return null;
  return zone;
}

/** Gives up the reward on the screen for one more surge. True if it started. */
export function startOvertime() {
  const zone = overtimeOffered();
  if (!zone) return false;
  combat.rewardZone = null;
  combat.overtime = { zone: zone.id, name: zone.name, at: game.time, progress: 0, seconds: OVERTIME.seconds, away: 0 };
  combat.overtimeResult = null;
  closeRewards();
  const stand = (combat.stand[zone.id] ??= { n: 1, next: 0, chunks: [['compy', 'compy', 'compy', 'compy', 'compy', 'raptor']] });
  stand.since = game.time; // the few that only slow the flag are counted from here again
  const last = stand.chunks.at(-1), first = stand.n === 1;
  const sides = first ? nearestSide(zone.x, zone.z) : pickSides(zone.x, zone.z, stand.lastSides ?? SURGE.sides.at(-1)[0]);
  const at = game.time + SURGE.warn;
  combat.surge = { at, zone: zone.id, n: 1, of: 1, sides: sides.map(([x, z]) => ({ x, z })), overtime: true };
  for (let k = 0; k < Math.round(last.length * OVERTIME.more); k++) {
    combat.queue.push({ type: last[k % last.length], zone, side: sides[k % sides.length], at: at + k * (first ? FIRST.gap : SURGE.gap), from: first ? FIRST.from : undefined, overtime: true });
  }
  say(`Overtime at ${zone.name}!`, SURGE.warn);
  return true;
}

function endOvertime(won, why = null) {
  const { zone, name } = combat.overtime;
  combat.overtime = null;
  combat.overtimeResult = { won, zone, name, why, at: game.time };
  if (won) {
    const gold = Math.random() < OVERTIME.golden ? goldenCards() : [];
    const golden = gold.length ? gold[Math.floor(Math.random() * gold.length)] : null;
    combat.prize = { cards: ['aidkit', 'zapper', golden ?? 'bonus'], golden, picks: 2 }; // the golden card takes the extra card's place
    say('Overtime won! Pick two rewards', 3);
    return;
  }
  combat.queue = combat.queue.filter((q) => !q.overtime);
  combat.waiting = combat.waiting.filter((q) => !q.overtime);
  if (combat.surge?.overtime) combat.surge = null;
  say('Overtime lost. The flag stays up', 3);
}

function updateOvertime(dt) {
  const run = combat.overtime;
  if (!run) return;
  const zone = MAP.zones.find((q) => q.id === run.zone), inside = inRing(zone);
  run.away = inside ? 0 : run.away + dt;
  if (dads.some((d) => d.self.down)) { endOvertime(false, 'down'); return; }
  if (run.away >= OVERTIME.leave) { endOvertime(false, 'left'); return; }
  run.share = flow(zone); // 1, DRAG.rate or 0: the clock stops and slows like the flag
  if (inside) run.progress = Math.min(run.seconds, run.progress + dt * run.share);
  if (run.progress >= run.seconds) endOvertime(true);
}

// everyone who is up and on the way counts, however far: they all end up at the dads
const choosyOut = () => enemies.filter((e) => e.active && CHOOSY.has(e.type) && e.state !== 'die' && e.state !== 'wait').length;

function spawnFromRaid(item) {
  const { zone, type } = item;
  if (CHOOSY.has(type) && choosyOut() >= CHOICE.most) { combat.waiting.push(item); return true; }
  if (!enemies.some((q) => !q.active && q.type === type)) return null; // none free: no need to look for a spot
  const side = item.side ?? SIDES[Math.floor(Math.random() * SIDES.length)];
  let at = spotFrom(zone.x, zone.z, side, item.from, item.from ? 3 : 5);
  const others = at ? [] : [...SIDES, ...COMPASS];
  for (let i = 0; !at && i < others.length; i++) at = spotFrom(zone.x, zone.z, others[i]);
  at ??= anywhere();
  const e = at ? spawn(type, ...at) : null;
  if (e && combat.started.size > 1) e.rageUntil = game.time + SURGE.rush; // after the first flag they come running
  return e;
}

/** How fast the flag rises with a dad in its zone: 1, DRAG.rate with a few small dinosaurs in it, or 0. */
export function flow(zone) {
  if (!COMBAT) return 1;
  if (zone.final && (!combat.started.has(zone.id) || bossAlive())) return 0;
  const inside = enemies.filter((e) => e.active && e.state !== 'die' && Math.hypot(e.x - zone.x, e.z - zone.z) < zone.r + 0.5);
  if (!inside.length) return 1;
  const stand = combat.stand[zone.id];
  if (!stand || stand.n < 2) return 0;
  const few = game.time - stand.since > DRAG.long ? DRAG.many : DRAG.few;
  return inside.length <= few && inside.every((e) => DINOS[e.type].hp < DRAG.small * (BIG?.tough ?? 1) && !e.elite) ? DRAG.rate : 0;
}
/** True while the flag stands still. */
export const contested = (zone) => flow(zone) === 0;

// The run to the minivan: everyone is awake, and packs keep coming.
function trickle(px, pz, chasing) {
  if (!combat.escape || game.time < combat.trickleAt) return;
  combat.trickleAt = game.time + ESCAPE.every;
  if (chasing <= ESCAPE.most) spawnPack(px, pz, Math.round(ESCAPE.pack * (BIG?.fewer ?? 1)), 2);
}

export function spawnPack(px, pz, size, count = 1) {
  combat.packAt = game.time;
  const sides = pickSides(px, pz, count);
  let special = game.time > 45 && Math.random() < 0.45 ? (Math.random() < 0.5 ? 'dilo' : 'bomber') : null;
  if (special === 'bomber' && choosyOut() >= CHOICE.most) special = null;
  const spots = sides.map((s) => spotFrom(px, pz, s, 18)).filter(Boolean);
  if (!spots.length) { const at = anywhere(); if (!at) return; spots.push(at); }
  for (let i = 0; i < size; i++) {
    const [x, z] = spots[i % spots.length];
    const k = nearestOpen(x + (Math.random() - 0.5) * 6, z + (Math.random() - 0.5) * 6, hidden);
    if (k >= 0) spawn(i === 0 && special ? special : i % 4 === 3 ? 'raptor' : 'compy', ...centre(k));
  }
}

const over = (won) => {
  combat.endedAt = game.time; // the clock goes on behind the end screen; this is the run's time
  finish({ won, map: MAP.id, kills: combat.kills, flags: combat.raised, jobs: world.done, stashes: rewards.filter((r) => r.taken).length,
    time: game.time, flagTimes: MAP.zones.map((q) => combat.flagAt[q.id] ?? 0), mode: combat.coopUsed ? 'coop' : partner ? 'partner' : 'alone' });
  combat.record = meta.record; // {time, best, ...} after a win (meta.js), else null
};

// A short immunity after a hit, so that health does not melt away inside a pack.
const GRACE = 0.5;
export function hurt(amount, type, d = lead) {
  const { self, stats, skills, body: { position } } = d;
  if (self.down || combat.dead || combat.won || untouchable(d) || game.time - self.hurtAt < GRACE) return;
  amount *= stats.armor * (WAVE_MAP && partner ? SIEGE.duo.bite : 1) * (DINOS[type] && !DINOS[type].boss ? (1 + (BIG?.perFlag ?? PRESSURE.perFlag) * combat.raised) * (combat.overtime ? OVERTIME.bite : 1) : 1);
  self.hp = Math.max(0, self.hp - amount);
  self.hurtAt = game.time;
  self.hurtBy[type] = (self.hurtBy[type] ?? 0) + amount; // read by the balance script
  if (self.hp > 0) return;
  if (stats.revive) { // the spare tire
    stats.revive = 0;
    self.hp = stats.maxHp / 2;
    skills.safeUntil = game.time + 2;
    around(position.x, position.z, 5, (e) => stun(e, 1.5));
    say('Good thing you kept that spare tire', 3);
    return;
  }
  Object.assign(self, { down: true, downAt: game.time, revive: 0, target: null, shooting: false, downs: (self.downs ?? 0) + 1 });
  if (dads.some((o) => !o.self.down)) { say(d === lead ? `You are down! ${partner.name} is coming` : `${d.name} is down! Stand next to him`, 3); return; }
  combat.dead = true;
  over(false);
}

function getUp(d) {
  Object.assign(d.self, { down: false, upAt: game.time, revive: 0, hp: d.stats.maxHp * REVIVE.hp });
  d.skills.safeUntil = game.time + 2;
}

// Someone standing next to a dad who is down gets him up; it slips back when he has to leave.
function updateDown(dt) {
  for (const d of dads) {
    if (!d.self.down) continue;
    const { x, z } = d.body.position, helped = dads.some((o) => !o.self.down && distanceTo(o, x, z) < REVIVE.radius);
    // in the wave mode two dads pay for every fall: each time it takes longer to get him up
    const seconds = REVIVE.seconds + (WAVE_MAP && partner ? SIEGE.duo.slower * (d.self.downs - 1) : 0);
    d.self.revive = Math.max(0, d.self.revive + (helped ? dt : -dt / 2) / seconds);
    if (d.self.revive >= 1) getUp(d);
  }
}

/** Which dad a dinosaur goes for; the rules are in ai/dinos.js. */
export const chooseFoe = (e) => pickPrey(e, dads);

// Whose weapon is at work: decides which cards count for a hit and from where it pushes.
let by = lead;
function as(d, act) {
  const before = by;
  by = d;
  act();
  by = before;
}

function turnTo(e, angle, dt) {
  e.facing += Math.atan2(Math.sin(angle - e.facing), Math.cos(angle - e.facing)) * Math.min(1, dt * 10);
}

function move(e, dx, dz) {
  const open = (x, z) => { const k = index(x, z); return k >= 0 && walk[k]; };
  // a big one keeps its body out of the walls where it can; where it cannot (a narrow way) it walks as the others do
  if (BIG && e.state === 'chase') {
    const roomy = (x, z) => { const k = index(x, z); return k >= 0 && walk[k] && openRoomy[k]; };
    if (roomy(e.x, e.z) && !roomy(e.x + dx, e.z + dz)) {
      const half = Math.hypot(dx, dz) * 0.5;
      if (Math.abs(dx) >= half && roomy(e.x + dx, e.z)) { e.x += dx; return; }
      if (Math.abs(dz) >= half && roomy(e.x, e.z + dz)) { e.z += dz; return; }
    }
  }
  const stuck = !open(e.x, e.z);
  if (stuck || open(e.x + dx, e.z + dz)) { e.x += dx; e.z += dz; }
  else if (open(e.x + dx, e.z)) e.x += dx;
  else if (open(e.x, e.z + dz)) e.z += dz;
  else { // wedged into a corner: edges back towards the middle of its own cell
    const [x, z] = centre(index(e.x, e.z)), d = Math.hypot(x - e.x, z - e.z), step = Math.min(d, Math.hypot(dx, dz));
    if (d > 0.001) { e.x += ((x - e.x) / d) * step; e.z += ((z - e.z) / d) * step; }
  }
}

function wake(gang) { // true: one of the map's gangs, woken for the first time
  const first = gang >= 0 && !combat.woken.has(gang);
  combat.woken.add(gang);
  for (const q of enemies) {
    if (!q.active || q.gang !== gang || q.state !== 'wait') continue;
    q.state = 'chase';
    if (gang === 'boss') { combat.boss = q; wakeBoss(q); q.voteAt = game.time + VOTE.first; say(`${DINOS[q.type].boss} guards the last flag!`, 3); } // from here on he has his health bar and music
  }
  return first;
}

const UNSEEN = 30; // further than this from both dads nothing is on the screen
const QUEUE = 6; // this close to a dad they line up behind each other instead of walking around
const SLIDE = 9; // how fast a push dies down; pushes are speeds, so dinosaurs slide back instead of jumping

/** Dazes a dinosaur and breaks off what it was doing. */
export function stun(e, seconds) {
  if (e.state === 'die' || e.state === 'move' || e.state === 'roar' || asleep(e)) return; // a boss's big move is not broken off
  e.stun = Math.max(e.stun, seconds * (DINOS[e.type].boss ? 0.4 : 1));
  if (e.state === 'wait') wake(e.gang);
  if (e.state === 'attack' || e.state === 'charge' || e.state === 'lunge') { e.state = 'chase'; e.t = 0; }
}

const burning = (e) => game.time < e.burnUntil, chilled = (e) => game.time < e.chillUntil;
function steam(e) {
  count('bursts');
  e.burnUntil = e.chillUntil = 0;
  combat.blasts.push({ x: e.x, z: e.z, r: STATUS.steamRadius, at: game.time, kind: 'steam' });
  around(e.x, e.z, STATUS.steamRadius, (q) => hit(q, STATUS.steam * by.stats.burst, 1));
}
export function ignite(e) {
  if (e.state === 'die') return;
  if (chilled(e)) { steam(e); return; }
  if (!burning(e)) e.burnAt = game.time + STATUS.burnEvery;
  e.burnUntil = game.time + STATUS.burn;
  e.burnBy = by;
}
export function chill(e, seconds) {
  if (e.state === 'die') return;
  if (burning(e)) { steam(e); return; }
  e.chillUntil = Math.max(e.chillUntil, game.time + seconds * (DINOS[e.type].boss ? 0.5 : 1));
}

/** Electricity sets off what lingers: from a chilled dinosaur it arcs to those around it and dazes them, a burning one blows up. */
export function shock(e) {
  if (chilled(e)) {
    e.chillUntil = 0;
    count('bursts');
    let left = STATUS.conductMost;
    around(e.x, e.z, STATUS.conductRadius, (q) => {
      if (q === e || left-- <= 0) return;
      combat.arcs.push({ x0: e.x, z0: e.z, x: q.x, z: q.z, at: game.time });
      stun(q, 0.6);
      hit(q, STATUS.conduct * by.stats.burst);
    });
  } else if (burning(e)) {
    e.burnUntil = 0;
    count('bursts');
    combat.blasts.push({ x: e.x, z: e.z, r: STATUS.overloadRadius, at: game.time, kind: 'fire' });
    around(e.x, e.z, STATUS.overloadRadius, (q) => hit(q, STATUS.overload * by.stats.burst, 1.5));
  }
}

/** The hit shared by all weapons: health drops, the dinosaur is pushed back, and it drops caps when it dies. */
export function hit(e, damage, push = 0) {
  if (e.state === 'die' || !e.active || asleep(e)) return;
  const spec = DINOS[e.type], { stats, self } = by;
  const { x: px, z: pz } = by.body.position;
  const amount = damage * (game.time < e.openUntil ? CHOICE.miss.weak : e.stun > 0 ? STATUS.dazed : 1) * (chilled(e) ? stats.frost : 1) * (e.state === 'vote' ? VOTE.weak : 1);
  e.hp -= spec.boss ? bossDamage(e, amount) : amount;
  e.hitAt = game.time;
  if (e.state === 'wait') wake(e.gang);
  if (push && !spec.boss && !e.elite) {
    const d = Math.hypot(e.x - px, e.z - pz) || 1, k = (push / spec.radius) * 0.4 * SLIDE;
    e.pushX = Math.max(-30, Math.min(30, e.pushX + ((e.x - px) / d) * k));
    e.pushZ = Math.max(-30, Math.min(30, e.pushZ + ((e.z - pz) / d) * k));
  }
  if (e.hp > 0) {
    if (e.type === 'caller' && e.state === 'attack' && !e.struck && e.callHp - e.hp >= spec.hp * CHOICE.call.deny) {
      stun(e, CHOICE.call.dazed);
      say('Call cut off!', 2);
    }
    return;
  }
  e.state = 'die';
  e.t = 0;
  if (spec.boss) { e.mark = null; clearBoss(); }
  combat.kills++;
  count('kills');
  fell(e, spec, px, pz);
  if (!self.down) self.hp = Math.min(stats.maxHp, self.hp + stats.leech);
  drop('cap', e.x, e.z, e.elite ? ELITE.xp : spec.xp ?? 20);
  if (Math.random() < { compy: 0.015, raptor: 0.1, pachy: 0.5, caller: 1 }[e.type]) drop('sandwich', e.x, e.z, 20);
  if (spec.blast) blast(e, false);
  if (stats.fire && burning(e)) around(e.x, e.z, STATUS.spread, ignite);
  if (stats.freeze && chilled(e)) {
    count('bursts');
    combat.blasts.push({ x: e.x, z: e.z, r: STATUS.shatterRadius, at: game.time, kind: 'ice' });
    around(e.x, e.z, STATUS.shatterRadius, (q) => hit(q, STATUS.shatter * by.stats.burst, 0.5));
  }
}

// Thrown away from whoever got him, in a puff of dust.
function fell(e, spec, px, pz) {
  combat.pops.push({ x: e.x, z: e.z, at: game.time, size: spec.radius });
  if (combat.pops.length > KILL.pops) combat.pops.shift();
  if (!spec.boss) {
    const d = Math.hypot(e.x - px, e.z - pz) || 1, fling = e.elite ? KILL.eliteFling : KILL.fling;
    e.pushX = ((e.x - px) / d) * fling;
    e.pushZ = ((e.z - pz) / d) * fling;
  }
  if (!e.elite && !spec.boss && spec.hp < KILL.bigHp) return;
  combat.bigKill = { at: game.time, x: e.x, z: e.z, type: e.type, elite: e.elite };
  if (settings.effects > 0 && game.time - combat.heldAt >= KILL.every) Object.assign(combat, { hold: KILL.hold, heldAt: game.time });
}

// Hands out what a raised flag pays: the cards open, and what was picked takes effect.
function rewards_(d) {
  if (combat.reward) progress.sitting = true; // saved level-ups come up in the same break
  if (combat.reward === 'aidkit') for (const q of dads) { if (q.self.down) getUp(q); q.self.hp = q.stats.maxHp; }
  if (combat.reward === 'zapper') combat.zapUntil = game.time + ZAPPER.seconds;
  if (combat.reward === 'bonus') offerBonus();
  combat.reward = null;
  if (!progress.choices) {
    if (progress.second) offerRewards({ cards: progress.second, golden: progress.golden, pick: 2, picks: 2 }); // the other pick of a won Overtime
    else if (combat.prize) { offerRewards(combat.prize); combat.prize = null; }
    else if (combat.rewardsDue > 0) { combat.rewardsDue--; combat.rewardZone = combat.rewardZones.shift() ?? null; offerRewards(); }
  }
  const from = d.self.down ? dads.find((q) => !q.self.down) : d; // it goes on with the other dad
  if (game.time >= combat.zapUntil || game.time < combat.zapAt || !from) return;
  const { x, z } = from.body.position;
  let next = null, near = ZAPPER.reach;
  for (const e of enemies) {
    const far = Math.hypot(e.x - x, e.z - z);
    if (e.active && e.state !== 'die' && e.state !== 'wait' && far < near) { near = far; next = e; }
  }
  if (!next) return;
  combat.zapAt = game.time + ZAPPER.every;
  combat.arcs.push({ x0: x, z0: z, x: next.x, z: next.z, at: game.time, porch: from.kind });
  as(from, () => hit(next, ZAPPER.damage, 0.4));
}

// The bomber goes off: next to a dad it hurts him, and in any case the dinosaurs around it.
function blast(e, reached) {
  const { damage } = DINOS[e.type], r = reached ? DINOS[e.type].blast : CHOICE.bomb.r;
  combat.blasts.push({ x: e.x, z: e.z, r, at: game.time, kind: 'fire' });
  if (reached) for (const d of dads) if (distanceTo(d, e.x, e.z) < r + HITBOX) hurt(damage, e.type, d);
  around(e.x, e.z, r, (q) => { if (q !== e) hit(q, reached || DINOS[q.type].boss ? 40 : CHOICE.bomb.damage, 1.5); });
}

const warn = (e, seconds, mark) => combat.warnings.push({ x: e.x, z: e.z, from: game.time, until: game.time + seconds, by: e, ...mark });

// Where those who are called for may appear: on the dads' side of the walls; in the wave mode right by the caller, who
// is often still outside the barricades.
const summonable = (c) => (WAVE_MAP ? !!walk[c] : field[c] >= 0);

// What happens at the moment an attack lands.
function strike(e, spec, dist) {
  if (e.type === 'dilo') { // paint flies to where the dad stands now
    const { x, z } = e.foe.body.position;
    combat.globs.push({ x0: e.x + Math.sin(e.facing) * 0.9, z0: e.z + Math.cos(e.facing) * 0.9, x, z, at: game.time, land: game.time + spec.flight, r: spec.splash, damage: spec.damage });
    warn(e, spec.flight, { x, z, r: spec.splash, by: null });
  } else if (e.type === 'bomber') {
    e.state = 'die'; // gone with its own blast: no caps for this one
    e.t = 0;
    combat.kills++;
    count('kills');
    blast(e, true);
  } else if (e.type === 'caller') {
    combat.blasts.push({ x: e.x, z: e.z, r: 9, at: game.time, kind: 'call' });
    around(e.x, e.z, 12, (q) => { q.rageUntil = game.time + 4; if (q.state === 'wait') wake(q.gang); });
    for (let i = 0; i < CHOICE.call.more; i++) {
      const k = nearestOpen(e.x + (Math.random() - 0.5) * 5, e.z + (Math.random() - 0.5) * 5, summonable);
      if (k >= 0) spawn('compy', ...centre(k));
    }
  } else if (dist < spec.range + REACH) {
    if (spec.boss) { // his red circle counts for everyone in it
      for (const d of dads) if (distanceTo(d, e.x, e.z) < spec.range + REACH) hurt(spec.damage, e.type, d);
    } else hurt(spec.damage * (e.elite ? ELITE.damage : 1), e.type, e.foe);
  }
}

function charge(e, dt) {
  const running = e.t - CHARGE.wind;
  if (running < 0) { e.speed = 0; return; }
  const { x, z } = e;
  e.speed = CHARGE.speed;
  move(e, Math.sin(e.facing) * CHARGE.speed * dt, Math.cos(e.facing) * CHARGE.speed * dt);
  for (const d of dads) if (!e.struck && !d.self.down && distanceTo(d, e.x, e.z) < CHARGE.width + HITBOX) { e.struck = true; hurt(CHARGE.damage, e.type, d); }
  bowl(e, CHARGE.width, (e.swept ??= new Set()));
  const stopped = Math.hypot(e.x - x, e.z - z) < CHARGE.speed * dt * 0.3;
  if (stopped || running > CHARGE.time) {
    e.state = 'chase';
    e.t = 0;
    e.next = game.time + CHARGE.wait;
    e.stun = stopped ? 1.4 : 0.35; // ran into a wall: sees stars
    if (!e.struck) { // missed: stands there catching its breath, and every hit counts double
      e.openUntil = game.time + CHOICE.miss.seconds;
      e.stun = Math.max(e.stun, CHOICE.miss.seconds);
    }
  }
}

// The leap of a big map's raptors and compys: a crouch with a red lane on the ground, then straight down the lane.
// Walking out of the lane or dashing gets a dad clear; one that misses lies there for a moment.
function startLunge(e, leap, dist, px, pz) {
  if (game.time < e.lungeAt || dist < leap.from || dist > leap.to || isSafe(e.x, e.z) || !clear(walk, 1, e.x, e.z, px, pz)) return false;
  if (enemies.filter((q) => q.active && q.state === 'lunge').length >= BIG.lunging) return false;
  // aimed a little ahead of where he is walking
  const v = e.foe.body.velocity, angle = Math.atan2(px + (v?.x ?? 0) * 0.25 - e.x, pz + (v?.z ?? 0) * 0.25 - e.z);
  Object.assign(e, { state: 'lunge', t: 0, struck: false, speed: 0, facing: angle });
  warn(e, leap.wind + leap.time * 0.6, { angle, len: leap.speed * leap.time, width: leap.width, full: leap.wind, lunge: true });
  return true;
}

function lunge(e, dt) {
  const { lunge: leap } = DINOS[e.type], flying = e.t - leap.wind;
  if (flying < 0) { e.speed = 0; return; }
  e.speed = leap.speed;
  move(e, Math.sin(e.facing) * leap.speed * dt, Math.cos(e.facing) * leap.speed * dt);
  for (const d of dads) if (!e.struck && !d.self.down && distanceTo(d, e.x, e.z) < leap.width + HITBOX) { e.struck = true; hurt(leap.damage * (e.elite ? ELITE.damage : 1), e.type, d); }
  if (flying < leap.time) return;
  Object.assign(e, { state: 'chase', t: 0, speed: 0, lungeAt: game.time + leap.wait * (0.8 + Math.random() * 0.4), stun: e.struck ? 0 : 0.5 });
}

function vote(e) {
  const denied = e.voteHp - e.hp > DINOS[e.type].hp * VOTE.deny;
  if (!denied && e.t < VOTE.seconds) return;
  e.state = 'chase';
  e.t = 0;
  e.voteAt = game.time + VOTE.every - (e.phase - 1 || 0) * 1.5; // sooner in each phase
  if (denied) { stun(e, VOTE.dazed); say('Motion denied! He is dazed', 2.5); return; }
  say('Motion carried. Here come the interns!', 2.5);
  combat.blasts.push({ x: e.x, z: e.z, r: 9, at: game.time, kind: 'call' });
  around(e.x, e.z, 12, (q) => { if (q !== e) q.rageUntil = game.time + VOTE.rage; });
  for (let i = 0; i < VOTE.interns; i++) {
    const k = nearestOpen(e.x + (Math.random() - 0.5) * 6, e.z + (Math.random() - 0.5) * 6, summonable);
    if (k >= 0) spawn('compy', ...centre(k));
  }
  if (e.phase > 1 && choosyOut() < CHOICE.most) { // from the second phase the motion also sends a coffee run
    const k = nearestOpen(e.x + 3, e.z + 3, summonable);
    if (k >= 0) spawn('bomber', ...centre(k));
  }
}

function updateGlobs() {
  for (const g of combat.globs) {
    if (game.time < g.land) continue;
    combat.blasts.push({ x: g.x, z: g.z, r: g.r, at: game.time, kind: 'paint' });
    for (const d of dads) if (distanceTo(d, g.x, g.z) < g.r + HITBOX) hurt(g.damage, 'dilo', d);
  }
  combat.globs = combat.globs.filter((g) => game.time < g.land);
  combat.arcs = combat.arcs.filter((a) => game.time - a.at < 0.18);
  combat.blasts = combat.blasts.filter((b) => game.time - b.at < 1);
  combat.pops = combat.pops.filter((p) => game.time - p.at < KILL.popSeconds);
  combat.warnings = combat.warnings.filter((w) => game.time < w.until && (!w.by || (w.by.active && (w.by.state === 'attack' || w.by.state === 'charge' || w.by.state === 'lunge'))));
}

function updateEnemy(e, dt) {
  const spec = DINOS[e.type];
  if (!e.foe || (e.state !== 'attack' && e.state !== 'charge' && e.state !== 'lunge')) e.foe = chooseFoe(e);
  const { x: px, z: pz } = e.foe.body.position;
  const cold = chilled(e);
  e.t += dt * (cold ? 0.6 : 1);
  if (e.state !== 'die' && burning(e) && game.time >= e.burnAt) { e.burnAt += STATUS.burnEvery; as(e.burnBy ?? lead, () => hit(e, STATUS.burnDamage * by.stats.heat)); }
  if (Math.abs(e.pushX) + Math.abs(e.pushZ) > 0.05) {
    move(e, e.pushX * dt, e.pushZ * dt);
    const k = Math.exp(-dt * SLIDE);
    e.pushX *= k; e.pushZ *= k;
  }
  if (e.state === 'die') {
    if (e.t > spec.die + 0.8) { e.active = false; e.state = 'off'; }
    return;
  }
  if (WAVE_MAP && e.state === 'wait') e.state = 'chase'; // nobody waits in a wave
  const dist = Math.hypot(px - e.x, pz - e.z);
  if (e.stun > 0) { e.stun -= dt; e.speed = 0; return; }
  if (e.state === 'wait') {
    const steps = field[index(e.x, e.z)]; // a closed barricade keeps them asleep
    if (e.gang === 'boss') {
      if (!asleep(e) && dist < GUARD && steps >= 0 && steps < GUARD * 1.5) wake(e.gang);
    } else if (notices(dist, steps, dist < NOTICE.sees && clear(wall, 0, e.x, e.z, px, pz))) { if (wake(e.gang)) say('The gang is awake!'); }
    return;
  }
  const toPlayer = Math.atan2(px - e.x, pz - e.z);
  if (WAVE_MAP && e.state === 'chase') {
    e.siege = null;
    if (siege(e, spec, dt, dist, px, pz)) return;
  }
  if (e.siege && e.state === 'attack') { siegeStrike(e, spec); return; }
  if (spec.boss && updateBoss(e, dt, !combat.dead && !combat.won)) return;
  if (e.state === 'charge') { charge(e, dt); return; }
  if (e.state === 'lunge') { lunge(e, dt); return; }
  if (e.state === 'vote') { e.speed = 0; turnTo(e, toPlayer, dt); vote(e); return; }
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
  if (e.type === 'kevin' && fighting && game.time >= e.voteAt && dist < VOTE.near && clear(wall, 0, e.x, e.z, px, pz)) {
    Object.assign(e, { state: 'vote', t: 0, speed: 0, voteHp: e.hp });
    say('Kevin calls a vote. All in favour? Shoot him now!', VOTE.seconds);
    return;
  }
  if (fighting && dist < spec.range && sees && game.time >= e.next) {
    e.state = 'attack'; e.t = 0; e.struck = false; e.speed = 0;
    if (spec.blast) warn(e, spec.hit, { r: spec.blast });
    if (e.type === 'caller') { e.callHp = e.hp; e.next = game.time + spec.attack + spec.wait; } // also if it is cut off
    return;
  }
  if (e.type === 'pachy' && fighting && game.time >= e.next && dist > CHARGE.from && dist < CHARGE.to && clear(walk, 1, e.x, e.z, px, pz)) {
    e.state = 'charge'; e.t = 0; e.struck = false; e.speed = 0; e.facing = toPlayer; e.swept = new Set();
    warn(e, CHARGE.wind + CHARGE.time * 0.6, { angle: toPlayer, len: CHARGE.speed * CHARGE.time, width: CHARGE.width, full: CHARGE.wind });
    return;
  }
  if (spec.lunge && fighting && startLunge(e, spec.lunge, dist, px, pz)) return;
  // where it walks is decided in ai/dinos.js; pace 0: it stands and looks at him
  const go = steerDino(e, dt, px, pz, dist, e.foe.body.velocity, sees);
  if (!go.pace) { e.speed = 0; turnTo(e, toPlayer, dt); return; }
  let { dx, dz } = go;
  const { pace } = go;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len; dz /= len;
  const goX = dx, goZ = dz;
  for (const q of enemies) { // keep them from walking into each other
    if (q === e || !q.active || q.state === 'die' || spec.radius > DINOS[q.type].radius * 1.5) continue; // the big ones do not make way for the small ones
    const ox = e.x - q.x, oz = e.z - q.z, d = Math.hypot(ox, oz), min = spec.radius + DINOS[q.type].radius;
    if (d >= min || d <= 0.001) continue;
    const push = (1 - d / min) * 1.6, back = ((ox * goX + oz * goZ) / d) * push; // below 0: the other one is in the way
    // Queueing is for the fight. On the way there, and behind one who sleeps or stands, a push that only holds back
    // would leave whole crowds standing for good, so it turns into a step around.
    const round = back < 0 && (dist > QUEUE || q.state === 'wait' || (q.state === 'chase' && !q.speed));
    if (!round) { dx += (ox / d) * push; dz += (oz / d) * push; continue; }
    const side = goX * oz - goZ * ox >= 0 ? 1 : -1;
    dx += (ox / d) * push - goX * back + goZ * side * back;
    dz += (oz / d) * push - goZ * back - goX * side * back;
  }
  // walled in or caught on something far from the dad: back onto the nearest way that leads to him
  const here = index(e.x, e.z);
  e.lost = here < 0 || field[here] < 0 ? e.lost + dt : 0;
  if (e.lost > 2) {
    const k = nearestOpen(e.x, e.z, summonable);
    if (k >= 0) {
      const [x, z] = centre(k);
      if (dads.every((d) => distanceTo(d, e.x, e.z) > UNSEEN)) { e.x = x; e.z = z; e.lost = 0; } // off the screen: put back
      else if (walk[here] && !spec.boss) { e.state = 'wait'; e.lost = 0; e.speed = 0; return; } // shut off behind something: stands there until a way opens
      else { dx = x - e.x; dz = z - e.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; } // inside something: walks out
    }
  }
  const speed = combat.dead || combat.won ? 0 : spec.speed * pace * (isSafe(e.x, e.z) ? SAFE.slow : 1) * (cold ? 0.45 : 1) * (game.time < e.rageUntil ? 1.35 : 1) * footing(e.x, e.z);
  e.speed = speed;
  if (!speed) return;
  move(e, dx * speed * dt, dz * speed * dt);
  turnTo(e, Math.atan2(dx, dz), dt);
}

// ---- the wave mode: breaking in ----
// No way to a dad: to the nearest section still standing on its own street, and at it until it gives.
// A spitter or a caller that can reach a dad over the top stays with its own habits for a while; then it comes up to
// the barricade too, where the dads can reach it, so that a wave does not drag on.
function siege(e, spec, dt, dist, px, pz) {
  const here = index(e.x, e.z);
  if (here >= 0 && field[here] >= 0) return false;
  if (spec.keep && game.time - e.born < SIEGE.patience && dist < spec.range && clear(wall, 0, e.x, e.z, px, pz)) return false;
  e.side ??= nearestEntrance(e.x, e.z); // called for in the middle of a wave
  const b = siegeTarget(e);
  if (!b) return false;
  if (gapTo(b, e.x, e.z) < spec.radius + SIEGE.reach) {
    e.facing = Math.atan2(b.x - e.x, b.z - e.z);
    e.speed = 0;
    if (e.type === 'bomber') { // blows up against it
      e.state = 'die';
      e.t = 0;
      combat.kills++;
      count('kills');
      for (const q of barricades) if (gapTo(q, e.x, e.z) < SIEGE.bomb.r) damageBarricade(q, SIEGE.bomb.damage);
      blast(e, true);
    } else if (spec.damage && game.time >= e.next) Object.assign(e, { state: 'attack', t: 0, struck: false, siege: b });
    return true;
  }
  // straight across the street to a spot along the section, spread out so that they do not queue for one
  const lane = ((e.facing * 7.3 + e.hp) % 1) - 0.5, [sx, sz] = MAP.entrances[e.side].dir;
  const tx = b.x + (sz ? lane * (b.w - 0.5) : sx * (b.w / 2)), tz = b.z + (sx ? lane * (b.d - 0.5) : sz * (b.d / 2));
  let dx = tx - e.x, dz = tz - e.z;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len; dz /= len;
  for (const q of enemies) {
    if (q === e || !q.active || q.state === 'die' || spec.radius > DINOS[q.type].radius * 1.5) continue;
    const ox = e.x - q.x, oz = e.z - q.z, d = Math.hypot(ox, oz), min = spec.radius + DINOS[q.type].radius;
    if (d < min && d > 0.001) { dx += (ox / d) * (1 - d / min) * 1.2; dz += (oz / d) * (1 - d / min) * 1.2; }
  }
  const speed = combat.dead || combat.won ? 0 : spec.speed * (chilled(e) ? 0.45 : 1);
  e.speed = speed;
  move(e, dx * speed * dt, dz * speed * dt);
  turnTo(e, Math.atan2(dx, dz), dt);
  return true;
}

const nearestEntrance = (x, z) => Object.values(MAP.entrances).reduce((a, q) => (Math.hypot(q.post[0] - x, q.post[1] - z) < Math.hypot(a.post[0] - x, a.post[1] - z) ? q : a)).side;

function siegeStrike(e, spec) {
  e.speed = 0;
  if (!e.struck && e.t >= spec.hit) {
    e.struck = true;
    damageBarricade(e.siege, spec.damage * (SIEGE.harder[e.type] ?? 1) * (partner ? SIEGE.duo.ram : 1));
  }
  if (e.t >= spec.attack || e.siege.state === 'wrecked') { e.state = 'chase'; e.t = 0; e.struck = false; e.siege = null; }
}

/** Metres of free line of fire from a point in a direction, up to `far`. */
export function freeLine(x, z, angle, far) {
  const dx = Math.sin(angle), dz = Math.cos(angle);
  for (let d = 0.5; d < far; d += 0.5) { const k = index(x + dx * d, z + dz * d); if (k >= 0 && wall[k]) return d; }
  return far;
}

// The gun fires by itself, but only at dinosaurs within `stats.range` and within `stats.angle` degrees to
// each side of where the dad points. Of those it takes the nearest, where a dangerous one counts as closer
// (`threat`), and so does one that is about to bite. A dad nobody aims for looks all around and turns to
// his choice (`aimAt`, see aim.js); he too fires only once it is inside the cone.
const offAim = (e, px, pz, heading) => { // radians between the aim and the edge of a dinosaur
  const x = e.x - px, z = e.z - pz;
  return Math.max(0, angleGap(Math.atan2(x, z), heading) - Math.atan2(DINOS[e.type].radius, Math.hypot(x, z)));
};
// What the HUD and the pictures show: 'boom' (shoot it now, its pack goes with it), 'calling' (stop it), 'open'
// (double damage). Also notes when the player's cone was last on each of the three.
function markChoices() {
  const { stats, self, body: { heading, position: { x: px, z: pz } } } = lead;
  const cone = (stats.angle * Math.PI) / 180;
  for (const e of enemies) {
    if (!CHOOSY.has(e.type)) continue;
    let mark = null;
    if (e.active && e.state !== 'die' && e.state !== 'wait') {
      const d = Math.hypot(e.x - px, e.z - pz);
      if (e.nearAt < 0 && d < stats.range + 2) e.nearAt = game.time;
      if (!self.down && d < stats.range + DINOS[e.type].radius && offAim(e, px, pz, heading) <= cone && clear(wall, 0, px, pz, e.x, e.z)) e.coneAt = game.time;
      if (e.type === 'pachy' && game.time < e.openUntil) mark = 'open';
      else if (e.type === 'caller' && e.state === 'attack' && !e.struck) mark = 'calling';
      else if (e.type === 'bomber' && d < CHOICE.near) {
        let pack = 0;
        for (const q of enemies) if (q !== e && q.active && q.state !== 'die' && Math.hypot(q.x - e.x, q.z - e.z) < CHOICE.bomb.r) pack++;
        if (pack >= CHOICE.bomb.pack) mark = 'boom';
      }
    }
    if (e.mark !== mark) { e.mark = mark; e.markAt = game.time; }
  }
}
// The second dad does not take these from the player (a bomber at any time, the other two while they are marked),
// unless one is right on him.
const leftForPlayer = (d, e, far) => d !== lead && !coop.on && !DINOS[e.type].boss && (e.type === 'bomber' || e.mark) && !lead.self.down && far > CHOICE.close
  && game.time - Math.max(e.nearAt, e.coneAt, e.markAt) < CHOICE.leave;

const computers = (d) => d !== lead && !coop.on; // the second dad, played by the computer
function shoot(d, dt) {
  const { stats, self, input, body: { heading, position: { x: px, z: pz } } } = d;
  self.cooldown -= dt;
  const seen = [], byHand = input.angle !== null, cone = (stats.angle * Math.PI) / 180;
  let target = null, best = Infinity;
  for (const e of enemies) {
    if (!e.active || e.state === 'die' || asleep(e)) continue;
    if (e.state === 'wait' && computers(by)) continue; // waiting groups are for the player to start
    const spec = DINOS[e.type], d = Math.hypot(e.x - px, e.z - pz) - spec.radius;
    if (d > stats.range || leftForPlayer(by, e, d) || !clear(wall, 0, px, pz, e.x, e.z)) continue;
    const off = offAim(e, px, pz, heading);
    seen.push({ e, d });
    if (byHand && off > cone) continue;
    // by hand, the mouse chooses: how far a dinosaur is off the line of fire counts much more than how near it is
    const beside = byHand ? Math.max(0, Math.abs((e.x - px) * Math.cos(heading) - (e.z - pz) * Math.sin(heading)) - spec.radius) : 0;
    let score = byHand ? beside * 3 + d * 0.15 - spec.threat * 0.5 : d - spec.threat;
    if (e.state === 'attack') score -= 1.5;
    if (e.state === 'wait') score += 4;
    if (e === (byHand ? self.target : self.aimAt)) score -= byHand ? 0.3 : 0.8; // no flicker between two equals
    if (input.prefer) score += input.prefer(e);
    if (score < best) { best = score; target = e; }
  }
  self.aimAt = byHand ? null : target;
  if (target && offAim(target, px, pz, heading) > cone) target = null; // still swinging round
  if (target !== self.target) { self.target = target; self.targetAt = game.time; }
  self.shooting = !!target;
  if (!target || self.cooldown > 0) return;
  const angle = byHand && !stats.line ? heading : Math.atan2(target.x - px, target.z - pz); // the bolt flies at its target, the spray fills the cone
  self.cooldown = stats.interval;

  const covered = stats.line
    ? ({ e }) => { // piercing shot: everyone in line with the target
      const x = e.x - px, z = e.z - pz, ux = Math.sin(angle), uz = Math.cos(angle);
      return x * ux + z * uz > 0 && Math.abs(x * uz - z * ux) < DINOS[e.type].radius + stats.width;
    }
    : ({ e }) => offAim(e, px, pz, angle) < cone;
  const struck = [target, ...seen.sort((q, r) => q.d - r.d).filter((q) => q.e !== target && covered(q)).map((q) => q.e)].slice(0, stats.targets);
  if (stats.back) struck.push(...seen.filter(({ e }) => !struck.includes(e) && angleGap(Math.atan2(e.x - px, e.z - pz), angle + Math.PI) < (stats.angle * Math.PI) / 180).slice(0, stats.targets).map((q) => q.e));
  self.volley = { at: game.time, angle, hits: [] };
  for (const e of struck) {
    const shot = { x: e.x, y: DINOS[e.type].boss ? 1.8 : e.type === 'compy' ? 0.5 : 0.9, z: e.z, at: game.time };
    self.shots.push(shot);
    if (self.shots.length > SHOTS) self.shots.shift();
    hit(e, stats.damage * (Math.random() < stats.luck ? 3 : 1), stats.push);
    self.volley.hits.push({ ...shot, killed: e.hp <= 0, big: DINOS[e.type].radius });
    if (stats.fire) ignite(e);
    if (stats.shock) shock(e);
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
    if (stats.shock || stats.chain > 3) shock(next);
    hit(next, stats.damage * 0.6, stats.push);
  }
}

/** A charge runs over the charger's own side: hurt, thrown out of the lane and dazed. The knockouts count for the player. */
export function bowl(charger, width, swept) {
  if (combat.dead || combat.won) return;
  const sin = Math.sin(charger.facing), cos = Math.cos(charger.facing);
  for (const e of enemies) {
    if (!e.active || e === charger || e.state === 'die' || swept.has(e) || DINOS[e.type].boss) continue;
    const x = e.x - charger.x, z = e.z - charger.z;
    if (Math.hypot(x, z) >= width + DINOS[e.type].radius) continue;
    swept.add(e);
    as(lead, () => hit(e, BOWL.damage));
    if (!e.elite) { // out to whichever side of the lane it was on
      const side = x * cos - z * sin >= 0 ? 1 : -1;
      e.pushX = cos * side * BOWL.fling;
      e.pushZ = -sin * side * BOWL.fling;
    }
    if (e.state !== 'die') stun(e, BOWL.daze);
  }
}

setupBosses({ bowl, combat, dads, DINOS, HITBOX, hurt, say, move, openGround, clearShot: (e, d) => clear(wall, 0, e.x, e.z, d.body.position.x, d.body.position.z) });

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

function gear({ stats, self, body: { position: { x: px, z: pz } } }) {
  const { sandals, grill, joke } = stats;
  const flying = sandals * (stats.storm ? 2 : 1); // the evolution adds a wider ring turning the other way
  self.sandals.length = flying;
  for (let i = 0; i < flying; i++) {
    const outer = i >= sandals, reach = outer ? 4.1 : 2.3;
    const a = game.time * (outer ? -2.6 : 3.4) + (i / sandals) * Math.PI * 2;
    const s = (self.sandals[i] ??= {});
    s.x = px + Math.sin(a) * reach;
    s.z = pz + Math.cos(a) * reach;
    around(s.x, s.z, 0.35, (e) => {
      if (game.time - e.smackAt < 0.45) return;
      e.smackAt = s.snapAt = game.time; // the pair that caught it snaps shut (Gear.jsx)
      hit(e, 7 + sandals * 2, 0.7);
    });
  }
  if (grill && game.time >= self.nextGrill) {
    const radius = 3.2 + grill * 0.5;
    let any = false;
    around(px, pz, radius, () => { any = true; });
    if (any) { // does not go off for nothing, only when a dinosaur is close
      self.nextGrill = game.time + Math.max(1.8, 5 - grill * 0.6);
      self.grillAt = game.time;
      self.grillRadius = radius;
      around(px, pz, radius, (e) => { hit(e, 12 + grill * 8, 1); if (stats.embers) ignite(e); });
    }
  }
  if (joke && game.time >= self.nextJoke) {
    const radius = 5 + joke;
    let near = 0;
    around(px, pz, radius, () => { near++; });
    if (near >= 3 || (combat.boss?.active && near)) {
      self.nextJoke = game.time + Math.max(5, 11 - joke);
      self.jokeAt = game.time;
      self.jokeRadius = radius;
      self.joke = JOKES[Math.floor(Math.random() * JOKES.length)];
      around(px, pz, radius, (e) => {
        stun(e, 1.3 + joke * 0.5);
        if (stats.punchline) hit(e, stats.punchline);
      });
    }
  }
}

function collect(kind, value, who) {
  if (kind === 'cap') progress.xp += value * who.stats.caps; // one level for both, whoever picks it up
  else for (const { self, stats } of dads) if (!self.down) self.hp = Math.min(stats.maxHp, self.hp + value); // a sandwich is shared
}

export function updateCombat(dt) {
  if (combat.hold > 0) { combat.hold -= dt; return; }
  if (!COMBAT || game.paused) return;
  if (coop.on) combat.coopUsed = true;
  const { x: px, z: pz } = viewCentre(); // where the fight is seen from: packs come in around it
  fieldAge -= dt;
  if (fieldAge <= 0) { fieldAge = 0.3; buildField(dads.filter((d) => !d.self.down || combat.dead).map((d) => d.body.position), field); }

  if (meta.fresh.length > combat.goals) say(`Goal reached: ${GOALS[meta.fresh[combat.goals++]].name}! New card unlocked`, 4);

  if (!combat.dead && WAVE_MAP && !combat.won && updateWaves(dt)) {
    combat.won = true;
    over(true);
  }
  if (!combat.dead) {
    updateOvertime(dt); // before the dads get each other up: one who is down ends it
    for (const { self, stats } of dads) if (stats.maxHp > self.maxHp) { if (!self.down) self.hp += stats.maxHp - self.maxHp; self.maxHp = stats.maxHp; }
    updateDown(dt);
    const raised = MAP.zones.filter((q) => game.flags[q.id].raised).length;
    if (raised > combat.raised) { // new flag: all caps on the ground fly to the dad
      for (const d of players()) d.build.rerolls += raised - combat.raised;
      combat.raised = raised;
      for (const q of MAP.zones) if (game.flags[q.id].raised) combat.flagAt[q.id] ??= game.time;
      pullAll();
      for (const d of dads) if (d.self.down) getUp(d);
      if (raised < MAP.zones.length) say('Safe zone! Rest here to heal.', 3);
    }
    rewards_(lead);
    combat.standing = false;
    for (const zone of MAP.zones) {
      const s = game.flags[zone.id];
      const inside = !s.raised && !s.locked && players().some((d) => !d.self.down && distanceTo(d, zone.x, zone.z) < zone.r);
      if (inside && !combat.started.has(zone.id)) startWave(zone);
      if (inside) combat.standing = true;
      const stand = combat.stand[zone.id];
      if (stand && !s.raised && stand.next < stand.chunks.length && s.progress >= STAND.seconds * STAND.surgeAt[stand.next]
        && !combat.queue.some((q) => q.zone === zone)) surge(zone);
      if (zone.final && combat.started.has(zone.id) && !s.raised) { // no rest at the last flag
        if (combat.queue.length) combat.moreAt = game.time + REINFORCE.every;
        else if (game.time >= combat.moreAt) for (let i = 0; i < REINFORCE.size * HERD; i++) combat.queue.push({ type: i % 4 === 3 ? 'raptor' : 'compy', zone, at: game.time + i * 0.4 });
      }
    }
    if (!WAVE_MAP && !combat.escape && raised === MAP.zones.length) {
      const [x, , z] = MAP.escape ?? MAP.spawn; // the minivan is parked where the night began
      combat.escape = { x, z, r: ESCAPE.radius, name: 'The minivan', progress: 0, since: game.time };
      combat.queue.length = 0;
      combat.waiting.length = 0;
      combat.trickleAt = game.time + 1.5;
      buildField([{ x, z }], toVan);
      say('Everyone is awake! Run to the minivan', 4);
    }
    const { escape } = combat;
    if (escape && !combat.won) {
      const inside = players().some((d) => !d.self.down && distanceTo(d, escape.x, escape.z) < escape.r);
      escape.progress = Math.max(0, Math.min(1, escape.progress + (inside ? dt : -dt) / ESCAPE.seconds));
      if (escape.progress >= 1) {
        combat.won = true;
        over(true);
        for (const e of enemies) if (e.active && e.state !== 'die') { e.state = 'die'; e.t = 0; }
      }
    }
    if (!combat.won) {
      const chasing = enemies.filter((e) => e.active && e.state !== 'wait' && e.state !== 'die').length;
      const next = combat.queue[0];
      if (next && game.time >= next.at && chasing < CAP && spawnFromRaid(next)) combat.queue.shift();
      else if (next && game.time >= next.at && chasing < CAP) combat.queue.push(combat.queue.shift()); // pool is full: change the order
      if (combat.waiting.length && game.time >= combat.waitingAt && chasing < CAP && choosyOut() < CHOICE.most) {
        combat.waitingAt = game.time + 1.5;
        if (spawnFromRaid(combat.waiting[0])) combat.waiting.shift();
      }
      updateCamps();
      trickle(px, pz, chasing);
    }
    markChoices();
    for (const d of dads) {
      if (d.self.down) continue;
      as(d, () => { shoot(d, dt); gear(d); updateAbility(d); });
      const { self, stats, body: { position } } = d;
      const heal = (game.time - self.hurtAt > stats.regenDelay ? stats.regen : 0) + (isSafe(position.x, position.z) ? SAFE.heal : 0);
      self.hp = Math.min(stats.maxHp, self.hp + heal * dt);
    }
    updateWorld(dt, px, pz);
    if (players().some((d) => !d.self.down)) {
      updateRewards(dt);
      updatePickups(dt, collect);
    }
    if (!combat.won) checkLevel(calm(dt), WAVE_MAP);
  }
  for (const e of enemies) if (e.active) updateEnemy(e, dt);
  updateStrikes();
  updateGlobs();
  updateTalk();
}
