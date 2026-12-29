// How the ground looks to someone who has to decide where to walk: room around a cell, kind of place, way to a point.
// Uses the walking grid of combat.js. No drawing, no React: it also runs in plain Node.
import { HALF } from '../../level/maps/builder.js';
import { MAP } from '../../level/maps/index.js';
import { gates } from '../gates.js';
import { centre, clear, index, isSafe, N, walk } from '../combat.js';

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const CELLS = (HALF * 2) ** 2; // not N * N: combat.js may still be loading when this line runs
const room = new Uint8Array(CELLS); // cells to the nearest wall, at most 9
const wide = new Uint8Array(CELLS); // the most room within two cells: a spot by the wall of a wide street is not narrow
let known = '';

function measure() {
  const now = gates.map((g) => +g.open).join('');
  if (known === now + MAP.id) return;
  known = now + MAP.id;
  const at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? 0 : room[i + j * N]);
  for (let k = 0; k < N * N; k++) room[k] = walk[k] ? 9 : 0;
  for (let pass = 1; pass < 9; pass++) {
    for (let k = 0; k < N * N; k++) {
      if (room[k] < pass) continue;
      const i = k % N, j = (k / N) | 0;
      if (STEPS.some(([di, dj]) => at(i + di, j + dj) < pass)) room[k] = pass;
    }
  }
  for (let k = 0; k < N * N; k++) {
    const i = k % N, j = (k / N) | 0;
    let most = 0;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) most = Math.max(most, at(i + a, j + b));
    wide[k] = most;
  }
}

export const canStand = (x, z) => { const k = index(x, z); return k >= 0 && !!walk[k]; };
export const canWalk = (ax, az, bx, bz) => canStand(bx, bz) && clear(walk, 1, ax, az, bx, bz);

export const flagAt = (x, z, margin = 0) => MAP.zones.find((q) => Math.hypot(x - q.x, z - q.z) < q.r + margin);

/** 'safe' (raised flag), 'flag' (one that can still go up), 'narrow' (no room to walk around someone) or 'open'. */
export function placeAt(x, z) {
  if (isSafe(x, z)) return 'safe';
  if (flagAt(x, z)) return 'flag';
  measure();
  const k = index(x, z);
  return k >= 0 && wide[k] <= 2 ? 'narrow' : 'open';
}

/** Middle of the neighbouring cell that is one step closer in a distance field, or null. */
export function downhill(field, x, z) {
  const k = index(x, z);
  if (k < 0) return null;
  const i = k % N, j = (k / N) | 0;
  let best = field[k] >= 0 ? field[k] : Infinity, to = -1;
  for (const [di, dj] of STEPS) {
    const a = i + di, b = j + dj;
    if (a < 0 || b < 0 || a >= N || b >= N) continue;
    const v = field[a + b * N];
    if (v < 0 || v >= best || !walk[i + b * N] || !walk[a + j * N]) continue;
    best = v;
    to = a + b * N;
  }
  return to < 0 ? null : centre(to);
}

/** Smooths a way along a field: the furthest of the next few cells that can be walked to in a straight line. */
export const ahead = (field, x, z, cells = 6) => follow((a, b) => downhill(field, a, b), x, z, cells);
/** The same with a function that gives the next cell from a point. */
export function follow(next1, x, z, cells = 6) {
  let at = [x, z], best = null;
  for (let n = 0; n < cells; n++) {
    const next = next1(...at);
    if (!next || (best && !clear(walk, 1, x, z, ...next))) break;
    best = at = next;
  }
  return best;
}
