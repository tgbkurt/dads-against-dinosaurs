// Procedural geometry for the diorama. Everything static is merged into as few
// vertex-coloured, flat-shaded meshes as possible. Input points are [x, z] metres.
import * as THREE from 'three';

export const hash = (n) => {
  let h = Math.imul((n | 0) ^ 0x5bd1e995, 0x27d4eb2d);
  h ^= h >>> 15;
  return (Math.imul(h, 0x2545f491) >>> 0) / 4294967296;
};
const pick = (list, seed) => list[Math.floor(hash(seed) * list.length)];

const colours = new Map();
const rgb = (hex) => {
  if (!colours.has(hex)) colours.set(hex, new THREE.Color(hex));
  return colours.get(hex);
};

export class Mesher {
  pos = [];
  col = [];

  tri(a, b, c, hex) {
    const k = rgb(hex);
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.col.push(k.r, k.g, k.b);
  }

  // Triangle that must face up, whatever order the corners arrive in.
  up(a, b, c, hex) {
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (ny >= 0) this.tri(a, b, c, hex);
    else this.tri(a, c, b, hex);
  }

  polygon(ring, y, hex) {
    const faces = THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
    for (const [i, j, k] of faces) this.up([ring[i][0], y, ring[i][1]], [ring[j][0], y, ring[j][1]], [ring[k][0], y, ring[k][1]], hex);
  }

  // Vertical faces from y0 to y1, facing out of the ring.
  walls(ring, y0, y1, hex) {
    const r = shoelace(ring) > 0 ? [...ring].reverse() : ring;
    for (let i = 0; i < r.length; i++) {
      const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length];
      this.tri([ax, y0, az], [bx, y0, bz], [bx, y1, bz], hex);
      this.tri([ax, y0, az], [bx, y1, bz], [ax, y1, az], hex);
    }
  }

  // Box standing on y0, rotated by `angle` in the xz plane.
  box(cx, y0, cz, sx, sy, sz, hex, angle = 0) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [cx + (c * u * sx - s * v * sz) / 2, cz + (s * u * sx + c * v * sz) / 2]);
    this.walls(ring, y0, y0 + sy, hex);
    this.polygon(ring, y0 + sy, hex);
  }

  // Flat ribbon of width w along a polyline, with round-ish joints.
  ribbon(line, w, y, hex) {
    const half = w / 2;
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], [bx, bz] = line[i];
      const l = Math.hypot(bx - ax, bz - az);
      if (l < 0.01) continue;
      const nx = (-(bz - az) / l) * half, nz = ((bx - ax) / l) * half;
      this.up([ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], hex);
      this.up([ax + nx, y, az + nz], [bx - nx, y, bz - nz], [ax - nx, y, az - nz], hex);
    }
    for (const [x, z] of line.slice(1, -1)) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, b = ((k + 1) / 8) * Math.PI * 2;
        this.up([x, y - 0.005, z], [x + Math.cos(a) * half, y - 0.005, z + Math.sin(a) * half], [x + Math.cos(b) * half, y - 0.005, z + Math.sin(b) * half], hex);
      }
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

export const shoelace = (ring) => ring.reduce((a, [x, z], i) => {
  const [x2, z2] = ring[(i + 1) % ring.length];
  return a + x * z2 - x2 * z;
}, 0) / 2;

export const PALETTES = {
  house: ['#f6e3c5', '#cfe4da', '#f4cfc4', '#d9e3f0', '#f7edb8', '#e5d6ea', '#fbf6ee', '#c9dcea'],
  houseRoof: ['#c97b63', '#8c9bab', '#9dae8f', '#a9746e', '#77808c', '#d09a6a'],
  block: ['#ead9c6', '#d8dfe6', '#f0d2b6', '#cfdccb', '#efe6d2'],
  blockRoof: ['#bdb5a8', '#aeb6bd', '#c7bfb4'],
  brick: ['#e58f74', '#d97c66', '#efad82', '#f4cd9b', '#dd9d9f', '#c98474', '#ecd9b9', '#d5998a'],
  brickRoof: ['#d3c8bb', '#e0d3c0', '#c3c8ca', '#d9bfae'],
};

// Gable roof over the footprint's oriented bounding box (longest edge sets the axis).
function gable(m, ring, wall, roofHex, wallHex) {
  let best = 0, ux = 1, uz = 0;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const l = Math.hypot(bx - ax, bz - az);
    if (l > best) { best = l; ux = (bx - ax) / l; uz = (bz - az) / l; }
  });
  const us = ring.map(([x, z]) => x * ux + z * uz), vs = ring.map(([x, z]) => z * ux - x * uz);
  let u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  if (Math.abs(shoelace(ring)) < 0.68 * (u1 - u0) * (v1 - v0)) return false;
  if (v1 - v0 > u1 - u0) { // ridge along the longer side
    [ux, uz] = [-uz, ux];
    [u0, u1, v0, v1] = [v0, v1, -u1, -u0];
  }
  const pt = (u, v, y) => [u * ux - v * uz, y, u * uz + v * ux];
  const rise = Math.min(3, (v1 - v0) * 0.33), mid = (v0 + v1) / 2, o = 0.35;
  const r0 = pt(u0 - o, mid, wall + rise), r1 = pt(u1 + o, mid, wall + rise);
  for (const v of [v0 - o, v1 + o]) {
    const a = pt(u0 - o, v, wall), b = pt(u1 + o, v, wall);
    m.up(a, b, r1, roofHex);
    m.up(a, r1, r0, roofHex);
  }
  for (const [u, dir] of [[u0, -1], [u1, 1]]) {
    const a = pt(u, v0, wall), b = pt(u, v1, wall), c = pt(u, mid, wall + rise);
    const nx = (b[2] - a[2]) * -(c[1] - a[1]); // x of (b-a) x (c-a)
    const nz = (b[0] - a[0]) * (c[1] - a[1]);
    if ((nx * ux + nz * uz) * dir > 0) m.tri(a, b, c, wallHex);
    else m.tri(a, c, b, wallHex);
  }
  return true;
}

export function buildingsGeometry(buildings) {
  const m = new Mesher();
  for (const b of buildings) {
    const ring = b.p;
    if (b.k === 'brick') {
      const wall = pick(PALETTES.brick, b.s);
      const base = Math.min(3.8, b.h * 0.4);
      m.walls(ring, 0, base, hash(b.s + 3) < 0.5 ? '#7f9a9e' : '#a98478');
      m.walls(ring, base, base + 0.6, '#f3e7d3');
      m.walls(ring, base + 0.6, b.h - 1.3, wall);
      m.walls(ring, b.h - 1.3, b.h, '#f0dfc6');
      m.polygon(ring, b.h, pick(PALETTES.brickRoof, b.s + 1));
      if (Math.abs(shoelace(ring)) > 220 && hash(b.s + 5) < 0.6) {
        const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
        m.box(cx, b.h, cz, 4 + hash(b.s + 6) * 3, 2.2, 3.5, '#c2b8ab', hash(b.s + 7));
      }
    } else if (b.k === 'house') {
      const wall = pick(PALETTES.house, b.s);
      const eaves = Math.max(3, b.h - 2);
      m.walls(ring, 0, eaves, wall);
      if (!gable(m, ring, eaves, pick(PALETTES.houseRoof, b.s + 1), wall)) m.polygon(ring, eaves, pick(PALETTES.houseRoof, b.s + 1));
    } else if (b.k === 'shed') {
      m.walls(ring, 0, b.h, '#ddd5c8');
      m.polygon(ring, b.h, '#a6a29c');
    } else {
      const wall = pick(PALETTES.block, b.s);
      m.walls(ring, 0, b.h - 0.8, wall);
      m.walls(ring, b.h - 0.8, b.h, '#f7f1e6');
      m.polygon(ring, b.h, pick(PALETTES.blockRoof, b.s + 1));
    }
  }
  return m.geometry();
}

const AREA = {
  railyard: ['#c9c2b6', 0.04], park: ['#b7d79a', 0.08], parking: ['#cfcdc6', 0.12], wood: ['#9cc284', 0.16],
  playground: ['#e9c59a', 0.2], pitch: ['#8fcb80', 0.24], diamond: ['#dcb98c', 0.26], court: ['#8db7c4', 0.28], beach: ['#f4dfae', 0.3],
};

export function groundGeometry(data) {
  const m = new Mesher();
  const gastown = data.id === 'gastown';
  const { minX, maxX, minZ, maxZ } = data.bounds;
  const board = [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
  m.polygon(board, 0, gastown ? '#e4ddd0' : '#d5dfbd');
  m.walls(board, -5, 0, '#c4a98a');
  m.walls(board, -14, -5, '#9d8169');
  for (const a of data.areas) {
    if (a.kind === 'water') continue;
    const [hex, y] = AREA[a.kind];
    m.polygon(a.p, y, hex);
    if (a.kind === 'pitch') m.ribbon([...a.p, a.p[0]], 0.9, y + 0.02, '#eef6e6');
  }
  // sand and stone rim around open water
  for (const a of data.areas) if (a.kind === 'water') m.ribbon([...a.p, a.p[0]].filter(([x, z]) => x > minX + 1 && x < maxX - 1 && z > minZ + 1), gastown ? 3 : 5, 0.34, gastown ? '#b4ab9d' : '#dccf9f');

  if (gastown) for (const r of data.roads) if (r.kind === 'cobble') m.ribbon(r.p, r.w + 8, 0.36, '#dcae93');
  for (const r of data.roads) {
    if (r.kind === 'path') m.ribbon(r.p, r.w * (gastown ? 0.8 : 1), 0.38, gastown ? '#d2c9ba' : '#f3e9cf');
    else if (r.kind === 'lane') m.ribbon(r.p, r.w, 0.42, '#bab7b3');
  }
  for (const r of data.roads) if (r.kind === 'road') m.ribbon(r.p, r.w, 0.48, '#a7a9b1');
  for (const r of data.roads) if (r.kind === 'cobble') m.ribbon(r.p, r.w, 0.52, '#8f7f78');
  for (const r of data.rails) if (r.kind === 'rail') {
    m.ribbon(r.p, 4, 0.5, '#cbc1b1');
    for (const side of [-0.75, 0.75]) m.ribbon(offsetLine(r.p, side), 0.3, 0.56, '#978e86');
  }
  return m.geometry();
}

export function offsetLine(line, d) {
  return line.map(([x, z], i) => {
    const [ax, az] = line[Math.max(0, i - 1)], [bx, bz] = line[Math.min(line.length - 1, i + 1)];
    const l = Math.hypot(bx - ax, bz - az) || 1;
    return [x - ((bz - az) / l) * d, z + ((bx - ax) / l) * d];
  });
}

export function guidewayGeometry(rails, bounds) {
  const m = new Mesher();
  for (const r of rails) {
    if (r.kind !== 'skytrain') continue;
    m.ribbon(r.p, 4.4, GUIDEWAY_Y, '#eceae4');
    for (const side of [-2.2, 2.2]) {
      const edge = offsetLine(r.p, side);
      for (let i = 1; i < edge.length; i++) {
        const [ax, az] = edge[i - 1], [bx, bz] = edge[i];
        m.box((ax + bx) / 2, GUIDEWAY_Y - 1.3, (az + bz) / 2, Math.hypot(bx - ax, bz - az), 1.9, 0.5, '#d3cfc6', Math.atan2(bz - az, bx - ax));
      }
    }
    for (const side of [-0.8, 0.8]) m.ribbon(offsetLine(r.p, side), 0.3, GUIDEWAY_Y + 0.06, '#7d7a76');
    let gone = 15;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i];
      const l = Math.hypot(bx - ax, bz - az);
      gone += l;
      if (gone < 32 || bx < bounds.minX + 3 || bx > bounds.maxX - 3) continue;
      gone = 0;
      const angle = Math.atan2(bz - az, bx - ax);
      m.box(bx, 0, bz, 1.8, GUIDEWAY_Y - 1.6, 1.8, '#c3beb4', angle);
      m.box(bx, GUIDEWAY_Y - 1.7, bz, 2, 1.2, 4.6, '#c3beb4', angle);
    }
  }
  return m.geometry();
}
export const GUIDEWAY_Y = 10;

// Water Street cobbles: one small stone per instance, laid in courses across the road.
export function cobbles(roads) {
  const out = [];
  const tones = ['#b59a8c', '#a98f83', '#c3ab9a', '#9d8880', '#bf9b86', '#ab9e97'];
  let n = 0;
  for (const r of roads) {
    if (r.kind !== 'cobble') continue;
    for (let i = 1; i < r.p.length; i++) {
      const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i];
      const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
      for (let s = 0.8, row = 0; s < l; s += 1.7, row++) {
        for (let v = -r.w / 2 + 1.1 + (row % 2) * 0.8; v < r.w / 2 - 0.6; v += 1.7) {
          out.push({ x: ax + ux * s - uz * v, z: az + uz * s + ux * v, angle: Math.atan2(uz, ux), colour: tones[Math.floor(hash(n++) * tones.length)] });
        }
      }
    }
  }
  return out;
}

// Low-poly North Shore ridge behind the board. `scale` follows the board width.
export function mountainGeometry(bounds) {
  const m = new Mesher();
  const width = bounds.maxX - bounds.minX;
  const scale = width / 900;
  const layer = (zFront, depth, peak, low, high, seed) => {
    const nx = 26, nz = 4;
    const x0 = bounds.minX, span = width;
    const grid = [];
    for (let j = 0; j <= nz; j++) {
      const row = [];
      for (let i = 0; i <= nx; i++) {
        const t = j / nz;
        const k = seed + j * 101 + i;
        const ridge = 0.45 + 0.55 * Math.abs(Math.sin(i * 0.53 + seed) * Math.cos(i * 0.21 + seed * 2));
        const edge = Math.min(1, Math.min(i, nx - i) / 4);
        const y = j === 0 || j === nz ? 0 : peak * scale * ridge * edge * (1 - Math.abs(t - 0.6) * 1.4) * (0.75 + hash(k) * 0.5);
        row.push([x0 + (i / nx) * span + (hash(k + 7) - 0.5) * (span / nx) * 0.7, y - 14, zFront - t * depth * scale]);
      }
      grid.push(row);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i];
      for (const t of [[a, b, c], [a, c, d]]) {
        const top = Math.max(...t.map((p) => p[1]));
        m.up(...t, top > peak * scale * 0.66 ? '#f4f7fb' : top > peak * scale * 0.34 ? high : low);
      }
    }
  };
  const far = bounds.minZ - 520 * scale;
  m.polygon([[bounds.minX, far], [bounds.maxX, far], [bounds.maxX, bounds.minZ - 14], [bounds.minX, bounds.minZ - 14]], -14, '#bcd5cf');
  layer(bounds.minZ - 80 * scale, 190, 105, '#9dbfae', '#92b3b6', 3);
  layer(bounds.minZ - 250 * scale, 230, 165, '#b3cbd6', '#abc0da', 11);
  return m.geometry();
}
