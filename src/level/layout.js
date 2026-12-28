// Single data source of the test area: visuals and colliders are both built from it.
// Units are metres. +X is lower right, +Z lower left (the camera looks from the +X+Z corner).
import { seeded } from './random.js';

export const ROAD_HALF = 5; // road half width
const SIDEWALK = 3.5;
export const CURB = 0.15;
const GRID = 44; // distance between junctions
export const BOUND = 52; // edge of the playable area

const a = ROAD_HALF;
const b = GRID - ROAD_HALF;
const c = GRID + ROAD_HALF;
const SEGMENTS = [[-c - 32, -c], [-b, -a], [a, b], [c, c + 32]];

export const roads = [-GRID, 0, GRID];
export const blocks = [];
export const buildings = [];
export const props = [];
export const lamps = [];
export const trees = [];
export const lawns = [];
export const colliders = [{ x: 0, y: -0.5, z: 0, hx: 90, hy: 0.5, hz: 90 }];

const rng = seeded(1993);
const BRICKS = ['#8d4a35', '#7a3d30', '#a0624a', '#6b4a3f', '#8a6f5a', '#5c5f66'];
const SIGNS = ['MILK & MORE', 'GASTOWN HARDWARE', 'ALL NITE DONUTS', 'RAIN CITY RECORDS', 'VHS & CHILL', 'BIG AL\'S TOOLS'];
let signIndex = 0;

function building(x0, z0, x1, z1, floors, opts = {}) {
  const h = 4.4 + (floors - 1) * 3.3;
  const x = (x0 + x1) / 2;
  const z = (z0 + z1) / 2;
  const w = x1 - x0;
  const d = z1 - z0;
  buildings.push({
    x, z, w, d, h, floors,
    color: BRICKS[Math.floor(rng() * BRICKS.length)],
    seed: Math.floor(rng() * 1e6),
    sign: opts.sign ? SIGNS[signIndex++ % SIGNS.length] : null,
    ...opts.extra,
  });
  colliders.push({ x, y: h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2 });
}

const PROP_SIZE = { // collider half sizes (x, y, z) in metres
  car_sedan: [1.05, 0.8, 2.25], car_taxi: [1.05, 0.8, 2.25], car_police: [1.05, 0.8, 2.25],
  car_hatchback: [1.05, 0.8, 1.95], car_stationwagon: [1.05, 0.8, 2.25],
  dumpster: [1.05, 0.6, 0.67], firehydrant: [0.25, 0.4, 0.25], bench: [0.95, 0.25, 0.4],
  bush: null, trafficlight_B: [0.15, 2, 0.15], trash_A: null,
  box_A: [0.48, 0.43, 0.48], box_B: [0.38, 0.4, 0.38], barrier: [1.5, 0.5, 0.35], steamclock: [0.55, 1.8, 0.55],
};

function prop(type, x, z, rotDeg = 0, y = 0) {
  const rot = (rotDeg * Math.PI) / 180;
  props.push({ type, x, y, z, rot });
  const s = PROP_SIZE[type];
  if (s) colliders.push({ x, y: y + s[1], z, hx: s[0], hy: s[1], hz: s[2], rot });
}

function lamp(x, z) {
  lamps.push({ x, z });
  colliders.push({ x, y: 2, z, hy: 2, r: 0.18 });
}

function tree(x, z, size) {
  trees.push({ x, z, size, hue: rng() });
  colliders.push({ x, y: 1.5, z, hy: 1.5, r: 0.28 * size });
}

// --- Blocks with sidewalks -------------------------------------------------------
SEGMENTS.forEach(([x0, x1], i) => SEGMENTS.forEach(([z0, z1], j) => {
  blocks.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 });
  colliders.push({ x: (x0 + x1) / 2, y: CURB / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hy: CURB / 2, hz: (z1 - z0) / 2 });

  const inner = i > 0 && i < 3 && j > 0 && j < 3;
  if (inner) return;
  // outer ring so the map edge is not empty; edges near the camera stay low
  const near = i === 3 || j === 3;
  const bx0 = x0 + SIDEWALK, bx1 = x1 - SIDEWALK, bz0 = z0 + SIDEWALK, bz1 = z1 - SIDEWALK;
  const floors = () => (near ? 1 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 3));
  if (i === 0 || i === 3) {
    const mid = bz0 + (bz1 - bz0) * (0.4 + rng() * 0.2);
    building(bx0, bz0, bx1, mid, floors(), { sign: i === 0 && j < 3 });
    building(bx0, mid, bx1, bz1, floors());
  } else {
    const mid = bx0 + (bx1 - bx0) * (0.4 + rng() * 0.2);
    building(bx0, bz0, mid, bz1, floors(), { sign: j === 0 });
    building(mid, bz0, bx1, bz1, floors());
  }
}));

// --- Four inner blocks -------------------------------------------------------------
const lo = ROAD_HALF + SIDEWALK; // 8.5
const hi = b - SIDEWALK; // 35.5

// north (top of the screen): four buildings with alleys
building(-hi, -hi, -24, -24, 4);
building(-20, -hi, -lo, -24, 3);
building(-hi, -20, -24, -lo, 3, { sign: true });
building(-20, -20, -lo, -lo, 4, { sign: true, extra: { watertower: true } });
prop('dumpster', -22.9, -14, 90, CURB);
prop('dumpster', -14, -23.1, 0, CURB);
prop('box_A', -21, -26, 15, CURB);
prop('box_B', -20.9, -27, 50, CURB);

// east (right of the screen): one large building with two shops in front
building(lo, -hi, 22, -lo, 3, { sign: true });
building(22, -hi, hi, -23, 2);
building(26, -19, hi, -lo, 2, { sign: true });
prop('dumpster', 24, -21, 90, CURB);
prop('box_A', 23.2, -12, 0, CURB);
prop('box_A', 23.3, -13.1, 20, CURB);

// west (left of the screen): building and car park
building(-hi, lo, -23, hi, 3, { sign: true });
building(-19, 23, -lo, hi, 2, { sign: true });
prop('car_hatchback', -17, 13, 0, CURB);
prop('car_stationwagon', -13.4, 13.4, 4, CURB);
prop('dumpster', -21.6, 27, 90, CURB);

// south (bottom of the screen): a plaza inspired by Maple Tree Square
lawns.push({ x: 22, z: 22, w: 24, d: 24 });
prop('steamclock', 9.4, 9.4, 45, CURB);
[[14, 14, 1.1], [26, 13, 0.9], [31, 21, 1.15], [14, 27, 1], [22, 31, 1.2], [30, 31, 0.95]].forEach(([x, z, s]) => tree(x, z, s));
[[20, 9, 0], [9, 20, 90], [25, 24, 45]].forEach(([x, z, r]) => prop('bench', x, z, r, CURB));
[[17, 17], [18, 16.4], [28, 17], [19, 28], [12.5, 31], [31.5, 26]].forEach(([x, z]) => prop('bush', x, z, x * 40, CURB));

// --- Street vehicles, left as if abandoned in a hurry ---------------------------
prop('car_taxi', -3.4, -13, 4);
prop('car_sedan', 3.6, -24, 176);
prop('car_police', -10.5, 1.2, 62);
prop('car_stationwagon', 15, -3.6, 88);
prop('car_hatchback', 27, 3.4, -96);
prop('car_sedan', -3.5, 21, -8);
prop('car_taxi', 3.2, 33, 165);
prop('car_sedan', -30, -3.5, 91);
prop('car_hatchback', 47, 12, 10);
prop('car_stationwagon', -47, -16, 185);
prop('car_sedan', 14, 47, 84);
prop('car_taxi', -18, -47, 97);

[[6, -11], [-6, 12], [-29, 6], [30, -6]].forEach(([x, z]) => prop('firehydrant', x, z, 0, CURB));
prop('trafficlight_B', -5.7, -5.7, 0, CURB);
prop('trafficlight_B', 5.7, -5.7, 270, CURB);

// --- Street lamps ---------------------------------------------------------
for (const s of [-1, 1]) {
  for (const t of [-31, -13, 13, 31]) {
    lamp(s * 5.8, t + s * 3);
    lamp(t - s * 3, s * 5.8);
  }
  for (const t of [-40, -20, 20]) {
    lamp(s * 49.8, t);
    lamp(t, s * 49.8);
  }
}
lamp(22, 20);

// --- Map edge: concrete barriers at the road ends plus an invisible wall ---------
for (const r of roads) {
  for (const s of [-1, 1]) {
    for (const o of [-3.3, 0, 3.3]) {
      prop('barrier', r + o, s * (BOUND + 0.6), o * 2);
      prop('barrier', s * (BOUND + 0.6), r + o, 90 + o * 2);
    }
  }
}
for (const s of [-1, 1]) {
  colliders.push({ x: s * (BOUND + 0.5), y: 3, z: 0, hx: 0.3, hy: 3, hz: 60 });
  colliders.push({ x: 0, y: 3, z: s * (BOUND + 0.5), hx: 60, hy: 3, hz: 0.3 });
}
