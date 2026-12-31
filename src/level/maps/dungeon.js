// Turns an open map into streets and rooms. The map lists where the dad can walk; everything else
// becomes a city block: a low invisible box that stops him, a wall or hedge along its edge, and
// buildings and trees inside. Call it after the map's own props, so nothing is put on top of them.
import { HALF } from './builder.js';
import { PROPS } from './props.js';

const SIZE = HALF * 2; // cells of 1 m
// buildings to fill the blocks with; `clear`: metres of block needed to the north-west so it hides no street
const BUILDINGS = [
  { name: 'glassTower2', scale: 1.25, clear: 11 },
  { name: 'glassTower1', scale: 1.2, clear: 11 },
  { name: 'skyscraper', scale: 1, clear: 10 },
  { name: 'midRise', scale: 1.15, clear: 6 },
  { name: 'midRise', scale: 0.8, clear: 4 },
  { name: 'shop1', scale: 1.1, clear: 2 },
  { name: 'shop2', scale: 1.1, clear: 2 },
  { name: 'shop3', scale: 1.1, clear: 2 },
];

const inside = (rects, x, z) => rects.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);

// `buildings`: what fills the blocks. `forest`: the blocks are woods with shrubs along every path.
// `sea(x, z)`: cells outside the walkable rectangles for which it is true become water.
export function dungeon(map, { open, water = [], noWall = [], buildings = BUILDINGS, forest = false, sea = null }) {
  const rng = map.rng;
  const kind = (x, z) => (Math.abs(x) > HALF || Math.abs(z) > HALF || inside(water, x, z) || (sea && sea(x, z) && !inside(open, x, z)) ? 'water' : inside(open, x, z) ? 'open' : 'block');
  const at = (i, j) => kind(i - HALF + 0.5, j - HALF + 0.5);

  // 1. collision: the blocked cells, joined into as few rectangles as a simple sweep gives
  const used = new Set();
  const free = (i, j) => i < SIZE && j < SIZE && !used.has(i + j * SIZE) && at(i, j) === 'block';
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      if (!free(i, j)) continue;
      let w = 1, d = 1;
      while (free(i + w, j)) w++;
      while (Array.from({ length: w }, (_, n) => free(i + n, j + d)).every(Boolean)) d++;
      for (let a = 0; a < w; a++) for (let b = 0; b < d; b++) used.add(i + a + (j + b) * SIZE);
      // low: it stops walking, not bullets; buildings inside stop those themselves
      map.box(i - HALF, j - HALF, i + w - HALF, j + d - HALF, 1.4, '#3a3d45', { hidden: true });
    }
  }

  const overlaps = (x0, x1, z0, z1) => map.props.some((p) => p.w < 100 && x0 < p.cx + p.w / 2 && x1 > p.cx - p.w / 2 && z0 < p.cz + p.d / 2 && z1 > p.cz - p.d / 2);
  // places a model by the centre of its footprint
  const put = (name, cx, cz, rot, scale, solid) => {
    const [x0, x1, z0, z1] = PROPS[name].box;
    const a = (rot * Math.PI) / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    const mx = ((x0 + x1) / 2) * scale, mz = ((z0 + z1) / 2) * scale;
    map.prop(name, cx - (mx * c + mz * s), cz - (mz * c - mx * s), { rot, scale, solid });
  };

  if (sea) { // the water cells, merged the same way
    const taken = new Set();
    const wet = (i, j) => i < SIZE && j < SIZE && !taken.has(i + j * SIZE) && at(i, j) === 'water';
    for (let j = 0; j < SIZE; j++) {
      for (let i = 0; i < SIZE; i++) {
        if (!wet(i, j)) continue;
        let w = 1, depth = 1;
        while (wet(i + w, j)) w++;
        while (Array.from({ length: w }, (_, n) => wet(i + n, j + depth)).every(Boolean)) depth++;
        for (let a = 0; a < w; a++) for (let b = 0; b < depth; b++) taken.add(i + a + (j + b) * SIZE);
        map.water(i - HALF, j - HALF, i + w - HALF, j + depth - HALF);
      }
    }
  }

  // 2. edges: brick behind the street (north and west), low hedges and fences on the camera side
  const own = map.props.length; // what the map placed itself
  const taken = (x, z) => map.props.slice(0, own).some((p) => p.w < 100 && Math.max(p.w, p.d) > 2.5 && Math.abs(x - p.cx) < p.w / 2 && Math.abs(z - p.cz) < p.d / 2);
  for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const alongX = dx === 0, behind = dx + dz < 0;
    for (let line = 0; line < SIZE; line++) {
      let start = null;
      for (let t = 0; t <= SIZE; t++) {
        const [i, j] = alongX ? [t, line] : [line, t];
        const x = i - HALF + 0.5, z = j - HALF + 0.5;
        const edge = t < SIZE && at(i, j) === 'open' && kind(x + dx, z + dz) === 'block' && !inside(noWall, x + dx, z + dz);
        if (edge && start === null) start = t;
        if (edge || start === null) continue;
        const length = t - start, from = start - HALF;
        start = null;
        if (length < 2) continue;
        const brick = !forest && behind && length >= 5;
        const step = brick ? 6.2 : forest ? 4.5 : 3;
        const n = Math.max(1, Math.round(length / step));
        for (let k = 0; k < n; k++) {
          const name = forest ? 'dtlBorderHedge' : brick ? `dtlWallAlleyBrick${'ACB'[k % 3]}` : behind || k % 3 ? 'dtlBorderHedge' : 'fence';
          const [px0, px1, pz0, pz1] = PROPS[name].box;
          const scale = Math.min(1.5, length / n / (px1 - px0));
          const depth = (pz1 - pz0) * scale;
          const along = from + (length / n) * (k + 0.5);
          const edgeAt = (alongX ? line - HALF + 0.5 + dz * 0.5 : line - HALF + 0.5 + dx * 0.5) + (dx + dz) * (depth / 2);
          const cx = alongX ? along : edgeAt, cz = alongX ? edgeAt : along;
          if (!taken(cx, cz)) put(name, cx, cz, alongX ? 0 : 90, scale, false);
        }
      }
    }
  }

  if (forest) { // tall trees only where they cannot hide a path (none within 7 m to the north-west)
    for (let z = -HALF + 2; z < HALF - 1; z += 3.5) {
      for (let x = -HALF + 2; x < HALF - 1; x += 3.5) {
        const px = x + (rng() - 0.5) * 2, pz = z + (rng() - 0.5) * 2, roll = rng();
        const clearOf = (m) => { for (let a = px - m; a <= px + 1; a++) for (let b = pz - m; b <= pz + 1; b++) if (kind(a, b) !== 'block') return false; return true; };
        if (!clearOf(1.5) || overlaps(px - 1, px + 1, pz - 1, pz + 1)) continue;
        if (clearOf(7)) put(roll < 0.55 ? 'pine' : roll < 0.8 ? 'broadleaf' : 'cedars', px, pz, 0, 0.9 + rng() * 0.4, false);
        else put(roll < 0.5 ? 'bushSet' : 'dtlTreeParkA', px, pz, 0, 0.7 + rng() * 0.3, false);
      }
    }
    return;
  }

  // 3. buildings, wherever one fits without hiding a street
  const all = (x0, x1, z0, z1, ok) => {
    for (let x = Math.floor(x0) + 0.5; x < x1; x++) for (let z = Math.floor(z0) + 0.5; z < z1; z++) if (!ok(kind(x, z))) return false;
    return true;
  };
  for (let z = -HALF + 3; z < HALF - 2; z += 2) {
    for (let x = -HALF + 3; x < HALF - 2; x += 2) {
      const first = Math.floor(rng() * buildings.length); // which one is tried first
      for (let n = 0; n < buildings.length; n++) {
        const { name, scale, clear } = buildings[(first + n) % buildings.length];
        const [bx0, bx1, bz0, bz1] = PROPS[name].box;
        const w = (bx1 - bx0) * scale, d = (bz1 - bz0) * scale;
        const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
        if (!all(x0 - 1, x1 + 1, z0 - 1, z1 + 1, (k) => k === 'block') || !all(x0 - clear, x1, z0 - clear, z1, (k) => k !== 'open') || overlaps(x0 - 1, x1 + 1, z0 - 1, z1 + 1)) continue;
        put(name, x, z, 0, scale, true);
        break;
      }
    }
  }

  // 4. trees and shrubs in the yards that are left
  for (let z = -HALF + 3; z < HALF - 2; z += 5) {
    for (let x = -HALF + 3; x < HALF - 2; x += 5) {
      const px = x + (rng() - 0.5) * 2, pz = z + (rng() - 0.5) * 2;
      if (!all(px - 2, px + 2, pz - 2, pz + 2, (k) => k === 'block') || overlaps(px - 1.5, px + 1.5, pz - 1.5, pz + 1.5)) continue;
      const name = ['dtlTreeParkA', 'bushSet', 'dtlTreeParkB', 'bushSet'][Math.floor(rng() * 4)];
      put(name, px, pz, 0, 0.8 + rng() * 0.3, false);
    }
  }
}
