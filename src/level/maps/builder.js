// Shared builder of the rescue maps. Each map is one data object; visuals,
// colliders, flag zones and the map screen all come from it.
// Units are metres. -Z is north (upper right on screen), -X is west (upper left).
import { seeded } from '../random.js';
import { PROPS } from './props.js';

// Most maps are 140 m square. A map listed here is bigger: half its width in metres.
const BIG = { 'trout-lake-big': 105 };
// The size of the map being played, for the game and the screens. map.half is each map's own.
export const HALF = BIG[new URLSearchParams(globalThis.window?.location?.search ?? '').get('map')] ?? 70;

const LAMP_SCALE = { lampPark: 1.35, lampDragon: 1, lampGastown: 1.15, lampStreet: 1, lampBroken: 1 };

export function createMap({ id, name, spawn, ground, seed }) {
  const rng = seeded(seed);
  const map = {
    id, name, spawn, ground, rng, half: BIG[id] ?? 70,
    flats: [], waters: [], boxes: [], trees: [], lamps: [], zones: [], landmarks: [], shapes: [], passages: [], paths: [], gangs: [], raids: [], props: [],
    colliders: [{ x: 0, y: -0.5, z: 0, hx: 140, hy: 0.5, hz: 140 }],
  };
  const solid = (x, z, hx, hy, hz, y = hy) => map.colliders.push({ x, y, z, hx, hy, hz });

  // Flat ground piece (road, plaza, sand). Later ones are drawn on top.
  map.flat = (x0, z0, x1, z1, color) => map.flats.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, color });
  map.disc = (x, z, rx, rz, color) => map.flats.push({ x, z, rx, rz, color });

  map.water = (x0, z0, x1, z1) => {
    map.waters.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 });
    solid((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, 0.45, (z1 - z0) / 2);
  };
  map.lake = (x, z, rx, rz) => {
    map.waters.push({ x, z, rx, rz });
    for (let s = -rz; s < rz; s += 2.5) { // the ellipse is closed with thin strips
      const half = rx * Math.sqrt(Math.max(0, 1 - ((s + 1.25) / rz) ** 2));
      if (half > 0.5) solid(x, z + s + 1.25, half, 0.45, 1.25);
    }
  };

  // Building or wall, a box for now. `ghost` is visible without a collider (like an overpass).
  map.box = (x0, z0, x1, z1, h, color, { y = 0, ghost = false, hidden = false } = {}) => {
    // `hidden`: a model stands here; the box keeps its collider and its place on the map screen but sits below the ground
    const b = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h: hidden ? -0.05 : h, y, color };
    map.boxes.push(b);
    if (!ghost) solid(b.x, b.z, b.w / 2, h / 2, b.d / 2, y + h / 2);
  };
  // Cylinder, cone, dome: rough silhouettes of landmarks.
  map.shape = (type, x, z, args, color, { y = 0, solidRadius = 0 } = {}) => {
    map.shapes.push({ type, x, y, z, args, color });
    if (solidRadius) map.colliders.push({ x, y: 2, z, hy: 2, r: solidRadius });
  };

  // Ready-made model. `rot` in degrees (multiples of 90); `solid: false` can be walked through.
  map.prop = (name, x, z, { rot = 0, scale = 1, solid: blocks = true, y = 0, radius = 0, height = 3 } = {}) => {
    const [x0, x1, z0, z1] = PROPS[name].box;
    const a = (rot * Math.PI) / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    const at = (px, pz) => [x + (px * c + pz * s) * scale, z + (pz * c - px * s) * scale];
    const [ax, az] = at(x0, z0), [bx, bz] = at(x1, z1);
    const p = { name, x, y, z, rot: a, scale, blocks, cx: (ax + bx) / 2, cz: (az + bz) / 2, w: Math.abs(bx - ax), d: Math.abs(bz - az) };
    map.props.push(p);
    if (radius) { p.r = radius; map.colliders.push({ x, y: 2, z, hy: 2, r: radius }); } // round structure
    else if (blocks) solid(p.cx, p.cz, p.w / 2, height / 2, p.d / 2); // low ones do not block shots
  };

  map.treeModels = null; // name of a model that draws all of this map's trees
  map.tree = (x, z, size = 1) => {
    map.trees.push({ x, z, size, hue: rng() });
    map.colliders.push({ x, y: 1.5, z, hy: 1.5, r: 0.28 * size });
  };
  map.lampModel = 'lampPark';
  map.lamp = (x, z, model) => {
    map.lamps.push({ x, z, model });
    map.colliders.push({ x, y: 2, z, hy: 2, r: 0.18 });
  };

  // Rescue zone: stand inside to raise the flag. `final` unlocks after the others.
  map.zone = (zoneId, label, x, z, r, kind, note, final = false) => map.zones.push({ id: zoneId, name: label, x, z, r, kind, note, final });
  map.landmark = (label, x, z, y) => map.landmarks.push({ name: label, x, z, y });
  // Narrow passage marker (hatched red on the map screen).
  map.narrow = (x0, z0, x1, z1) => map.passages.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 });

  // Route between the flags, the gangs waiting on it and the directions waves come from.
  // The combat code spawns dinosaurs at these points.
  map.route = (points, width = 3.5, color = '#cdbb95') => map.paths.push({ points, width, color });
  map.gang = (x, z) => map.gangs.push({ x, z });
  map.raid = (x, z, dx, dz) => map.raids.push({ x, z, dx, dz });

  // A hedge or fence that steers the player: straight along X or Z, stops walking but not bullets.
  // map.walls is also what the minimap draws on top of the painted maps.
  map.walls = [];
  map.fenceLine = (x0, z0, x1, z1, model = 'dtlBorderHedge') => {
    const alongX = z0 === z1, from = alongX ? x0 : z0, length = (alongX ? x1 : z1) - from;
    const wall = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: alongX ? length : 1, d: alongX ? 1 : length };
    map.walls.push(wall);
    map.box(wall.x - wall.w / 2, wall.z - wall.d / 2, wall.x + wall.w / 2, wall.z + wall.d / 2, 1.4, '#2f4a33', { hidden: true });
    const [px0, px1, pz0, pz1] = PROPS[model].box;
    const n = Math.max(1, Math.round(length / 3)), scale = length / n / (px1 - px0);
    const mx = ((px0 + px1) / 2) * scale, mz = ((pz0 + pz1) / 2) * scale;
    for (let i = 0; i < n; i++) {
      const t = from + (length / n) * (i + 0.5);
      const cx = alongX ? t : x0, cz = alongX ? z0 : t; // where the middle of the piece goes
      map.prop(model, cx - (alongX ? mx : mz), cz - (alongX ? mz : -mx), { rot: alongX ? 0 : 90, scale, solid: false });
    }
  };

  // A barricade across a street that can open. The footprint is what blocks while it is closed.
  // `opens`: the flag that opens it (it stays open). `group`: of the gates in one group only one is closed in a
  // run, the others start open. `slide`: how the models move when it opens, in metres [x, z].
  // The models are not in map.props: whoever opens the gate draws them.
  map.gates = [];
  map.gate = (gateId, x0, z0, x1, z1, { opens = null, group = null, slide = [0, 0], models = [] } = {}) =>
    map.gates.push({ id: gateId, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, opens, group, slide, models });
  // A gate drawn as a row of barricades from one end of a gap to the other (along X or along Z).
  map.barrier = (gateId, x0, z0, x1, z1, options) => {
    const alongX = z0 === z1, length = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(length / 3));
    const models = Array.from({ length: n }, (_, i) => ({
      name: 'dtlBorderBarricade', rot: alongX ? 0 : 90, scale: length / n / 3,
      x: alongX ? x0 + (length * (i + 0.5)) / n : x0, z: alongX ? z0 : z0 + (length * (i + 0.5)) / n,
    }));
    map.gate(gateId, alongX ? x0 : x0 - 0.75, alongX ? z0 - 0.75 : z0, alongX ? x1 : x1 + 0.75, alongX ? z1 + 0.75 : z1, { ...options, models });
  };
  // Something worth a detour, at the end of a dead end. `gang` is the index of the gang that guards it.
  map.rewards = [];
  map.reward = (rewardId, x, z, gang = null) => map.rewards.push({ id: rewardId, x, z, gang });

  // Wave mode (game/waves.js): the ways in, and the barricade sections that close them until they are broken.
  // `post`: where the computer dad holds that side. A barricade's models are drawn by state, so not in map.props.
  map.mode = null;
  map.entrances = {};
  map.barricades = [];
  map.entrance = (side, { name, dir, post, spawns }) => { map.entrances[side] = { side, name, dir, post, spawns }; };
  map.barricade = (side, x0, z0, x1, z1, { models = {} } = {}) =>
    map.barricades.push({ id: `${side}-${map.barricades.length}`, side, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, models });

  // one model laid over the whole map (kerbs, road marks, trees)
  map.layer = (name) => map.prop(name, 0, 0, { solid: false });

  map.finish = () => {
    if (map.treeModels) {
      map.layer(map.treeModels);
      for (const t of map.trees) t.model = true; // not drawn as cone and ball
    }
    for (const l of map.lamps) { // the collider was added in map.lamp
      l.model ??= map.lampModel;
      map.prop(l.model, l.x, l.z, { solid: false, scale: LAMP_SCALE[l.model] });
    }
    for (const z of map.zones) map.prop('floodlight', ...(z.light ?? [z.x + z.r + 0.8, z.z - z.r * 0.4]), { rot: 270, scale: 1.3, solid: false }); // floodlight next to the flag
    for (const s of [-1, 1]) { // invisible boundary wall
      solid(s * (map.half + 0.5), 0, 0.5, 3, map.half + 1);
      solid(0, s * (map.half + 0.5), map.half + 1, 3, 0.5);
    }
    return map;
  };
  return map;
}
