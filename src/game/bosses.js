// The bosses: phases by health, and big moves with a warning on the ground and an opening afterwards.
// Plain logic, runs in Node. combat.js hands in what it needs with setupBosses(), so there is no import loop.
// The simple melee swing and Kevin's vote stay in combat.js.
import { game } from './state.js';

let api = null; // {combat, dads, DINOS, HITBOX, hurt, say, move, openGround, clearShot, bowl}
export const setupBosses = (parts) => { api = parts; };

// `phases`: share of health at which the next phase starts. Per phase: the moves, taken in this order, and the
// seconds of ordinary fighting between two of them.
export const BOSSES = {
  gary: { phases: [0.5], every: [4, 3], moves: [['charge'], ['double', 'stomp']] },
  linda: { phases: [0.66, 0.33], every: [4, 3.5, 3], moves: [['towels'], ['rope', 'towels'], ['rope', 'towels', 'charge']] },
  kevin: { phases: [0.66, 0.33], every: [4.5, 4, 3.5], moves: [['stomp'], ['spill', 'stomp'], ['spill', 'charge', 'stomp']] },
  msrex: { phases: [0.66, 0.33], every: [4, 3.5, 3], moves: [['charge', 'march'], ['march', 'apart', 'charge'], ['together', 'march', 'apart', 'charge']] },
  // armour: the share of damage that gets through while he is not open
  doug: { phases: [0.66, 0.33], every: [4, 3.5, 3], moves: [['sweep'], ['stomp', 'sweep'], ['spin', 'sweep', 'charge']], armour: 0.65 },
  // charge: what differs from MOVE.charge. `full`: the whole lane up to the first wall, and running into the wall
  // leaves him open for `crash` seconds
  spino: { phases: [0.66, 0.33], every: [4, 3.5, 3], moves: [['charge', 'sides'], ['lanes', 'charge', 'sides'], ['double', 'lanes', 'sides']], charge: { full: true, short: 4, len: 22, speed: 14, crash: 3.2, rate: 2.5 } },
  theri: { phases: [0.66, 0.33], every: [4, 3.5, 3], moves: [['slash', 'slam'], ['slash', 'prune', 'slam'], ['prune', 'slash', 'slam']] },
};

export const MOVE = {
  first: 2, near: 14, // seconds after waking until the first big move; only with a dad this close and in sight
  roar: 1.6, // the moment between two phases: no damage either way
  charge: { wind: 1.1, speed: 13, len: 14, width: 1.3, damage: 1, miss: 2.4, recover: 0.6 }, // damage: times the boss's own
  stomp: { r: 5.5, wind: 1.3, damage: 1, open: 1.6 },
  towels: { r: 2.4, wind: 1.2, damage: 1, stay: 6, tick: 4, extra: 2, open: 1.5 },
  rope: { len: 20, width: 0.9, wind: 1.4, damage: 1, stay: 7, tick: 5, open: 1.5 },
  spill: { r: 2, ring: 4.2, n: 5, wind: 1.2, damage: 0.8, stay: 6, tick: 7, open: 1.5 },
  march: { r: 2.4, n: 4, step: 3.2, wind: 1.1, gap: 0.3, damage: 1, open: 1.8 },
  // Doug's tail: an arc of blows at the dad he turns his back on, and all the way round with one gap to stand in
  sweep: { r: 2.3, far: 3.9, n: 5, spread: 0.62, wind: 1.2, gap: 0.14, damage: 1, open: 2.2 },
  spin: { r: 2, far: 4.4, n: 8, wind: 1.3, gap: 0.14, damage: 0.9, open: 2.6 },
  // Spino: tail to both sides (front and back are safe), and three lanes one after the other with room between
  sides: { r: 2.3, far: 3.8, spread: 0.45, wind: 1.4, damage: 1, open: 2 },
  lanes: { len: 18, width: 1.2, apart: 4.4, wind: 1.3, gap: 0.4, damage: 1, open: 2 },
  // Theri: both claws across the front; the same and then behind him; and the slam that leaves them stuck
  slash: { r: 2.4, far: 4.6, n: 5, spread: 0.5, wind: 1.3, damage: 1, open: 1.6 },
  prune: { r: 2.4, far: 4.6, n: 5, spread: 0.5, wind: 1.2, gap: 0.9, damage: 0.9, open: 2 },
  slam: { r: 4, far: 4.4, wind: 1.6, damage: 1.2, open: 3.2 },
  // the two that need both dads; skipped when only one is standing
  apart: { r: 4, wind: 2, damage: 24, open: 1.5 }, // each dad's circle hurts the other one: split up
  together: { r: 3.2, wind: 2.4, alone: 40, shared: 10, missed: 26, open: 2.2 }, // one circle, the damage is shared: regroup
};

const DUOS = new Set(['apart', 'together']);
const standing = () => api.dads.filter((d) => !d.self.down);
const pos = (d) => d.body.position;

/** Fresh boss state; combat.js calls it when the boss wakes. */
export function wakeBoss(e) {
  Object.assign(e, { phase: 1, act: null, anim: null, rate: null, mark: null, turn: 0, aimed: 0, nextMove: game.time + MOVE.first });
}

/** Takes back every warning and every strike still to come. */
export function clearBoss() {
  const { combat } = api;
  combat.strikes.length = 0;
  combat.warnings = combat.warnings.filter((w) => !w.boss);
}

/** Damage stops at the next phase's line, so that a strong build still sees every phase. */
export function bossDamage(e, amount) {
  if (e.state === 'roar') return 0;
  const armour = BOSSES[e.type]?.armour;
  if (armour && !(e.openUntil > game.time)) amount *= armour;
  const line = BOSSES[e.type]?.phases[(e.phase ?? 1) - 1];
  if (line === undefined) return amount;
  const at = api.DINOS[e.type].hp * line;
  return e.hp > at ? Math.min(amount, e.hp - at) : amount;
}

function warn(shape, wind, stay = 0, more = {}) {
  const w = { from: game.time, at: game.time + wind, until: game.time + wind + stay, full: wind, by: null, boss: true, ...shape, ...more };
  api.combat.warnings.push(w);
  return w;
}
const circle = (x, z, r) => ({ x, z, r });
const inside = (w, d) => {
  const { x, z } = pos(d), pad = api.HITBOX;
  if (w.r !== undefined) return Math.hypot(x - w.x, z - w.z) < w.r + pad;
  const ox = x - w.x, oz = z - w.z, sin = Math.sin(w.angle), cos = Math.cos(w.angle), along = ox * sin + oz * cos;
  return along > -pad && along < w.len + pad && Math.abs(ox * cos - oz * sin) < w.width + pad;
};

/** A mark that strikes when its warning is full, and may then stay on the ground hurting whoever walks in. */
function strike(e, shape, { wind, stay = 0, damage, tick = 0 }) {
  const w = warn(shape, wind, stay);
  api.combat.strikes.push({ w, type: e.type, damage, tick, done: false });
}

/** Strikes that are due; runs every frame, also while the boss does something else. */
export function updateStrikes() {
  const { combat, hurt } = api;
  if (!combat.strikes.length) return;
  for (const s of combat.strikes) {
    const { w } = s;
    if (game.time < w.at) {
      if (w.on && !w.on.self.down) Object.assign(w, { x: pos(w.on).x, z: pos(w.on).z }); // it follows him until it strikes
      continue;
    }
    if (!s.done) {
      s.done = true;
      combat.blasts.push({ x: w.r ? w.x : w.x + Math.sin(w.angle) * w.len * 0.5, z: w.r ? w.z : w.z + Math.cos(w.angle) * w.len * 0.5, r: w.r ?? 3, at: game.time, kind: 'fire', boss: true });
      if (w.kind === 'apart') { for (const d of api.dads) if (d !== w.on && inside(w, d)) hurt(s.damage, s.type, d); }
      else if (w.kind === 'together') share(s);
      else for (const d of api.dads) if (inside(w, d)) hurt(s.damage, s.type, d);
    } else if (s.tick) for (const d of api.dads) if (inside(w, d)) hurt(s.tick, s.type, d); // hurt() has its own short immunity
  }
  combat.strikes = combat.strikes.filter((s) => !s.done || game.time < s.w.until);
}

// stand together: each takes a little; alone it hurts a lot; nobody in it (he was down) and both pay
function share(s) {
  const up = standing(), in_ = up.filter((d) => inside(s.w, d)), m = MOVE.together;
  if (in_.length >= 2) for (const d of in_) api.hurt(m.shared, s.type, d);
  else if (in_.length === 1) api.hurt(up.length < 2 ? m.shared : m.alone, s.type, in_[0]);
  else for (const d of up) api.hurt(m.missed, s.type, d);
}

/** The next dad to aim a move at: they take turns. */
function target(e) {
  const up = standing();
  return up[e.aimed++ % up.length];
}

const open = (e, seconds) => { e.openUntil = game.time + seconds; };
const done = (e) => {
  e.state = 'chase'; e.t = 0; e.act = null; e.anim = null; e.rate = null;
  e.nextMove = game.time + BOSSES[e.type].every[e.phase - 1];
};

const chargeOf = (e) => ({ ...MOVE.charge, ...BOSSES[e.type].charge });

/** How far it is along `angle` before something is in the way. */
function reach(e, angle, most) { // e: anything with x and z
  for (let d = 1; d < most; d += 0.5) if (!api.openGround(e.x + Math.sin(angle) * d, e.z + Math.cos(angle) * d)) return d;
  return most;
}

function startCharge(e, more) {
  const d = target(e), { x, z } = pos(d), m = chargeOf(e);
  e.facing = Math.atan2(x - e.x, z - e.z);
  const len = m.full ? reach(e, e.facing, m.len) : Math.min(m.len, Math.hypot(x - e.x, z - e.z) + 4);
  // right up against a wall there is no run to make, only a free opening: the tail instead
  if (m.full && len < m.short) { BEGIN.sides(e); return; }
  e.rate = null;
  Object.assign(e, { state: 'move', t: 0, anim: 'Idle', act: { name: 'charge', len, hit: false, swept: new Set(), wall: m.full && len < m.len, ...more } });
  warn({ x: e.x, z: e.z, angle: e.facing, len, width: m.width }, m.wind, (len / m.speed) * 0.6);
}

// What each move does when it begins.
const BEGIN = {
  charge: (e) => startCharge(e),
  double: (e) => startCharge(e, { again: true }),
  stomp(e) {
    const m = MOVE.stomp;
    strike(e, circle(e.x, e.z, m.r), { wind: m.wind, damage: m.damage * api.DINOS[e.type].damage });
    hold(e, 'stomp', m.wind, m.open);
  },
  towels(e) {
    const m = MOVE.towels, hit = { wind: m.wind, stay: m.stay, tick: m.tick, damage: m.damage * api.DINOS[e.type].damage };
    for (const d of standing()) strike(e, circle(pos(d).x, pos(d).z, m.r), hit);
    const { x, z } = pos(target(e));
    for (let i = 0; i < m.extra; i++) {
      const a = e.turn * 2.4 + i * (Math.PI * 2 / m.extra);
      strike(e, circle(x + Math.sin(a) * m.r * 2.2, z + Math.cos(a) * m.r * 2.2, m.r), hit);
    }
    hold(e, 'towels', m.wind, m.open);
  },
  rope(e) { // a line across the way between her and him: to get over it, dash
    const m = MOVE.rope, { x, z } = pos(target(e));
    const a = Math.atan2(x - e.x, z - e.z) + Math.PI / 2, mx = (x + e.x) / 2, mz = (z + e.z) / 2;
    strike(e, { x: mx - Math.sin(a) * m.len / 2, z: mz - Math.cos(a) * m.len / 2, angle: a, len: m.len, width: m.width },
      { wind: m.wind, stay: m.stay, tick: m.tick, damage: m.damage * api.DINOS[e.type].damage });
    hold(e, 'rope', m.wind, m.open);
  },
  spill(e) {
    const m = MOVE.spill;
    for (let i = 0; i < m.n; i++) {
      const a = e.turn * 0.7 + (i / m.n) * Math.PI * 2;
      strike(e, circle(e.x + Math.sin(a) * m.ring, e.z + Math.cos(a) * m.ring, m.r), { wind: m.wind, stay: m.stay, tick: m.tick, damage: m.damage * api.DINOS[e.type].damage });
    }
    hold(e, 'spill', m.wind, m.open);
  },
  march(e) { // circles walking from her to him, one after the other
    const m = MOVE.march, { x, z } = pos(target(e)), a = Math.atan2(x - e.x, z - e.z);
    e.facing = a;
    for (let i = 0; i < m.n; i++) {
      const far = (i + 1) * m.step;
      strike(e, circle(e.x + Math.sin(a) * far, e.z + Math.cos(a) * far, m.r), { wind: m.wind + i * m.gap, damage: m.damage * api.DINOS[e.type].damage });
    }
    hold(e, 'march', m.wind + (m.n - 1) * m.gap, m.open);
  },
  sweep(e) { // he turns his back, and the tail comes round from one side to the other
    const m = MOVE.sweep, { x, z } = pos(target(e)), a = Math.atan2(x - e.x, z - e.z), way = e.turn % 2 ? 1 : -1;
    e.facing = a + Math.PI;
    for (let i = 0; i < m.n; i++) {
      const b = a + way * (i - (m.n - 1) / 2) * m.spread;
      strike(e, circle(e.x + Math.sin(b) * m.far, e.z + Math.cos(b) * m.far, m.r), { wind: m.wind + i * m.gap, damage: m.damage * api.DINOS[e.type].damage });
    }
    hold(e, 'sweep', m.wind + (m.n - 1) * m.gap, m.open);
  },
  spin(e) { // the whole way round; the place left out, opposite the dad he watches, is safe
    const m = MOVE.spin, { x, z } = pos(target(e)), a = Math.atan2(x - e.x, z - e.z) + Math.PI;
    for (let i = 1; i < m.n; i++) {
      const b = a + (i / m.n) * Math.PI * 2;
      strike(e, circle(e.x + Math.sin(b) * m.far, e.z + Math.cos(b) * m.far, m.r), { wind: m.wind + i * m.gap, damage: m.damage * api.DINOS[e.type].damage });
    }
    hold(e, 'spin', m.wind + (m.n - 1) * m.gap, m.open);
  },
  sides(e) { // square on to a dad, and the tail swings out to both sides
    const m = MOVE.sides, { x, z } = pos(target(e)), a = Math.atan2(x - e.x, z - e.z);
    e.facing = a;
    for (const side of [-1, 1]) for (const off of [-m.spread, m.spread]) {
      const b = a + side * Math.PI / 2 + off;
      strike(e, circle(e.x + Math.sin(b) * m.far, e.z + Math.cos(b) * m.far, m.r), { wind: m.wind, damage: m.damage * api.DINOS[e.type].damage });
    }
    hold(e, 'sides', m.wind, m.open, { clip: 'Sweep', hit: 0.77, keep: 1 });
  },
  lanes(e) { // the harbour's lanes close: the middle one first, then one on each side
    const m = MOVE.lanes, { x, z } = pos(target(e)), a = Math.atan2(x - e.x, z - e.z);
    e.facing = a;
    [0, -1, 1].forEach((side, i) => {
      const off = side * m.apart, from = { x: e.x + Math.cos(a) * off, z: e.z - Math.sin(a) * off };
      const len = reach(from, a, m.len); // it ends at the fence; a lane that would lie in the water is left out
      if (len < 3) return;
      strike(e, { ...from, angle: a, len, width: m.width }, { wind: m.wind + i * m.gap, damage: m.damage * api.DINOS[e.type].damage });
    });
    hold(e, 'lanes', m.wind + 2 * m.gap, m.open);
  },
  slash(e) {
    const m = MOVE.slash, { x, z } = pos(target(e)), a = Math.atan2(x - e.x, z - e.z);
    e.facing = a;
    arc(e, m, a, m.wind);
    hold(e, 'slash', m.wind, m.open, { clip: 'Slash', hit: 0.65, keep: 1 });
  },
  prune(e) { // in front, and a moment later behind him
    const m = MOVE.prune, { x, z } = pos(target(e)), a = Math.atan2(x - e.x, z - e.z);
    e.facing = a;
    arc(e, m, a, m.wind);
    arc(e, m, a + Math.PI, m.wind + m.gap);
    hold(e, 'prune', m.wind + m.gap, m.open, { clip: 'Slash', hit: 0.65, at: m.wind, keep: 1 });
  },
  slam(e) { // both claws into the ground, where they stick
    const m = MOVE.slam, { x, z } = pos(target(e)), a = Math.atan2(x - e.x, z - e.z);
    e.facing = a;
    strike(e, circle(e.x + Math.sin(a) * m.far, e.z + Math.cos(a) * m.far, m.r), { wind: m.wind, damage: m.damage * api.DINOS[e.type].damage });
    hold(e, 'slam', m.wind, m.open, { clip: 'Slam', hit: 0.88, keep: 0 });
  },
  apart(e) {
    const m = MOVE.apart;
    for (const d of standing()) strike(e, { ...circle(pos(d).x, pos(d).z, m.r), on: d, kind: 'apart' }, { wind: m.wind, damage: m.damage });
    api.say('Spread out!', m.wind);
    hold(e, 'apart', m.wind, m.open);
  },
  together(e) {
    const m = MOVE.together, d = target(e);
    strike(e, { ...circle(pos(d).x, pos(d).z, m.r), on: d, kind: 'together' }, { wind: m.wind, damage: m.alone });
    api.say('Stand together!', m.wind);
    hold(e, 'together', m.wind, m.open);
  },
};

// circles fanned out around the angle `a`
function arc(e, m, a, wind) {
  for (let i = 0; i < m.n; i++) {
    const b = a + (i - (m.n - 1) / 2) * m.spread;
    strike(e, circle(e.x + Math.sin(b) * m.far, e.z + Math.cos(b) * m.far, m.r), { wind, damage: m.damage * api.DINOS[e.type].damage });
  }
}

/**
 * He stands and winds up for `wind` seconds, then stands open for a moment. A move with a clip of its own gives
 * the second in it where the blow lands (`hit`); it is played so that this falls on the warning (`at`, or the
 * end of the wind-up). `keep`: the speed the clip goes on at while he is open; 0 leaves him in the blow.
 */
function hold(e, name, wind, after, { clip, hit, at = wind, keep } = {}) {
  const anim = clip ?? (e.type === 'msrex' && name !== 'apart' ? 'Stamp' : 'Attack');
  e.rate = clip ? hit / at : null;
  Object.assign(e, { state: 'move', t: 0, anim, act: { name, wind, after, keep } });
}

function runCharge(e, dt) {
  const { act } = e, m = chargeOf(e), running = e.t - m.wind;
  if (running < 0) { e.speed = 0; return; }
  const { x, z } = e;
  e.speed = m.speed; e.anim = e.type === 'gary' || e.type === 'spino' ? 'Charge' : 'Run'; // the two with a charge clip
  e.rate = m.rate ?? null;
  api.move(e, Math.sin(e.facing) * m.speed * dt, Math.cos(e.facing) * m.speed * dt);
  api.bowl(e, m.width, act.swept);
  for (const d of standing()) {
    if (act.hit || Math.hypot(pos(d).x - e.x, pos(d).z - e.z) >= m.width + api.HITBOX) continue;
    act.hit = true;
    api.hurt(m.damage * api.DINOS[e.type].damage, e.type, d);
  }
  const stopped = Math.hypot(e.x - x, e.z - z) < m.speed * dt * 0.3;
  if (!stopped && running * m.speed < act.len) return;
  e.speed = 0;
  api.combat.warnings = api.combat.warnings.filter((w) => !(w.boss && w.len && w.width === m.width));
  if (act.again) { startCharge(e); return; } // straight on to the other one
  const crashed = act.wall && !act.hit; // into the wall
  if (crashed) api.combat.blasts.push({ x: e.x, z: e.z, r: 3, at: game.time, kind: 'fire', boss: true });
  Object.assign(act, { name: 'rest', wind: 0, after: crashed ? m.crash : act.hit ? m.recover : m.miss });
  e.t = 0; e.anim = 'Idle'; e.rate = null;
  open(e, act.after);
}

function nextPhase(e) {
  const plan = BOSSES[e.type], line = plan.phases[e.phase - 1];
  if (line === undefined || e.hp > api.DINOS[e.type].hp * line + 0.01) return false;
  e.phase++;
  clearBoss();
  Object.assign(e, { state: 'roar', t: 0, speed: 0, anim: 'Attack', rate: null, act: null, turn: 0, stun: 0, openUntil: 0, mark: null });
  api.combat.blasts.push({ x: e.x, z: e.z, r: 9, at: game.time, kind: 'call' });
  api.say(`${api.DINOS[e.type].boss} ${e.phase > plan.phases.length ? 'is furious!' : 'is getting angry!'}`, 2.5);
  return true;
}

/**
 * One frame of an awake boss, before the ordinary rules. True: he is busy, combat.js leaves him alone this frame.
 */
export function updateBoss(e, dt, fighting) {
  if (e.phase === undefined) wakeBoss(e); // put into the fight without being woken (tests do this)
  if (e.mark === 'open' && game.time >= e.openUntil) e.mark = null;
  if (e.openUntil > game.time && e.mark !== 'open') { e.mark = 'open'; e.markAt = game.time; }
  if (e.state === 'roar') {
    if (e.t >= MOVE.roar) done(e);
    return true;
  }
  if (nextPhase(e)) return true;
  if (e.state === 'move') {
    const { act } = e;
    if (act.name === 'charge') { runCharge(e, dt); return true; }
    e.speed = 0;
    if (act.wind && e.t >= act.wind) {
      act.wind = 0; e.t = 0;
      if (act.keep === undefined) e.anim = 'Idle'; else e.rate = act.keep;
      open(e, act.after);
    }
    else if (!act.wind && e.t >= act.after) done(e);
    return true;
  }
  const plan = BOSSES[e.type];
  if (!plan || !fighting || e.state !== 'chase' || game.time < e.nextMove) return false;
  const up = standing();
  if (!up.some((d) => Math.hypot(pos(d).x - e.x, pos(d).z - e.z) < MOVE.near && api.clearShot(e, d))) return false;
  const moves = plan.moves[e.phase - 1];
  let name = moves[e.turn++ % moves.length];
  if (DUOS.has(name) && up.length < 2) name = moves[e.turn++ % moves.length];
  if (DUOS.has(name) && up.length < 2) name = 'stomp';
  BEGIN[name](e);
  return true;
}
