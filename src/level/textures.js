// Textures are generated in code: nothing to download, no licences.
import * as THREE from 'three';
import { seeded } from './random.js';

function noiseGrid(size, cells, rng) {
  const g = Float32Array.from({ length: cells * cells }, rng);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * cells, v = (y / size) * cells;
      const i = Math.floor(u), j = Math.floor(v);
      const f = u - i, h = v - j;
      const s = f * f * (3 - 2 * f), t = h * h * (3 - 2 * h);
      const at = (p, q) => g[(q % cells) * cells + (p % cells)];
      out[y * size + x] = (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t)
        + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
    }
  }
  return out;
}

function finish(data, size, srgb) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function normalFromHeight(height, size, strength) {
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const ny = (at(x, y - 1) - at(x, y + 1)) * strength;
      const l = Math.hypot(nx, ny, 1);
      data.set([(nx / l) * 127 + 128, (ny / l) * 127 + 128, 127 / l + 128, 255], (y * size + x) * 4);
    }
  }
  return finish(data, size, false);
}

function build(size, strength, sample) {
  const color = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const [value, h] = sample(x, y, i);
      const v = Math.max(0, Math.min(255, value * 255));
      color.set([v, v, v, 255], i * 4);
      height[i] = h;
    }
  }
  return { map: finish(color, size, true), normalMap: normalFromHeight(height, size, strength) };
}

/** 2.4 m x 2.4 m of brick; the colour is multiplied as a per-building tint. */
export function brickTexture() {
  const size = 512, cols = 10, rows = 30;
  const rng = seeded(7);
  const fine = noiseGrid(size, 128, rng);
  const stain = noiseGrid(size, 6, rng);
  const shade = Array.from({ length: cols * rows * 2 }, rng);
  return build(size, 2.2, (x, y, i) => {
    const r = Math.floor((y / size) * rows);
    const u = (x / size) * cols + (r % 2) * 0.5;
    const fx = u % 1, fy = ((y / size) * rows) % 1;
    const mortar = fx < 0.05 || fy < 0.14;
    const tone = shade[r * cols + (Math.floor(u) % cols)];
    return mortar
      ? [0.42 + fine[i] * 0.1, 0]
      : [0.55 + tone * 0.35 + fine[i] * 0.12 - stain[i] * 0.18, 0.8 + fine[i] * 0.3];
  });
}

/** 4 m x 4 m of asphalt. */
export function asphaltTexture() {
  const size = 512;
  const rng = seeded(11);
  const grit = noiseGrid(size, 256, rng);
  const mid = noiseGrid(size, 40, rng);
  const big = noiseGrid(size, 5, rng);
  return build(size, 1.6, (x, y, i) => [0.42 + grit[i] * 0.3 + mid[i] * 0.12 + big[i] * 0.16, grit[i] * 0.8 + mid[i] * 0.5]);
}

/** 3 m x 3 m of sidewalk: 1.5 m concrete slabs. */
export function pavingTexture() {
  const size = 512;
  const rng = seeded(13);
  const grit = noiseGrid(size, 200, rng);
  const stain = noiseGrid(size, 7, rng);
  const tone = [0.05, -0.03, -0.05, 0.03];
  return build(size, 2, (x, y, i) => {
    const u = (x / size) * 2, v = (y / size) * 2;
    const joint = u % 1 < 0.02 || v % 1 < 0.02;
    if (joint) return [0.25, 0];
    return [0.62 + tone[Math.floor(u) + Math.floor(v) * 2] + grit[i] * 0.14 - stain[i] * 0.2, 1 + grit[i] * 0.25];
  });
}

/** Lit window: four interiors side by side. */
export function litWindowTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const g = cv.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const x = i * 128;
    const grad = g.createRadialGradient(x + 64, 26, 4, x + 64, 60, 100);
    grad.addColorStop(0, '#fff');
    grad.addColorStop(0.5, '#b5b5b5');
    grad.addColorStop(1, '#4a4a4a');
    g.fillStyle = grad;
    g.fillRect(x, 0, 128, 128);
    g.fillStyle = 'rgba(20,14,10,.62)';
    if (i === 0) { g.fillRect(x, 0, 26, 128); g.fillRect(x + 102, 0, 26, 128); }
    if (i === 1) for (let y = 0; y < 74; y += 9) g.fillRect(x, y, 128, 5);
    if (i === 2) { g.fillRect(x + 14, 78, 40, 50); g.fillRect(x + 76, 60, 10, 68); g.fillRect(x + 62, 48, 38, 20); }
    if (i === 3) { g.beginPath(); g.arc(x + 78, 66, 15, 0, 7); g.fill(); g.fillRect(x + 54, 82, 48, 46); }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function signTexture(text) {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 80;
  const g = cv.getContext('2d');
  g.fillStyle = '#12100e';
  g.fillRect(0, 0, 512, 80);
  g.font = '56px Impact, "Arial Narrow Bold", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText(text, 256, 43, 480);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
