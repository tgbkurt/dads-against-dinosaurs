// Distance-to-shore texture built from the map water pieces. Waves, foam and wet sand read it.
// R: distance to shore (metres, negative at sea). G: is a beach nearby (0..1).
import * as THREE from 'three';
import { HALF } from '../level/maps/builder.js';

export const SHORE_HALF = HALF + 10;
const N = SHORE_HALF * 4; // half a metre per pixel
const SAND = /^#(e3cd92|f0ddaa)$/i;

const inside = (s, x, z) => (s.rx ? ((x - s.x) / s.rx) ** 2 + ((z - s.z) / s.rz) ** 2 < 1 : Math.abs(x - s.x) <= s.w / 2 && Math.abs(z - s.z) <= s.d / 2);

function distances(mask) { // exact Euclidean distance: rows first, then columns
  const row = new Float32Array(N * N), out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    let d = 1e4;
    for (let x = 0; x < N; x++) row[y * N + x] = d = mask[y * N + x] ? 0 : d + 1;
    d = 1e4;
    for (let x = N - 1; x >= 0; x--) row[y * N + x] = Math.min(row[y * N + x], d = mask[y * N + x] ? 0 : d + 1);
  }
  const R = 48; // looking this many pixels away is enough
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let best = R * R;
    for (let k = Math.max(0, y - R); k < Math.min(N, y + R); k++) best = Math.min(best, row[k * N + x] ** 2 + (k - y) ** 2);
    out[y * N + x] = Math.sqrt(best);
  }
  return out;
}

function blur(src, r) {
  let a = src;
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 0], [0, 1]]) {
    const b = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += a[Math.min(N - 1, Math.max(0, y + dy * k)) * N + Math.min(N - 1, Math.max(0, x + dx * k))];
      b[y * N + x] = s / (2 * r + 1);
    }
    a = b;
  }
  return a;
}

/** Metres to the water at a point of the map, negative in it. Ready once shoreTexture() has run. */
let field = null;
export function shoreDistance(x, z) {
  const at = (v) => Math.min(N - 1, Math.max(0, Math.floor(((v + SHORE_HALF) / (SHORE_HALF * 2)) * N)));
  return field ? field[at(z) * N + at(x)] : 99;
}

export function shoreTexture(map) {
  const px = (SHORE_HALF * 2) / N;
  const sea = new Uint8Array(N * N), land = new Uint8Array(N * N), sand = new Float32Array(N * N);
  const beach = map.flats.filter((f) => SAND.test(f.color));
  const far = map.flats.filter((f) => /^#2f6f99$/i.test(f.color)); // sea beyond the map border
  for (let i = 0; i < N * N; i++) {
    const x = ((i % N) + 0.5) * px - SHORE_HALF, z = (Math.floor(i / N) + 0.5) * px - SHORE_HALF;
    sea[i] = [...map.waters, ...far].some((w) => inside(w, x, z)) ? 1 : 0;
    land[i] = 1 - sea[i];
    sand[i] = !sea[i] && beach.some((f) => inside(f, x, z)) ? 1 : 0;
  }
  const toSea = distances(sea), toLand = distances(land);
  const signed = blur(toSea.map((d, i) => (d - toLand[i]) * px), 5); // smooths the 2 m steps
  field = signed;
  const near = distances(sand).map((d) => 1 - Math.min(1, Math.max(0, (d * px - 1) / 9)));
  const soft = blur(near, 2);
  const data = new Uint16Array(N * N * 2);
  for (let i = 0; i < N * N; i++) {
    data[i * 2] = THREE.DataUtils.toHalfFloat(signed[i]);
    data[i * 2 + 1] = THREE.DataUtils.toHalfFloat(soft[i]);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
