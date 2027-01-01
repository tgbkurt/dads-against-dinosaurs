// Where each kind of dinosaur walks while it is after a dad. The rules in words are in docs/ai-behaviour.md.
// combat.js keeps the states, attacks and damage; it calls steerDino for every dinosaur in the chase state.
import { game } from '../state.js';
import { HALF } from '../../level/maps/builder.js';
import { MAP } from '../../level/maps/index.js';
import { wrap } from '../aim.js';
import { hazard, vents } from '../world.js';
import { gates } from '../gates.js';
import { buildField, clear, combat, DINOS, enemies, field, isSafe, REACH, toVan, walk } from '../combat.js';
import { ahead, canStand, canWalk, downhill, flagAt, placeAt } from './nav.js';

// Everything to tune. Distances in metres, times in seconds, pace is a share of the normal speed.
export const HABITS = {
  think: 0.3, // how often a dinosaur looks around
  wakeRipple: 0.09, // a gang wakes up from the leader outwards: seconds per metre
  // A waiting gang strolls up to `reach` from its spot, stands for `pause` seconds and looks somewhere else.
  // Woken, each stands and turns to the dad for `beat` (plus the ripple) before it runs.
  wait: { reach: 1.5, speed: 0.9, pause: [0.8, 2.8], turn: 3, room: 0.8, beat: 0.55 },
  panic: 1.1, panicNear: 12, // the small ones run when their gang leader falls
  compy: { fan: 3.4, shyFrom: 4, shyTo: 8.5, shyWait: 0.8, friends: 2, hogs: 6 }, // every `hogs`th one goes for the flag
  raptor: { angle: 0.9, ring: 3, from: 3.2, to: 11, stepBack: 0.35, pace: 1.15 },
  pachy: { room: 4, hold: 5.5 }, // room for a run-up while the next charge is not ready
  dilo: { strafe: 0.45, turnEvery: 1.6, room: 4.2, most: 8.4, patience: 2 }, // `room` it wants left after a throw, during which it stands still
  bomber: { from: 6.5, to: 10, crowd: 3, patience: 3 },
  caller: { flee: 1.15 },
  boss: { leash: 11, provoked: 22, memory: 4, home: 1.5 }, // how far a boss goes from its flag, and once it is shot at
  linda: { stepBack: 1.1 },
  // `room`: during their big moves the small ones get this far off the red marks, so that the dads can read them
  spino: { room: 0.5 },
  theri: { room: 0.5 },
  doug: { far: 8, hurry: 1.25, near: 5, brace: 0.55 }, // lumbers up to a dad who is out of reach, plants himself near one
  // wanting to walk and getting nowhere for `after` seconds: forgets its habits for `plain` seconds and just takes the way
  stuck: { after: 1, moved: 0.5, plain: 1.8 },
  kevin: { every: 9, rush: 1.6, pace: 1.3 },
  // whom they go for, in metres that count as closer
  prey: { every: 0.4, stay: 2, behind: 2.5, busy: 2.5, weak: 3, flag: 6, share: 0.35, shareMost: 3.5 },
};

const CAREFUL = new Set(['raptor', 'dilo', 'caller', 'linda']); // sees a hazard about to go off; the others run right in
const SMALL = new Set(['compy', 'raptor']);
const out = { dx: 0, dz: 0, pace: 1 }; // the answer, reused

let born = 0;
/** The dinosaur's own notes. combat.js clears `e.ai` when it spawns. */
function notes(e) {
  if (e.ai) return e.ai;
  const n = born++;
  const ai = e.ai = { n, side: n % 2 ? 1 : -1, lane: ((n * 0.618) % 1) * 2 - 1, thinkAt: 0, preyAt: 0, friends: 9, closer: 9, place: 'open', holdUntil: 0, backUntil: 0, panicUntil: 0, waited: 0, leader: null, post: null, zone: null };
  if (e.gang >= 0) ai.leader = enemies.find((q) => q.active && q.gang === e.gang && !['compy', 'bomber'].includes(q.type)) ?? null;
  if (DINOS[e.type].boss) ai.post = MAP.zones.find((q) => q.final) ?? null;
  return ai;
}

function lookAround(e, ai, dist, px, pz) {
  ai.thinkAt = game.time + HABITS.think * (0.8 + (ai.n % 5) * 0.1);
  ai.place = placeAt(px, pz); // what counts is where the dad stands: that is where the fight is
  ai.zone = ai.place === 'flag' ? flagAt(px, pz) : null;
  if (e.type !== 'compy' && e.type !== 'bomber') return;
  ai.friends = ai.closer = 0;
  for (const q of enemies) {
    if (q === e || !q.active || q.state === 'die' || q.state === 'wait') continue;
    if (Math.hypot(q.x - e.x, q.z - e.z) < 7) ai.friends++;
    if (Math.hypot(q.x - px, q.z - pz) < dist) ai.closer++;
  }
}

const between = ([from, to]) => from + Math.random() * (to - from);

/** One frame of a gang dinosaur that has noticed nobody: a few steps, a stop, a look round. Never at a dad on purpose. */
function loiter(e, ai) {
  const h = HABITS.wait, dt = Math.min(0.1, game.time - (ai.loiterAt ?? game.time));
  ai.loiterAt = game.time;
  if (!ai.waiting) Object.assign(ai, { waiting: true, homeX: e.x, homeZ: e.z, to: null, look: e.facing, until: game.time + Math.random() * h.pause[1] });
  e.speed = 0;
  if (e.stun > 0) return;
  if (!ai.to && game.time >= ai.until) {
    ai.until = game.time + between(h.pause);
    const a = Math.random() * Math.PI * 2, r = h.reach * (0.4 + Math.random() * 0.6);
    const x = ai.homeX + Math.sin(a) * r, z = ai.homeZ + Math.cos(a) * r;
    const free = !enemies.some((q) => q !== e && q.active && q.gang === e.gang && Math.hypot(q.x - x, q.z - z) < h.room);
    if (Math.random() < 0.6 && free && canWalk(e.x, e.z, x, z)) ai.to = { x, z };
    else ai.look = Math.random() * Math.PI * 2;
  }
  if (ai.to) {
    const dx = ai.to.x - e.x, dz = ai.to.z - e.z, d = Math.hypot(dx, dz), step = h.speed * dt;
    // pushed off its line, or there already
    if (d <= step + 0.05 || !canStand(e.x + (dx / d) * step, e.z + (dz / d) * step)) { ai.to = null; ai.until = game.time + between(h.pause); }
    else { e.x += (dx / d) * step; e.z += (dz / d) * step; e.speed = h.speed; ai.look = Math.atan2(dx, dz); }
  }
  const turn = Math.atan2(Math.sin(ai.look - e.facing), Math.cos(ai.look - e.facing));
  e.facing += Math.sign(turn) * Math.min(Math.abs(turn), h.turn * dt);
}

/** It was waiting until now: it stops, turns to the dad (pace 0) and only then runs, the leader first. */
function notice(e, ai) {
  ai.waiting = false;
  const ripple = ai.leader && ai.leader !== e ? Math.hypot(e.x - ai.leader.x, e.z - ai.leader.z) * HABITS.wakeRipple : 0;
  ai.holdUntil = game.time + HABITS.wait.beat + ripple + (ai.n % 5) * 0.05;
}

const towards = (e, x, z) => { out.dx = x - e.x; out.dz = z - e.z; };
/** A spot instead of the dad himself, if it can be walked to in a straight line. */
function via(e, x, z) {
  if (!canWalk(e.x, e.z, x, z)) return false;
  towards(e, x, z);
  return true;
}
function stop() { out.dx = out.dz = 0; out.pace = 0; }
/** Straight away from the dad; along the wall when there is one behind. */
function backOff(e, px, pz) {
  const d = Math.hypot(e.x - px, e.z - pz) || 1, ux = (e.x - px) / d, uz = (e.z - pz) / d;
  for (const a of [0, 0.7, -0.7, 1.3, -1.3]) {
    const x = ux * Math.cos(a) - uz * Math.sin(a), z = ux * Math.sin(a) + uz * Math.cos(a);
    if (!canStand(e.x + x * 1.2, e.z + z * 1.2)) continue;
    out.dx = x; out.dz = z;
    return true;
  }
  return false;
}

/** From the side: a point next to the dad, on the dinosaur's own side of him. */
function flank(e, ai, px, pz, ring, angle) {
  for (const side of [ai.side, -ai.side]) {
    const a = Math.atan2(e.x - px, e.z - pz) + side * angle;
    if (!via(e, px + Math.sin(a) * ring, pz + Math.cos(a) * ring)) continue;
    ai.side = side;
    return true;
  }
  return false;
}

const KINDS = {
  // The interns: brave in a crowd, unsure alone. In the open they fan out, in a street they come as a stream.
  compy(e, ai, px, pz, dist) {
    const h = HABITS.compy;
    if (ai.zone && ai.n % h.hogs === 0 && Math.hypot(e.x - ai.zone.x, e.z - ai.zone.z) < ai.zone.r + 6) { // sits down on the flag
      if (Math.hypot(e.x - ai.zone.x, e.z - ai.zone.z) < 0.6) stop(); else via(e, ai.zone.x, ai.zone.z);
      return;
    }
    if (!combat.escape && dist > h.shyFrom && dist < h.shyTo && ai.friends < h.friends && ai.waited < h.shyWait) { ai.waited += ai.dt; stop(); return; }
    if (ai.place !== 'narrow' && dist > 2.5 && dist < 9) {
      const off = ai.lane * h.fan * Math.min(1, (dist - 1.5) / 5), ux = (px - e.x) / dist, uz = (pz - e.z) / dist;
      via(e, px - uz * off, pz + ux * off);
    }
  },
  // The office worker: never from the front if there is another way. Bites, then lets an intern go first.
  raptor(e, ai, px, pz, dist, foe) {
    const h = HABITS.raptor;
    if (game.time < ai.backUntil) { if (backOff(e, px, pz)) out.pace = 0.8; return; }
    if (combat.escape && dist < 16) { // cuts him off on the way to the minivan
      const spot = ahead(toVan, px, pz, 5);
      if (spot && dist > 3 && via(e, ...spot)) return;
    }
    if (ai.place === 'narrow' || dist < h.from || dist > h.to) return;
    if (flank(e, ai, px + foe.x * 0.4, pz + foe.z * 0.4, h.ring, h.angle)) out.pace = h.pace; // the longer way, so a little faster
  },
  // The salesman: needs a clear lane, and steps back for the run-up while the next charge is not ready.
  pachy(e, ai, px, pz, dist) {
    if (ai.place === 'narrow' || game.time > e.next - 0.2 || dist > HABITS.pachy.hold) return;
    if (dist < HABITS.pachy.room) { if (backOff(e, px, pz)) out.pace = 0.75; else stop(); } else stop();
  },
  // The art director: throws from behind the others and sidesteps between two throws.
  dilo(e, ai, px, pz, dist, foe, sees) {
    if (!sees) return;
    // a dad who walks at it comes closer while it stands and throws, so it makes room for that first, but not for ever
    const h = HABITS.dilo, spec = DINOS.dilo, closing = Math.max(0, (foe.x * (e.x - px) + foe.z * (e.z - pz)) / dist);
    const need = Math.min(h.most, h.room + closing * spec.attack);
    if (dist < Math.max(spec.keep, need)) {
      if (!backOff(e, px, pz)) { stop(); return; } // cornered: throws from where it is
      if (dist < need && game.time > e.next - 0.1 && ai.waited < h.patience) { ai.waited += ai.dt; e.next = game.time + 0.1; }
      return;
    }
    const side = Math.floor(game.time / h.turnEvery + ai.lane) % 2 ? 1 : -1, ux = (px - e.x) / dist, uz = (pz - e.z) / dist;
    if (via(e, e.x - uz * side * 1.2, e.z + ux * side * 1.2)) out.pace = h.strafe; else stop();
  },
  // On his coffee break: strolls along until the others have the dad busy, then runs in.
  bomber(e, ai, px, pz, dist) {
    const h = HABITS.bomber;
    if (combat.escape || ai.place === 'narrow' || dist < h.from || dist > h.to || ai.closer >= h.crowd || ai.waited > h.patience) return;
    ai.waited += ai.dt;
    stop();
  },
  // Management: calls from a distance, and leaves in a hurry when a dad comes over.
  caller(e, ai, px, pz, dist, foe, sees) {
    if (!sees) return;
    if (dist < DINOS.caller.keep && backOff(e, px, pz)) out.pace = HABITS.caller.flee; else stop();
  },
  gary() {}, // straight at him, through everything
  linda(e, ai, px, pz, dist) { // hits, steps back to complain, comes again from the other side
    if (game.time < ai.backUntil) { if (backOff(e, px, pz)) out.pace = 0.9; return; }
    if (dist > 4 && dist < 11) flank(e, ai, px, pz, 3.4, 0.9);
  },
  kevin(e, ai) { // too much coffee: a sprint every few seconds
    const h = HABITS.kevin;
    out.pace = (game.time + ai.n) % h.every < h.rush ? h.pace : 0.9;
  },
  msrex() {},
  spino() {}, // straight at him; his moves are in bosses.js, the crowd makes room for them (beware)
  theri() {},
  // Site foreman in plate armour: nothing hurries him once he is where his tail reaches (the moves are in bosses.js)
  doug(e, ai, px, pz, dist) {
    const h = HABITS.doug;
    out.pace = dist > h.far ? h.hurry : dist < h.near ? h.brace : 1;
  },
};

const toPost = new Int32Array((HALF * 2) ** 2); // distances to the last flag, for the boss on its way back
let postKnown = '';

/** A boss belongs to its flag. It goes back there when the dads are too far away, unless they shoot at it. */
function guard(e, ai, px, pz) {
  const { x, z } = ai.post, h = HABITS.boss;
  const reach = game.time - e.hitAt < h.memory && e.hitAt >= 0 ? h.provoked : h.leash;
  if (Math.hypot(px - x, pz - z) < reach + ai.post.r) return false;
  if (Math.hypot(e.x - x, e.z - z) < h.home) { stop(); return true; }
  if (!via(e, x, z)) {
    const now = gates.map((g) => +g.open).join('') + ai.post.id;
    if (postKnown !== now) { postKnown = now; buildField([ai.post], toPost); }
    towards(e, ...(downhill(toPost, e.x, e.z) ?? [x, z]));
  }
  out.pace = 0.8;
  return true;
}

/** Steps aside: from a hazard about to go off, out of the mud, and out of the way when a boss swings. */
function beware(e) {
  let ax = 0, az = 0;
  const from = (x, z, r) => {
    const ox = e.x - x, oz = e.z - z, d = Math.hypot(ox, oz) || 0.01;
    if (d < r) { ax += (ox / d) * (1.4 - d / r); az += (oz / d) * (1.4 - d / r); }
  };
  if (hazard && CAREFUL.has(e.type)) for (const v of vents) if (hazard.slow || !v.struck) from(v.x, v.z, hazard.r + 1.2);
  // straight ahead of it, a push backwards would only make it dither at the edge: it goes around instead
  const go = Math.hypot(out.dx, out.dz), gx = go ? out.dx / go : 0, gz = go ? out.dz / go : 0, back = ax * gx + az * gz;
  if (back < 0) {
    const side = gx * az - gz * ax >= 0 ? 1 : -1;
    ax += -gx * back + gz * side * back;
    az += -gz * back - gx * side * back;
  }
  const { boss } = combat;
  if (SMALL.has(e.type) && boss?.active && boss.state === 'attack' && !boss.struck) from(boss.x, boss.z, DINOS[boss.type].range + REACH);
  const room = SMALL.has(e.type) && boss?.active ? HABITS[boss.type]?.room : 0;
  if (room) for (const w of combat.warnings) {
    if (!w.boss) continue;
    if (w.r !== undefined) { from(w.x, w.z, w.r + room); continue; }
    // a lane: to the side of it that it is on already
    const ox = e.x - w.x, oz = e.z - w.z, sin = Math.sin(w.angle), cos = Math.cos(w.angle), along = ox * sin + oz * cos, off = ox * cos - oz * sin;
    if (along < -room || along > w.len + room || Math.abs(off) > w.width + room) continue;
    const side = off >= 0 ? 1 : -1;
    ax += side * cos; az -= side * sin;
  }
  if (!ax && !az) return;
  const len = Math.hypot(out.dx, out.dz) || 1;
  out.dx = out.dx / len + ax * 1.6;
  out.dz = out.dz / len + az * 1.6;
  if (!out.pace) out.pace = 0.8;
}

/** Has it been walking for a while without getting anywhere? Whatever the reason, it then takes the plain way. */
function caught(e, ai, dt) {
  const h = HABITS.stuck;
  if (ai.stamp === undefined || game.time - ai.seen > 0.2) { ai.stamp = game.time; ai.fromX = e.x; ai.fromZ = e.z; } // it was doing something else
  ai.seen = game.time;
  if (game.time - ai.stamp >= h.after) {
    if (Math.hypot(e.x - ai.fromX, e.z - ai.fromZ) < h.moved) ai.plainUntil = game.time + h.plain;
    ai.stamp = game.time; ai.fromX = e.x; ai.fromZ = e.z;
  }
  return game.time < ai.plainUntil;
}

/**
 * Direction and pace of a dinosaur that is after the dad at (px, pz). `foe`: his velocity, {x, z}.
 * `sees`: it could attack him from where it stands. Returns {dx, dz, pace}; pace 0 means: stand and look at him.
 */
export function steerDino(e, dt, px, pz, dist, foe, sees) {
  const ai = notes(e);
  ai.dt = dt;
  out.pace = 1;
  if (ai.waiting) notice(e, ai);
  if (game.time < ai.holdUntil) { stop(); return out; }
  if (game.time >= ai.thinkAt) lookAround(e, ai, dist, px, pz);
  if (e.struck) { // it has just hit something
    e.struck = false;
    if (e.type === 'dilo') ai.waited = 0; // may make room again before the next throw
    const rest = HABITS[e.type]?.stepBack;
    if (rest && !e.elite) { ai.backUntil = game.time + rest; ai.side = -ai.side; }
  }

  // the plain way: straight if nothing is in between, otherwise around the walls
  towards(e, px, pz);
  if (dist > 9 || !clear(walk, 1, e.x, e.z, px, pz)) { const next = downhill(field, e.x, e.z); if (next) towards(e, ...next); }

  if (SMALL.has(e.type) && ai.leader?.state === 'die' && !ai.mourned) {
    ai.mourned = true;
    if (e.type === 'compy' && Math.hypot(ai.leader.x - e.x, ai.leader.z - e.z) < HABITS.panicNear) ai.panicUntil = game.time + HABITS.panic;
  }
  if (game.time < ai.panicUntil) { if (backOff(e, px, pz)) out.pace = 1.1; return out; }

  if (ai.post && guard(e, ai, px, pz)) return out;
  // no habit, no hazard, a few cells at a time along the way that is known to be open
  if (ai.plainUntil > game.time && dist > 2) {
    const spot = ahead(field, e.x, e.z, 4);
    if (spot) towards(e, ...spot);
    return out;
  }
  if (!e.elite && dist > 0.01) KINDS[e.type](e, ai, px, pz, dist, foe, sees); // the regional manager just walks up to him
  // the ones that work from a distance wait outside a safe zone
  if ((e.type === 'dilo' || e.type === 'caller') && out.pace && isSafe(px, pz) && !isSafe(e.x, e.z)) {
    const len = Math.hypot(out.dx, out.dz) || 1;
    if (isSafe(e.x + (out.dx / len) * 1.2, e.z + (out.dz / len) * 1.2)) stop();
  }
  beware(e);
  if (out.pace && dist > 3 + DINOS[e.type].radius && !(e.type === 'dilo' && sees)) caught(e, ai, dt); // a spitter in range sidesteps on purpose
  return out;
}

// How many are after each dad, so that they split up instead of all running at the same one.
const after = new Map();
let countedAt = -1;
function countHunters(dads) {
  if (game.time >= countedAt && game.time - countedAt < 0.25) return;
  countedAt = game.time;
  for (const d of dads) after.set(d, 0);
  for (const q of enemies) if (q.active && q.foe && q.state !== 'die' && q.state !== 'wait') after.set(q.foe, (after.get(q.foe) ?? 0) + 1);
}

/** Which dad this dinosaur goes for: the nearest one on his feet, bent a little by what each kind likes. */
export function pickPrey(e, dads) {
  const h = HABITS.prey, ai = notes(e);
  // combat.js asks this every frame, also for a sleeper, and then leaves it where it is
  if (e.state === 'wait' && e.gang >= 0) loiter(e, ai);
  if (e.foe && !e.foe.self.down && game.time < ai.preyAt) return e.foe;
  ai.preyAt = game.time + h.every;
  countHunters(dads);
  const fewest = Math.min(...dads.filter((d) => !d.self.down).map((d) => after.get(d)));
  let best = dads[0], near = Infinity;
  for (const d of dads) {
    if (d.self.down) continue;
    const { x, z } = d.body.position;
    let score = Math.hypot(e.x - x, e.z - z);
    if (d === e.foe) score -= h.stay;
    score += Math.min(h.shareMost, (after.get(d) - fewest) * h.share);
    if (e.type === 'raptor' && Math.abs(wrap(Math.atan2(e.x - x, e.z - z) - d.body.heading)) > 1.6) score -= h.behind; // he is looking the other way
    if (e.type === 'bomber') { let n = 0; for (const q of enemies) if (q.active && q !== e && q.foe === d && q.state === 'attack') n++; if (n > 1) score -= h.busy; }
    if (e.type === 'linda') score -= h.weak * (1 - d.self.hp / d.stats.maxHp); // the weaker customer
    if (e.type === 'msrex' && ai.post && Math.hypot(x - ai.post.x, z - ai.post.z) < ai.post.r) score -= h.flag; // hands off her flag
    if (score < near) { near = score; best = d; }
  }
  return best;
}

/** How a waiting gang notices a dad: well inside the screen, so that it is seen waiting first. */
export const NOTICE = { sees: 10, hears: 7 };
export const notices = (dist, steps, seen) => steps >= 0 && steps < NOTICE.sees * 2 && (dist < NOTICE.hears || (dist < NOTICE.sees && seen));
