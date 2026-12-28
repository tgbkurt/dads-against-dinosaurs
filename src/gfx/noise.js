// Tileable procedural noise, generated once at start-up (no download).
import * as THREE from 'three';
import { seeded } from '../level/random.js';

const smooth = (t) => t * t * (3 - 2 * t);

// Layered value noise; dim = 2 or 3, edges wrap.
function field(size, dim, cells, octaves, seed) {
  const total = size ** dim;
  const out = new Float32Array(total);
  let amp = 1, sum = 0;
  for (let o = 0; o < octaves; o++) {
    const n = cells * 2 ** o;
    const rng = seeded(seed + o * 17);
    const grid = Float32Array.from({ length: n ** dim }, rng);
    const at = (x, y, z) => grid[(x % n) + (y % n) * n + (dim === 3 ? (z % n) * n * n : 0)];
    for (let i = 0; i < total; i++) {
      const x = ((i % size) / size) * n, y = ((Math.floor(i / size) % size) / size) * n, z = dim === 3 ? (Math.floor(i / size / size) / size) * n : 0;
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
      const u = smooth(x - xi), w = smooth(y - yi), s = smooth(z - zi);
      const layer = (k) => (at(xi, yi, k) * (1 - u) + at(xi + 1, yi, k) * u) * (1 - w) + (at(xi, yi + 1, k) * (1 - u) + at(xi + 1, yi + 1, k) * u) * w;
      out[i] += amp * (dim === 3 ? layer(zi) * (1 - s) + layer(zi + 1) * s : layer(0));
    }
    sum += amp;
    amp *= 0.5;
  }
  let lo = Infinity, hi = -Infinity;
  for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return out.map((v) => (v - lo) / (hi - lo));
}

export function fogNoise() {
  const size = 32;
  const t = new THREE.Data3DTexture(Uint8Array.from(field(size, 3, 4, 3, 5), (v) => v * 255), size, size, size);
  t.format = THREE.RedFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

// R: wide patches, G: medium detail, B: fine grain, A: second independent patches.
export function groundNoise() {
  const size = 256;
  const ch = [field(size, 2, 4, 4, 11), field(size, 2, 16, 3, 23), field(size, 2, 64, 2, 37), field(size, 2, 6, 4, 51)];
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) for (let c = 0; c < 4; c++) data[i * 4 + c] = ch[c][i] * 255;
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
