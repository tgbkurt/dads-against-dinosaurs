// The wave mode: where the computer dad stands. He holds his own side, crosses over when the other one needs him and
// his own is quiet, repairs between two waves and drops it all to help the other dad up (buddy.js walks him there).
import { MAP } from '../../level/maps/index.js';
import { buildField, enemies, field } from '../combat.js';
import { lead, partner } from '../dads.js';
import { game } from '../state.js';
import { barricades, gapTo, ownSide, SIEGE, WAVES, waves } from '../waves.js';
import { downhill } from './nav.js';

// Metres and seconds.
export const HOLD = {
  ahead: 4, // dinosaurs that arrive this soon already count for their side
  inside: 9, // one that broke in still counts while it is this close to its side's post
  crowd: 5, // this many at the other dad's side are too many for him: come and help
  weak: 0.5, // or he is below this share of his health
  stay: 3, // having gone somewhere, he does not change his mind again for this long (unless his own side is attacked)
  slide: 3, // he moves this far along his barricades to where they press
  last: 6, // with this few left and no more coming, he goes after them wherever they are
  speed: 4, // his walking speed, to judge how long a way takes
};

const mind = { side: null, since: -99 };

/** Dinosaurs at a side: on the street, just inside it, or about to arrive. `z` or `x`: where along it they press. */
function pressure(side) {
  const { dir: [dx, dz], post } = MAP.entrances[side];
  const line = barricades.find((b) => b.side === side);
  let n = 0, along = 0;
  for (const e of enemies) {
    if (!e.active || e.state === 'die' || e.side !== side) continue;
    const outside = (e.x - line.x) * dx + (e.z - line.z) * dz > 0;
    if (!outside && Math.hypot(e.x - post[0], e.z - post[1]) > HOLD.inside) continue;
    n++;
    along += dx ? e.z : e.x;
  }
  const there = n ? along / n : null;
  for (const q of waves.queue) if (q.side === side && q.at < game.time + HOLD.ahead) n++;
  const open = barricades.some((b) => b.side === side && b.state === 'wrecked');
  return { n, open, along: there };
}

/** In front of that side: its post, moved along the barricades towards where they press. */
function front(side, along) {
  const { dir: [dx], post: [px, pz] } = MAP.entrances[side];
  const shift = (from) => (along === null || along === undefined ? 0 : Math.max(-HOLD.slide, Math.min(HOLD.slide, along - from)));
  return dx ? { x: px, z: pz + shift(pz) } : { x: px + shift(px), z: pz };
}

const behind = (b) => { const [dx, dz] = MAP.entrances[b.side].dir; return { x: b.x - dx * 1.4, z: b.z - dz * 1.4 }; };

/** The section of these sides he should repair: his own side's first, then the most broken and nearest. */
function toMend(sides) {
  const { position: p } = partner.body, lp = lead.body.position;
  const theirs = (b) => gapTo(b, lp.x, lp.z) < SIEGE.near; // he is at it already
  for (const side of sides) {
    const best = barricades.filter((b) => b.side === side && b.hp < SIEGE.hp && !theirs(b))
      .sort((a, b) => a.hp - b.hp || Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (best) return best;
  }
  return null;
}

const mopping = () => !waves.queue.length && enemies.filter((e) => e.active && e.state !== 'die').length <= HOLD.last;

function during(own, other) {
  const at = { [own]: pressure(own), south: pressure('south'), [other]: pressure(other) };
  if (at[own].n) return own;
  // mopping up: a wave does not end while one of them stands about somewhere
  if (mopping()) return at.south.n ? 'south' : at[other].n ? other : own;
  const needs = at[other].n && (at[other].n >= HOLD.crowd || at[other].open || lead.self.hp < lead.stats.maxHp * HOLD.weak);
  // south belongs to both: he takes it whenever his own is quiet
  const want = at.south.n ? 'south' : needs ? other : null;
  if (want !== mind.side && game.time - mind.since > HOLD.stay) { mind.side = want; mind.since = game.time; }
  return mind.side && at[mind.side].n ? mind.side : want ?? own;
}

/** Where the computer dad should be; null: with the other dad (to help him up, or no wave mode). */
export function hold() {
  if (!WAVES || !partner || lead.self.down) return null;
  const own = ownSide(partner), other = ownSide(lead);
  if (game.time < mind.since) mind.since = -99; // a new night
  if (waves.state === 'rest') {
    mind.side = null;
    const next = waves.sides.includes(own) ? own : waves.sides.includes('south') ? 'south' : own;
    // back in time: to his place for the next wave, before it starts
    const [nx, nz] = MAP.entrances[next].post;
    const b = toMend([own, 'south', other]);
    if (b) {
      const spot = behind(b), back = Math.hypot(spot.x - nx, spot.z - nz) / HOLD.speed;
      const mending = gapTo(b, partner.body.position.x, partner.body.position.z) < SIEGE.near;
      if (b.side === own || waves.at - game.time > back + (mending ? 0 : SIEGE.mend)) return spot;
    }
    return front(next, null);
  }
  const side = during(own, other), { n, along } = pressure(side), spot = front(side, along);
  // the last of them may stand back on the street, calling or spitting: right up to the barricades to reach them
  if (n && mopping()) { const [dx, dz] = MAP.entrances[side].dir; const b = barricades.find((q) => q.side === side); if (dx) spot.x = b.x - dx * 1.4; else spot.z = b.z - dz * 1.4; }
  return spot;
}

const path = new Int32Array(field.length);
let known = '';

/** The next point on the way to his place, around whatever is in between; null if there is none. */
export function wayTo(goal, x, z) {
  const now = [Math.round(goal.x), Math.round(goal.z), ...barricades.map((b) => +(b.state === 'wrecked'))].join();
  if (now !== known) { known = now; buildField([goal], path); }
  return downhill(path, x, z);
}
