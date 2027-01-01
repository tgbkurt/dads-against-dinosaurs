// The wave mode (a map with mode 'waves'): ten waves from the streets, barricades that the dinosaurs break and the
// dads repair between two waves. Plain logic, runs in Node. scene/Barricades.jsx draws the barricades.
import { MAP } from '../level/maps/index.js';
import { game } from './state.js';
import { dads, partner } from './dads.js';
import { progress, pullAll, xpNeed } from './progress.js';
import { centre, CHOICE, combat, DINOS, DUO, enemies, index, nearestOpen, refreshGrid, say, spawn } from './combat.js';
import { wakeBoss } from './bosses.js';

export const WAVES = MAP?.mode === 'waves';

// `first`: seconds before wave 1; `rest`: seconds between two waves; `gap`: between two dinosaurs of a wave.
// A section has `hp`, looks damaged below `worn` of it and is gone at 0. Repairing: a dad stands within `near` of it,
// on the plaza side, for `mend` (damaged) or `rebuild` (wrecked) seconds.
export const SIEGE = { first: 8, rest: 20, gap: 0.45, jitter: 1.2, hp: 320, worn: 0.6, reach: 0.5, near: 1.8, mend: 2.5, rebuild: 4,
  harder: { pachy: 3, kevin: 2, doug: 3 }, bomb: { damage: 220, r: 2.8 },
  patience: 12, // seconds a spitter or caller stays back on the street
  // with two dads on the field: this many more dinosaurs again, they hit the dads (bite) and the barricades (ram) this
  // much harder, and each fall makes the next help up this many seconds longer
  duo: { more: 1.4, bite: 1.6, ram: 2, slower: 3 } };

// `sides`: how many are picked by chance, or which ones. The boss comes up the first of them.
export const PLAN = [
  { mix: { compy: 14 }, sides: 1 },
  { mix: { compy: 10, raptor: 5 }, sides: 1 },
  { mix: { compy: 16, raptor: 4 }, sides: ['west', 'east'] },
  { mix: { compy: 10, raptor: 4, pachy: 2 }, sides: 1 },
  { mix: { compy: 10 }, sides: ['south'], boss: 'kevin' },
  { mix: { compy: 14, raptor: 4, dilo: 3 }, sides: ['west', 'east'] },
  { mix: { compy: 14, raptor: 5, bomber: 3 }, sides: 2 },
  { mix: { compy: 16, raptor: 6, dilo: 2, caller: 1 }, sides: 2 },
  { mix: { compy: 18, raptor: 7, pachy: 2, dilo: 2, bomber: 2, caller: 1 }, sides: 3 },
  { mix: { compy: 12, raptor: 4 }, sides: ['south', 'west', 'east'], boss: 'doug' },
];

/** What the HUD reads: wave `n` of `of`, `state` 'rest' or 'fight', when the next one starts, the sides it uses. */
export const waves = { n: 0, of: PLAN.length, state: 'rest', at: 0, sides: [], queue: [] };
/** The map's sections plus {hp, state: 'whole'|'damaged'|'wrecked', repair 0-1, hitAt}. */
export const barricades = [];

export function resetBarricades() {
  barricades.length = 0;
  for (const b of MAP?.barricades ?? []) barricades.push({ ...b, hp: SIEGE.hp, state: 'whole', repair: 0, hitAt: -1 });
}

export function resetWaves() {
  Object.assign(waves, { n: 0, state: 'rest', at: game.time + SIEGE.first, sides: [], queue: [] });
  announce();
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// The next wave's sides are told at the start of the rest, so that the dads know which barricades to see to.
function announce() {
  const plan = PLAN[waves.n];
  let { sides } = plan;
  if (typeof sides === 'number') {
    const left = Object.keys(MAP.entrances).filter((s) => sides > 1 || !waves.sides.includes(s)); // not the same single one again
    sides = [];
    while (sides.length < plan.sides && left.length) sides.push(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
  }
  waves.sides = sides;
  const doors = sides.map((s) => MAP.entrances[s]);
  // the HUD's edge arrows and the warning sound read this, as for a flag's surge
  combat.surge = { at: waves.at, zone: null, n: waves.n + 1, of: waves.of, sides: doors.map(({ dir: [x, z] }) => ({ x, z })) };
  say(`Wave ${waves.n + 1} of ${waves.of}: ${doors.map((d) => d.name).join(' and ')}`, 4);
}

function start() {
  const plan = PLAN[waves.n];
  waves.n++;
  waves.state = 'fight';
  const small = Object.entries(plan.mix).flatMap(([type, n]) => Array(Math.round(n * (type === 'compy' || type === 'raptor' ? DUO.more * (partner ? SIEGE.duo.more : 1) : 1))).fill(type));
  // mixed evenly: each kind spread over the whole wave
  const order = small.map((type, i) => [(i * 0.618) % 1, type]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  // with a boss the small ones of wave 10 keep to the side streets
  const ways = plan.boss && waves.sides.length > 1 ? waves.sides.slice(1) : waves.sides;
  waves.queue = order.map((type, i) => ({ type, side: ways[i % ways.length], at: game.time + i * SIEGE.gap }));
  if (plan.boss) waves.queue.splice(Math.min(4, waves.queue.length), 0, { type: plan.boss, side: waves.sides[0], at: game.time + 2 });
}

function arrive(item) {
  const [x, z] = pick(MAP.entrances[item.side].spawns);
  const k = nearestOpen(x + (Math.random() - 0.5) * SIEGE.jitter * 2, z + (Math.random() - 0.5) * SIEGE.jitter * 2);
  const e = k < 0 ? null : spawn(item.type, ...centre(k));
  if (!e) return false;
  e.side = item.side;
  if (DINOS[e.type].boss) {
    e.gang = 'boss';
    combat.boss = e;
    wakeBoss(e);
    e.voteAt = game.time + 4;
    say(`${DINOS[e.type].boss} is here!`, 3);
  }
  return true;
}

// ---- barricades ----
/** Metres from a point to a section's footprint. */
export const gapTo = (b, x, z) => Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(z - b.z) - b.d / 2));

export function damage(b, amount) {
  if (b.state === 'wrecked') return;
  b.hp = Math.max(0, b.hp - amount);
  b.hitAt = game.time;
  b.repair = 0;
  const state = !b.hp ? 'wrecked' : b.hp < SIEGE.hp * SIEGE.worn ? 'damaged' : 'whole';
  if (state === b.state) return;
  b.state = state;
  if (state !== 'wrecked') return;
  refreshGrid();
  combat.blasts.push({ x: b.x, z: b.z, r: 2.5, at: game.time, kind: 'call' });
  say(`A barricade on ${MAP.entrances[b.side].name} is down!`, 3);
}

/** The section a dinosaur of that side goes for: the nearest one still standing, or null. */
export function target(e) {
  let best = null, near = Infinity;
  for (const b of barricades) {
    if (b.side !== e.side || b.state === 'wrecked') continue;
    const d = gapTo(b, e.x, e.z);
    if (d < near) { near = d; best = b; }
  }
  return best;
}

// on the plaza side of it (the side the dads hold)
const inside = (b, x, z) => { const [dx, dz] = MAP.entrances[b.side].dir; return (x - b.x) * dx + (z - b.z) * dz < 0; };

function repair(dt) {
  const working = new Set();
  for (const d of dads) {
    if (d.self.down) continue;
    const { x, z } = d.body.position;
    let best = null, near = SIEGE.near;
    for (const b of barricades) {
      if (b.hp >= SIEGE.hp || working.has(b)) continue;
      const far = gapTo(b, x, z);
      // standing where a wrecked one was counts too
      if (far < near && (inside(b, x, z) || far < 0.6)) { near = far; best = b; }
    }
    if (!best) continue;
    working.add(best);
    best.repair = Math.min(1, best.repair + dt / (best.state === 'wrecked' ? SIEGE.rebuild : SIEGE.mend));
    if (best.repair < 1 || dads.some((o) => gapTo(best, o.body.position.x, o.body.position.z) < 0.4)) continue; // not on top of a dad
    const was = best.state;
    Object.assign(best, { hp: SIEGE.hp, state: 'whole', repair: 0 });
    if (was === 'wrecked') refreshGrid();
    say('Barricade repaired', 1.5);
  }
  for (const b of barricades) if (!working.has(b)) b.repair = Math.max(0, b.repair - dt);
}

/** His own side: the one the other dad's card does not give him. Alex has the west, Murat the east. */
export const ownSide = (d) => (d.kind === 'hank' ? 'west' : 'east');

// ---- the night ----
/** True once the last wave is beaten. */
export function updateWaves(dt) {
  if (waves.state === 'rest') {
    repair(dt);
    if (game.time >= waves.at) start();
    return false;
  }
  const out = enemies.filter((e) => e.active && e.state !== 'die');
  const next = waves.queue[0];
  if (next && game.time >= next.at && out.length < Math.round(34 * DUO.more)) {
    waves.queue.shift();
    const choosy = (type) => type === 'bomber' || type === 'caller' || type === 'pachy';
    const full = choosy(next.type) && out.filter((e) => choosy(e.type)).length >= CHOICE.most;
    if (full || !arrive(next)) waves.queue.push({ ...next, at: game.time + 2 });
  }
  if (waves.queue.length || out.length) return false;
  if (waves.n >= waves.of) return true;
  waves.state = 'rest';
  waves.at = game.time + SIEGE.rest;
  pullAll();
  // every rest brings one upgrade: the level is filled up if the caps have not done that
  if (!progress.banked && !progress.choices) progress.xp = Math.max(progress.xp, xpNeed(progress.level));
  progress.closedAt = -99;
  announce();
  return false;
}
