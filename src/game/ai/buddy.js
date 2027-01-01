// How the second dad thinks while nobody plays him. The rules in words are in docs/ai-behaviour.md.
// He only answers with what a player could press: a direction, dash and ability. A second player replaces this file's answer.
import { PLAYER } from '../../config.js';
import { MAP } from '../../level/maps/index.js';
import { BOSSES } from '../bosses.js';
import { DASH } from '../skills.js';
import { game } from '../state.js';
import { hazard, vents } from '../world.js';
import { clear, combat, DINOS, enemies, guide, HITBOX, REACH, REVIVE, walk } from '../combat.js';
import { hold, wayTo } from './hold.js';
import { canStand, canWalk, flagAt, follow, placeAt } from './nav.js';

// Distances in metres, times in seconds.
export const BUDDY = {
  side: 2.4, behind: 1.8, // his place next to the other dad, and in a narrow street
  leash: 5, // while fighting he never goes further away than this
  settle: 0.35, restart: 1.1, // stops this close to his place, and moves again once it is this far away
  elbow: 0.9, elbowEnd: 1.6, // steps away from dinosaurs closer than this, until they are this far away
  think: 0.25, // how often he looks for a new place
  smooth: 0.09, // his direction changes this softly, except when he dodges
  weak: 0.35, // below this share of his health he keeps the other dad between himself and them
  margin: 0.35, // how far he stays out of a red mark
  react: 0.3, // he sees a red mark this late, like a person
  catchUp: 7, // dashes after the other dad from here on
  dashOver: 10, // in the wave mode: dashes when his place is this far away
  rush: 1.12, rushFar: 1.3, // walks this much faster when he is more than 3.5 m or 6 m behind
  // walking on the spot for `stuck`: a step to the side (left and right in turn), then the plain way, cell by cell
  stuck: 0.5, sidestep: 0.25, detour: 1.5,
  revive: 1.2, // how close he stands to help him up
  crowd: { blower: 4, cooler: 5 }, // dinosaurs his ability has to catch
  opening: 8, // a boss who stands open counts this much closer when he picks whom to shoot
};

const mind = { side: 1, resting: false, sideAt: 0, thinkAt: 0, ox: 0, oz: 0, tx: 0, tz: 0, crowded: false, mx: 0, mz: 0, at: 0, wasX: 0, wasZ: 0, movedAt: 0, plainUntil: 0, around: 1, aroundUntil: 0 };
const steps = []; // where the other dad walked lately: a way that surely fits, also through gaps the grid does not know
const intent = { x: 0, z: 0, dash: false, ability: false, why: '' };
const chasers = [];

// ---- red marks ----
const inMark = (m, x, z, margin) => {
  if (m.r !== undefined) return Math.hypot(x - m.x, z - m.z) < m.r + margin;
  const ox = x - m.x, oz = z - m.z, sin = Math.sin(m.angle), cos = Math.cos(m.angle), along = ox * sin + oz * cos;
  return along > -margin && along < m.len + margin && Math.abs(ox * cos - oz * sin) < m.width + margin;
};
const marks = [];
function findMarks(me) {
  marks.length = 0;
  // a shared circle is a place to go, and in a split-up move his own circle only hurts the other dad
  for (const w of combat.warnings) if (game.time - w.from > BUDDY.react && w.kind !== 'together' && !(w.kind === 'apart' && w.on === me)) marks.push(w);
  const { boss } = combat;
  if (boss?.active && boss.state === 'attack' && !boss.struck && boss.t > BUDDY.react) {
    const spec = DINOS[boss.type];
    const at = game.time + spec.hit - boss.t;
    marks.push({ x: boss.x, z: boss.z, r: spec.range + REACH, at, until: at });
  }
}
const marked = (x, z, margin = HITBOX + BUDDY.margin) => marks.some((m) => inMark(m, x, z, margin));

/** The nearest spot outside all red marks, or null if there is none within 6 m. */
function wayOut(x, z) {
  for (let r = 0.8; r <= 6; r += 0.7) {
    let best = null, most = -Infinity;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, tx = x + Math.sin(a) * r, tz = z + Math.cos(a) * r;
      if (marked(tx, tz) || !canWalk(x, z, tx, tz)) continue;
      let space = 6; // of equal ones, the side with fewer dinosaurs
      for (const c of chasers) space = Math.min(space, Math.hypot(c.e.x - tx, c.e.z - tz));
      if (space > most) { most = space; best = { x: tx, z: tz, r }; }
    }
    if (best) return best;
  }
  return null;
}

// ---- the boss's shared circle ----
/** Both dads have to be in it when it strikes. It follows the one it was aimed at, so he stands still and the other comes. */
function meeting(self, meet) {
  const { x, z } = self.position, d = Math.hypot(meet.x - x, meet.z - z), inner = meet.r - 1.2;
  mind.movedAt = game.time;
  mind.resting = false;
  intent.why = 'hold';
  if (meet.on !== self.who && d > inner) {
    let to = [meet.x, meet.z];
    if (!canWalk(x, z, ...to)) to = behindHim(x, z) ?? follow(guide, x, z) ?? to;
    go(to[0] - x, to[1] - z);
    intent.why = 'meet';
    intent.dash = game.time >= self.nextDash && d - inner > self.speed * Math.max(0, meet.at - game.time - 0.15) && canWalk(x, z, meet.x, meet.z);
    if (marked(x + intent.x * 0.7, z + intent.z * 0.7, HITBOX)) { go(0, 0); intent.dash = false; intent.why = 'wait'; }
  }
  mind.mx = intent.x; mind.mz = intent.z; mind.at = game.time;
  return intent;
}

// ---- his place ----
/** The ring he stays in: during Overtime that one, even while the other dad steps out of it, else the one the other dad is in. */
const ringOf = (lx, lz) => (combat.overtime && MAP.zones.find((q) => q.id === combat.overtime.zone)) || flagAt(lx, lz);

function place(self, lead, down) {
  const { x: lx, z: lz } = lead.position;
  if (down) return { x: lx, z: lz };
  let tx = 0, tz = 0, n = 0; // where they come from
  for (const { e } of chasers) { const d = Math.hypot(e.x - lx, e.z - lz); if (d < 11) { tx += (e.x - lx) / (d + 1); tz += (e.z - lz) / (d + 1); n++; } }
  const moving = Math.hypot(lead.velocity.x, lead.velocity.z) > 1;
  // remembered softly, so that one dinosaur running past does not send him to the other side
  mind.tx += (tx - mind.tx) * 0.35; mind.tz += (tz - mind.tz) * 0.35;
  tx = mind.tx; tz = mind.tz;
  let ux = Math.sin(lead.heading), uz = Math.cos(lead.heading); // forwards
  if (n && Math.hypot(tx, tz) > 0.3) { const d = Math.hypot(tx, tz); ux = tx / d; uz = tz / d; }
  else if (moving) { const d = Math.hypot(lead.velocity.x, lead.velocity.z); ux = lead.velocity.x / d; uz = lead.velocity.z / d; }
  const cx = lx + (moving ? lead.velocity.x * 0.3 : 0), cz = lz + (moving ? lead.velocity.z * 0.3 : 0);

  const spots = [];
  const spot = (along, side) => spots.push([cx + ux * along + uz * side, cz + uz * along - ux * side]);
  if (self.hp / self.maxHp < BUDDY.weak && n) { spot(-BUDDY.side, 0); spot(-1.6, mind.side * 1.6); }
  if (placeAt(lx, lz) === 'narrow') { spot(-BUDDY.behind, 0); spot(0, mind.side * 1.5); }
  // the side he is on already; he changes over at most once a second
  const now = (self.position.x - lx) * uz - (self.position.z - lz) * ux;
  if (Math.sign(now) !== mind.side && Math.abs(now) > 0.8 && game.time - mind.sideAt > 1) { mind.side = Math.sign(now); mind.sideAt = game.time; }
  for (const s of [mind.side, -mind.side]) spot(0.2, s * BUDDY.side);
  spot(-BUDDY.behind, 0); spot(-1.3, mind.side * 1.3); spot(0, mind.side * 1.1);

  const ring = ringOf(lx, lz); // both stand inside the ring
  for (const s of spots) {
    if (ring) {
      const d = Math.hypot(s[0] - ring.x, s[1] - ring.z), most = ring.r - 0.5;
      if (d > most) { s[0] = ring.x + ((s[0] - ring.x) / d) * most; s[1] = ring.z + ((s[1] - ring.z) / d) * most; }
    }
    if (canStand(...s) && !marked(...s) && clear(walk, 1, lx, lz, ...s) && !inHazard(...s)) return { x: s[0], z: s[1] };
  }
  return { x: lx - ux, z: lz - uz };
}
const inHazard = (x, z) => !!hazard?.slow && vents.some((v) => Math.hypot(v.x - x, v.z - z) < hazard.r);

function go(x, z, strength = 1) {
  const d = Math.hypot(x, z);
  intent.x = d > 0.001 ? (x / d) * strength : 0;
  intent.z = d > 0.001 ? (z / d) * strength : 0;
}

function wantsAbility(self) {
  const { x, z } = self.position;
  if (game.time < self.nextAbility || !chasers.length) return false;
  // against armour he keeps the ability for an opening
  const { boss } = combat, big = boss?.active && boss.state !== 'die' && Math.hypot(boss.x - x, boss.z - z) < 7 && (!BOSSES[boss.type]?.armour || boss.openUntil > game.time);
  if (self.id === 'hank') { // the blower: whoever is close, and bombers and salesmen above all
    let n = 0;
    for (const { e, d } of chasers) if (d < 5.5) n += e.type === 'bomber' || e.type === 'pachy' || e.elite ? 2 : 1;
    return n >= BUDDY.crowd.blower || (big && n >= 2);
  }
  let most = 0; // the cooler: a pack standing close together
  for (const { e, d } of chasers) {
    if (d > 11) continue;
    let n = 0;
    for (const q of chasers) if (Math.hypot(q.e.x - e.x, q.e.z - e.z) < 3.4) n++;
    most = Math.max(most, n);
  }
  return most >= BUDDY.crowd.cooler || !!big;
}

/** The furthest of the other dad's footsteps he can get to from here, or null. */
function behindHim(x, z) {
  for (let i = steps.length - 1; i >= 0; i--) {
    const s = steps[i], d = Math.hypot(s[0] - x, s[1] - z);
    if (d < 0.9 || (d < 9 && canWalk(x, z, ...s))) return d < 0.45 ? steps[i + 1] ?? null : s; // on it already: the next one
  }
  return null;
}

/**
 * What he would press now. self and lead: {position, velocity, heading, hp, maxHp, down};
 * self also {id: 'hank' | 'jerry', speed (m/s), nextDash, nextAbility, who (his entry in dads.js)}.
 */
export function thinkBuddy(self, lead) {
  Object.assign(intent, { x: 0, z: 0, dash: false, ability: false, why: 'rest' });
  if (self.down) return intent;
  const { x, z } = self.position, { x: lx, z: lz } = lead.position, apart = Math.hypot(lx - x, lz - z);
  chasers.length = 0;
  for (const e of enemies) {
    if (!e.active || e.state === 'die' || e.state === 'wait') continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < 14) chasers.push({ e, d });
  }
  findMarks(self.who);
  const last = steps.at(-1);
  if (!last || Math.hypot(last[0] - lx, last[1] - lz) > 0.6) { steps.push([lx, lz]); if (steps.length > 40) steps.shift(); }
  intent.ability = wantsAbility(self);
  const canDash = game.time >= self.nextDash;

  // 1. out of a red mark, whatever else is going on
  if (marked(x, z, HITBOX + 0.1)) {
    const exit = wayOut(x, z);
    const on = marks.filter((m) => inMark(m, x, z, HITBOX + 0.1));
    // time until it strikes; a mark that stays on the ground afterwards is only walked out of
    const until = Math.min(...on.map((m) => (m.at ?? m.until) - game.time).filter((t) => t > 0));
    if (exit) go(exit.x - x, exit.z - z);
    else go(x - on[0].x, z - on[0].z);
    intent.dash = canDash && (!exit || exit.r > self.speed * Math.max(0, until - 0.08));
    intent.why = 'dodge';
    mind.mx = intent.x; mind.mz = intent.z; mind.at = game.time;
    mind.resting = false;
    return intent;
  }

  const meet = !lead.down && combat.warnings.find((w) => w.kind === 'together' && game.time - w.from > BUDDY.react && game.time < w.at);
  if (meet) return meeting(self, meet);

  // 2. the way to his place
  // his place is kept relative to the other dad and looked for again a few times a second
  if (game.time >= mind.thinkAt || lead.down || marked(lx + mind.ox, lz + mind.oz)) {
    mind.thinkAt = game.time + BUDDY.think;
    const spot = place(self, lead, lead.down);
    mind.ox = spot.x - lx; mind.oz = spot.z - lz;
  }
  // the wave mode gives him a place of his own to hold
  const goal = self.post ?? { x: lx + mind.ox, z: lz + mind.oz };
  const far = Math.hypot(goal.x - x, goal.z - z);

  const near = lead.down ? BUDDY.revive : BUDDY.settle;
  if (mind.resting ? far > Math.max(BUDDY.restart, near + 0.2) : far > near) {
    mind.resting = false;
    let to = [goal.x, goal.z];
    if (Math.hypot(x - mind.wasX, z - mind.wasZ) > 0.4) { mind.wasX = x; mind.wasZ = z; mind.movedAt = game.time; }
    if (game.time - mind.movedAt > BUDDY.stuck && far > 1.5) { mind.plainUntil = game.time + BUDDY.detour; mind.movedAt = game.time; mind.aroundUntil = game.time + BUDDY.sidestep; mind.around = -mind.around; }
    if (game.time < mind.plainUntil) to = (self.post ? wayTo(goal, x, z) : guide(x, z)) ?? to;
    else if (!canWalk(x, z, ...to)) to = (self.post ? wayTo(goal, x, z) : behindHim(x, z) ?? follow(guide, x, z)) ?? to;
    // slower for the last metre, unless the other dad is running
    const running = Math.hypot(lead.velocity.x, lead.velocity.z) / self.speed;
    go(to[0] - x, to[1] - z, Math.min(1, Math.max(far / 0.9, running, 0.35)));
    if (game.time < mind.aroundUntil) go(intent.x * 0.3 - intent.z * mind.around, intent.z * 0.3 + intent.x * mind.around);
    intent.why = lead.down ? 'help' : 'follow';
    intent.dash = canDash && (self.post ? far > BUDDY.dashOver : apart > BUDDY.catchUp) && clear(walk, 1, x, z, ...to) && Math.hypot(to[0] - x, to[1] - z) > 3;
  } else { mind.resting = true; mind.movedAt = game.time; }

  // 3. elbow room: away from teeth, but not away from the other dad and not while helping him up
  {
    let ax = 0, az = 0;
    const elbow = mind.crowded ? BUDDY.elbowEnd : BUDDY.elbow;
    mind.crowded = false;
    for (const { e, d } of chasers) {
      const gap = d - DINOS[e.type].radius;
      if (gap < elbow) { mind.crowded = true; ax += ((x - e.x) / (d || 1)) * (1.15 - gap / elbow); az += ((z - e.z) / (d || 1)) * (1.15 - gap / elbow); }
    }
    const push = Math.hypot(ax, az);
    if (push > 0.15) {
      const mx = intent.x * 0.6 + ax / push, mz = intent.z * 0.6 + az / push, d = Math.hypot(mx, mz) || 1;
      const tx = x + (mx / d) * 0.9, tz = z + (mz / d) * 0.9;
      const ring = ringOf(lx, lz), stays = !ring || Math.hypot(tx - ring.x, tz - ring.z) < ring.r - 0.2;
      const ax0 = self.post?.x ?? lx, az0 = self.post?.z ?? lz;
      if (canStand(tx, tz) && !marked(tx, tz) && stays && Math.hypot(tx - ax0, tz - az0) < (lead.down ? REVIVE.radius - 0.4 : BUDDY.leash)) { go(mx, mz); intent.why = 'elbow'; mind.resting = false; }
    }
  }

  // softly, so that he does not twitch
  const k = game.time > mind.at && game.time - mind.at < 0.2 ? 1 - Math.exp(-(game.time - mind.at) / BUDDY.smooth) : 1;
  mind.at = game.time;
  mind.mx += (intent.x - mind.mx) * k; mind.mz += (intent.z - mind.mz) * k;
  intent.x = mind.mx; intent.z = mind.mz;
  if (Math.hypot(intent.x, intent.z) < 0.12) intent.x = intent.z = 0;

  // 4. never into a red mark: waits in front of it
  const len = Math.hypot(intent.x, intent.z);
  if (len > 0 && marked(x + (intent.x / len) * 0.7, z + (intent.z / len) * 0.7, HITBOX)) {
    // a line left lying between him and the other dad: over it with a dash, if the far side is clear
    const ux = intent.x / len, uz = intent.z / len, far = DASH.speed * DASH.time, tx = x + ux * far, tz = z + uz * far;
    const lying = marks.some((m) => m.len !== undefined && m.at <= game.time && inMark(m, x + ux * 0.7, z + uz * 0.7, HITBOX));
    if (lying && canDash && apart > 4 && !marked(tx, tz) && canWalk(x, z, tx, tz)) { intent.dash = true; intent.why = 'over'; }
    else { go(0, 0); intent.dash = false; intent.why = 'wait'; mind.movedAt = game.time; }
  }
  return intent;
}

/** Metres added to a target's distance when he picks whom to shoot (less is better): first whoever is at the other dad's throat. */
export function buddyTarget(lead, { down, target }, e) {
  let score = 0;
  const d = Math.hypot(e.x - lead.position.x, e.z - lead.position.z);
  if (d < 3) score -= down ? 4 : 2;
  if (e === target && !DINOS[e.type].boss && !e.elite) score += 1.5; // not both on the same small one
  if (DINOS[e.type].boss && e.openUntil > game.time) score -= BUDDY.opening;
  return score;
}

const seen = (d) => ({ who: d, id: d.kind, position: d.body.position, velocity: d.body.velocity, heading: d.body.heading, hp: d.self.hp, maxHp: d.stats.maxHp, down: d.self.down,
  speed: PLAYER.speed * d.stats.speed, nextDash: d.skills.nextDash, nextAbility: d.skills.nextAbility });

/** Called every frame while nobody plays the second dad (move.js). Writes only to his input (dads.js). */
export function steerPartner(d, lead) {
  const { input } = d;
  const held = hold();
  const go = combat.won ? null : thinkBuddy({ ...seen(d), post: held }, seen(lead));
  input.move.set(go?.x ?? 0, 0, go?.z ?? 0);
  if (!go) return;
  let away = Math.hypot(lead.body.position.x - d.body.position.x, lead.body.position.z - d.body.position.z);
  // holding a side, what counts is the way to his place, not to the other dad
  if (held) away = Math.hypot(held.x - d.body.position.x, held.z - d.body.position.z);
  input.rush = go.why === 'dodge' || go.why === 'over' ? 1 : away > 6 ? BUDDY.rushFar : away > 3.5 ? BUDDY.rush : 1;
  input.prefer = (e) => buddyTarget(lead.body, lead.self, e);
  if (go.dash) input.press('dash');
  if (go.ability) input.press('ability');
}
