// Turns the cached raw data (data/cache/) into the compact scene files the app loads
// (public/data/<hood>.json) plus the landmark footprints for the Blender scripts.
// Deterministic: the same cache always gives the same output.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOODS, projector } from '../../src/vancouver/hoods.js';
import { centroid, area, clipPolygon, clipLine, densify, distToLine, inside, resample, simplify } from './geom.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cache = (f) => JSON.parse(readFileSync(join(root, 'data', 'cache', f), 'utf8'));
mkdirSync(join(root, 'public', 'data'), { recursive: true });
mkdirSync(join(root, 'assets', 'blender'), { recursive: true });

const hash = (n) => { let h = Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d); h ^= h >>> 15; return (Math.imul(h, 0x2545f491) >>> 0) / 4294967296; };
const r1 = (v) => Math.round(v * 10) / 10;
const round = (pts) => pts.map(([x, z]) => [r1(x), r1(z)]);

// Per-neighbourhood rules. `squeeze` compresses everything farther than `core` metres
// from the centre along each axis, so distant streets fit on the board.
const RULES = {
  'trout-lake': {
    squeeze: { core: 330, k: 0.45 },
    bounds: { minX: -470, maxX: 470, minZ: -520, maxZ: 505 },
    landmarks: [{ id: 'trout-lake-cc', name: 'Trout Lake Community Centre + ice rink', way: 284770878, file: 'trout-lake-community-centre.glb', labelY: 30, span: 190 }],
  },
  gastown: {
    squeeze: null,
    bounds: { minX: -300, maxX: 300, minZ: -300, maxZ: 300 },
    landmarks: [
      { id: 'steam-clock', name: 'Gastown Steam Clock', node: 703754423, file: 'gastown-steam-clock.glb', labelY: 17, scale: 2.3, span: 75 },
      { id: 'hotel-europe', name: 'Hotel Europe', way: 363651940, file: 'hotel-europe.glb', labelY: 34, span: 110 },
    ],
  },
};

const ROAD_WIDTH = { primary: 14, secondary: 12, tertiary: 10, residential: 8, unclassified: 8, pedestrian: 5, service: 3.6, footway: 2.2, path: 2.6, cycleway: 2.6, steps: 2, primary_link: 8, secondary_link: 7 };
const PATHS = new Set(['footway', 'path', 'cycleway', 'steps', 'pedestrian']);

for (const [id, hood] of Object.entries(HOODS)) {
  const rules = RULES[id];
  const B = rules.bounds;
  const project = projector(hood.center);
  const squeeze = (v) => {
    const s = rules.squeeze;
    if (!s || Math.abs(v) <= s.core) return v;
    return Math.sign(v) * (s.core + (Math.abs(v) - s.core) * s.k);
  };
  const map = ([x, z]) => [squeeze(x), squeeze(z)];
  const toLocal = (lon, lat) => project(lon, lat);
  const geo = (g) => g.map((q) => toLocal(q.lon, q.lat));
  const inB = ([x, z], pad = 0) => x > B.minX + pad && x < B.maxX - pad && z > B.minZ + pad && z < B.maxZ - pad;

  const osm = cache(`${id}.osm.json`).elements;
  const out = { id, name: hood.name, bounds: B, buildings: [], areas: [], roads: [], rails: [], trees: [], lamps: [], landmarks: [], labels: [] };

  // ---------- landmarks ----------
  const landmarkRings = [];
  for (const l of rules.landmarks) {
    const e = osm.find((o) => o.id === (l.way ?? l.node));
    const ring = l.way ? geo(e.geometry).slice(0, -1).map(map) : null;
    const [x, z] = ring ? centroid(ring) : map(toLocal(e.lon, e.lat));
    if (ring) landmarkRings.push(ring);
    out.landmarks.push({ id: l.id, name: l.name, file: l.file, x: r1(x), z: r1(z), labelY: l.labelY, span: l.span, scale: l.scale ?? 1, footprint: ring ? round(ring.map(([a, b]) => [a - x, b - z])) : null });
  }

  // ---------- buildings ----------
  const footprints = [];
  cache(`${id}.buildings.geojson`).features.forEach((f, i) => {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) {
      let ring = poly[0].slice(0, -1).map(([lon, lat]) => map(toLocal(lon, lat)));
      const c = centroid(ring);
      if (!inB(c)) continue;
      if (landmarkRings.some((lr) => inside(c, lr) || inside(centroid(lr), ring))) continue;
      ring = simplify(clipPolygon(ring, B), 0.4, true);
      if (ring.length < 3 || area(ring) < 14) continue;
      const a = area(ring);
      const rnd = hash(i);
      const p = f.properties;
      let h = p.height ?? (p.num_floors ? p.num_floors * 3.3 : null);
      let kind;
      if (id === 'gastown') {
        kind = 'brick';
        if (h == null) h = a < 60 ? 5 : (4 + Math.floor(rnd * 3)) * 3.5;
        else if (h < 11 && a > 250) h = 14 + rnd * 4;
      } else {
        kind = a < 260 && (h ?? 0) < 12 ? 'house' : 'block';
        if (h == null) h = a < 60 ? 3.2 : kind === 'house' ? 5.6 + rnd * 2.2 : 7 + rnd * 4;
        if (a < 60) kind = 'shed';
      }
      footprints.push(ring);
      out.buildings.push({ p: round(ring), h: r1(h), k: kind, s: Math.round(rnd * 997) });
    }
  });

  // ---------- areas ----------
  const addArea = (kind, ring) => {
    const clipped = clipPolygon(ring.map(map), B);
    if (clipped.length >= 3) out.areas.push({ kind, p: round(clipped) });
    return clipped;
  };
  const lakes = [], parks = [], pitches = [], woods = [], clear = [];
  for (const e of osm) {
    const t = e.tags || {};
    if (e.type !== 'way' || !e.geometry || e.geometry.length < 4) continue;
    const g = geo(e.geometry);
    const closed = Math.hypot(g[0][0] - g.at(-1)[0], g[0][1] - g.at(-1)[1]) < 0.5;
    if (t.natural === 'coastline') continue;
    if (!closed) continue;
    const ring = densify(g, 15).slice(0, -1);
    if (t.natural === 'water') { const c = addArea('water', ring); if (c.length) lakes.push(c); }
    else if (t.natural === 'beach' || t.natural === 'sand') { const c = addArea('beach', ring); if (c.length) clear.push(c); }
    else if (t.leisure === 'pitch' || t.leisure === 'track') { const c = addArea(/baseball|softball/.test(t.sport || '') ? 'diamond' : /tennis|basketball/.test(t.sport || '') ? 'court' : 'pitch', ring); if (c.length) pitches.push(c); }
    else if (t.leisure === 'playground') { const c = addArea('playground', ring); if (c.length) clear.push(c); }
    else if (t.leisure === 'park' || t.leisure === 'dog_park' || t.leisure === 'garden') { const c = addArea('park', ring); if (c.length) parks.push({ ring: c, name: t.name }); }
    else if (t.natural === 'wood' || t.natural === 'scrub') { const c = addArea('wood', ring); if (c.length) woods.push(c); }
    else if (t.landuse === 'grass' || t.landuse === 'recreation_ground') addArea('park', ring);
    else if (t.amenity === 'parking' && !t.building) addArea('parking', ring);
    else if (t.landuse === 'railway') addArea('railyard', ring);
  }
  const coast = osm.filter((e) => e.tags?.natural === 'coastline').map((e) => geo(e.geometry));
  for (const line of coast) {
    const pts = line[0][0] < line.at(-1)[0] ? line : [...line].reverse();
    const sea = clipPolygon([...pts.map(map), [pts.at(-1)[0], -3000], [pts[0][0], -3000]], B);
    if (sea.length >= 3) { out.areas.push({ kind: 'water', p: round(sea) }); lakes.push(sea); }
  }

  // ---------- roads and rail ----------
  const roadLines = [];
  for (const e of osm) {
    const t = e.tags || {};
    if (!e.geometry || (t.tunnel && t.tunnel !== 'no') || t.area === 'yes') continue;
    if (t.highway && ROAD_WIDTH[t.highway]) {
      if (t.footway === 'sidewalk' || t.footway === 'crossing' || t.footway === 'traffic_island' || t.indoor === 'yes') continue;
      if (t.service === 'parking_aisle') continue;
      const kind = id === 'gastown' && t.name === 'Water Street' && !PATHS.has(t.highway) ? 'cobble' : PATHS.has(t.highway) ? 'path' : t.highway === 'service' ? 'lane' : 'road';
      for (const part of clipLine(densify(geo(e.geometry), 12).map(map), B)) {
        const line = simplify(part, 0.3, false);
        const w = kind === 'cobble' ? 13 : ROAD_WIDTH[t.highway];
        out.roads.push({ kind, w, p: round(line) });
        roadLines.push({ line, w });
      }
    } else if (t.railway === 'subway' || t.railway === 'rail' || t.railway === 'light_rail') {
      const elevated = t.railway === 'subway' && (t.bridge && t.bridge !== 'no' || Number(t.layer) > 0);
      for (const part of clipLine(densify(geo(e.geometry), 12).map(map), B)) {
        out.rails.push({ kind: elevated ? 'skytrain' : 'rail', p: round(simplify(part, 0.3, false)) });
        roadLines.push({ line: part, w: elevated ? 9 : 4 });
      }
    }
  }

  // ---------- trees ----------
  const taken = new Map();
  const cell = (x, z) => `${Math.floor(x / 5)},${Math.floor(z / 5)}`;
  const nearTree = (x, z, d) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++)
      for (const [a, b] of taken.get(cell(x + i * 5, z + j * 5)) ?? []) if (Math.hypot(a - x, b - z) < d) return true;
    return false;
  };
  const blocked = (pt, pad) =>
    !inB(pt, 2) || footprints.some((f) => inside(pt, f)) || landmarkRings.some((f) => inside(pt, f) || distToLine(pt, [...f, f[0]]) < 4) ||
    lakes.some((f) => inside(pt, f)) || pitches.some((f) => inside(pt, f)) || clear.some((f) => inside(pt, f)) ||
    roadLines.some((r) => distToLine(pt, r.line) < r.w / 2 + pad);
  let treeSeed = 1;
  const addTree = (pt, size, pad = 0.6, spacing = 3.2) => {
    if (nearTree(pt[0], pt[1], spacing) || blocked(pt, pad)) return;
    const k = cell(...pt);
    if (!taken.has(k)) taken.set(k, []);
    taken.get(k).push(pt);
    const s = hash(treeSeed++);
    out.trees.push([r1(pt[0]), r1(pt[1]), r1(size * (0.85 + s * 0.3)), Math.floor(hash(treeSeed++) * 1000)]);
  };
  for (const e of osm) {
    if (e.tags?.natural === 'tree') addTree(map(toLocal(e.lon, e.lat)), 7, 0, 2.5);
    else if (e.tags?.natural === 'tree_row') for (const p of resample(geo(e.geometry).map(map), 8)) addTree(p, 7, 0);
  }
  for (const f of cache(`${id}.cov-trees.geojson`).features) {
    if (!f.geometry) continue;
    const range = Number(f.properties.height_range_id ?? 2);
    addTree(map(toLocal(...f.geometry.coordinates)), 4.5 + Math.min(range, 6) * 1.1, 0, 4.5);
  }
  const scatter = (ring, step, keep, size) => {
    const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += step)
      for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
        const k = Math.round(x * 31 + z * 977);
        const pt = [x + (hash(k) - 0.5) * step, z + (hash(k + 1) - 0.5) * step];
        if (inside(pt, ring) && hash(k + 2) < keep(pt)) addTree(pt, size, 1.5);
      }
  };
  for (const w of woods) scatter(w, 6.5, () => 0.9, 9);
  if (id === 'trout-lake') {
    const lake = lakes.reduce((a, b) => (area(a) > area(b) ? a : b));
    const lakeLine = [...lake, lake[0]];
    for (const park of parks.filter((p) => p.name === 'John Hendry Park'))
      scatter(park.ring, 7, (pt) => {
        const shore = distToLine(pt, lakeLine), edge = distToLine(pt, [...park.ring, park.ring[0]]);
        return shore < 4 ? 0 : shore < 30 ? 0.75 : edge < 22 ? 0.7 : 0.14;
      }, 9);
  }

  // ---------- lamps ----------
  for (const e of osm) if (e.tags?.highway === 'street_lamp') { const p = map(toLocal(e.lon, e.lat)); if (inB(p, 2)) out.lamps.push(round([p])[0]); }
  if (id === 'gastown') {
    for (const r of out.roads.filter((r) => r.kind === 'cobble')) {
      const pts = resample(r.p, 3);
      for (let i = 2; i < pts.length - 1; i += 7) {
        const dx = pts[i + 1][0] - pts[i - 1][0], dz = pts[i + 1][1] - pts[i - 1][1], l = Math.hypot(dx, dz) || 1;
        for (const side of [-1, 1]) {
          const p = [pts[i][0] - (dz / l) * side * 7.4, pts[i][1] + (dx / l) * side * 7.4];
          if (inB(p, 2) && !footprints.some((f) => inside(p, f)) && !out.lamps.some(([a, b]) => Math.hypot(a - p[0], b - p[1]) < 9)) out.lamps.push(round([p])[0]);
        }
      }
    }
  }

  // ---------- place labels ----------
  const at = (lat, lon) => { const [x, z] = map(toLocal(lon, lat)); return { x: r1(x), z: r1(z) }; };
  out.labels = id === 'trout-lake'
    ? [
        { name: 'Trout Lake', ...at(49.25586, -123.06231), y: 8, main: true },
        { name: 'Beach', ...at(49.25385, -123.06215), y: 6 },
        { name: 'Commercial Drive', ...at(49.2585, -123.0696), y: 16 },
        { name: 'East Broadway', ...at(49.2622, -123.0610), y: 16 },
        { name: 'Nanaimo Street', ...at(49.2545, -123.0561), y: 12 },
        { name: 'SkyTrain', ...at(49.25175, -123.0652), y: 20 },
      ]
    : [
        { name: 'Water Street', ...at(49.28405, -123.10700), y: 24, main: true },
        { name: 'Burrard Inlet', ...at(49.28650, -123.10560), y: 6 },
      ];

  writeFileSync(join(root, 'public', 'data', `${id}.json`), JSON.stringify(out));
  writeFileSync(join(root, 'assets', 'blender', `footprints-${id}.json`), JSON.stringify(out.landmarks, null, 1));
  console.log(`${id}: ${out.buildings.length} buildings, ${out.trees.length} trees, ${out.lamps.length} lamps, ${out.roads.length} roads, ${out.rails.filter((r) => r.kind === 'skytrain').length} guideway parts, ${out.areas.length} areas`);
}
