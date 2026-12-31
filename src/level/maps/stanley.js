// Stanley Park: forest paths, Lost Lagoon, the Rose Garden, Malkin Bowl, the seawall and the Brockton Point lighthouse.
// The route, the flags, the gates and the walkable ground come from the plan; scenery is added around them.
import { createMap } from './builder.js';
import { borders } from './borders.js';
import { dungeon } from './dungeon.js';
import { PROPS } from './props.js';

const m = createMap({ id: 'stanley', name: 'Stanley Park', spawn: [-52, 0, 50], ground: '#4f6645', seed: 71 });

m.zone('rose', 'Rose Garden', -11, 2, 5, 'plaza', 'Flower beds beside Lost Lagoon.');
m.zone('malkin', 'Malkin Bowl', 32, 26, 5, 'plaza', 'Open lawn in front of the stage.');
m.zone('hollow', 'Hollow Tree', -21, -28, 4, 'plaza', 'A clearing deep in the woods.');
m.zone('seawall', 'Seawall Point', -48, -52, 3.4, 'tight', 'Water on two sides.');
m.zone('lighthouse', 'Brockton Point Lighthouse', 49, -47, 5, 'plaza', 'Last stand at the light.', true);

m.landmark('Lost Lagoon', -22, 24, 3);
m.landmark('Malkin Bowl', 33, 13, 9);
m.landmark('Hollow Tree', -27, -34, 8);
m.landmark("Nine O'Clock Gun", 60.5, 45.3, 4);
m.landmark('Brockton Point Lighthouse', 57, -55, 12);

// the order: rose garden, Malkin Bowl, hollow tree, seawall point, lighthouse
m.barrier('drive-east', 8, 44, 8, 50, { opens: 'rose', slide: [0, 6] });
m.barrier('trail-middle', -2, -12, 4, -12, { opens: 'malkin', slide: [6, 0] });
m.barrier('trail-west', -50, -10, -44, -10, { opens: 'malkin', slide: [6, 0] });
m.barrier('north-middle', -2, -47, 4, -47, { opens: 'hollow', slide: [6, 0] });
m.barrier('north-west', -50, -40, -44, -40, { opens: 'hollow', slide: [6, 0] });
m.barrier('seawall-east', 50, 4, 56, 4, { opens: 'seawall', slide: [6, 0] });
m.barrier('seawall-north', 22, -56, 22, -50, { opens: 'seawall', slide: [0, 6] });

m.reward('gun-stash', 58, 47);
m.reward('lagoon-stash', -22, 37, 0);

m.gang(-22, 40);  // on the lagoon
m.gang(19, 30);   // by the meadow
m.gang(1, -30);   // on the forest trail
m.gang(53, -16);  // on the seawall

m.raid(-52, 58, 0, -1);
m.raid(-60, -52, 1, 0);
m.raid(60, 47, -1, 0);
m.raid(1, -53, 0, 1);
m.raid(62, -20, -1, 0);

m.route([[-52, 50], [-41, 47], [-41, 10], [-11, 10], [-11, 2], [-11, 10], [-41, 10], [-41, 47], [17, 47], [32, 26], [17, 47], [-41, 47], [-41, 10], [1, 2], [1, -27], [-21, -28], [-47, -28], [-48, -52], [1, -53], [40, -53], [49, -47]], 0);

// ---- ground ----
const ASPHALT = '#3f424a', DRIVE = '#43464e', GRAVEL = '#c9b893', DIRT = '#c4935f', LAWN = '#7ba866';
const PAVING = '#a9a59d', PLAZA = '#c9c3b6', PLANKS = '#9a7650', SEA = '#2f6f99';

m.flat(-62, 38, -40, 58, ASPHALT);                    // car park
for (let x = -58; x <= -44; x += 3.5) m.flat(x, 39, x + 0.15, 43, PLAZA); // parking lines
m.flat(-40, 44, 20, 50, DRIVE);                       // park drive
for (const [x0, z0, x1, z1] of [[-44, 8, -38, 44], [-38, 8, 0, 13], [-8, 13, -2, 44], [14, 36, 20, 44], [44, 24, 50, 30]]) m.flat(x0, z0, x1, z1, GRAVEL);
m.flat(-25, 34, -19, 44, PLANKS);                     // lookout
m.flat(-22, -6, 4, 12, LAWN);                         // Rose Garden
m.flat(-13, -6, -9, 12, PLAZA);
m.flat(-22, 0, 4, 4, PLAZA);
m.disc(-11, 2, 5.5, 5.5, PLAZA);
m.flat(14, 16, 44, 36, LAWN);                         // Malkin Bowl lawn
for (const [x0, z0, x1, z1] of [[-2, -50, 4, -6], [-30, -31, -2, -25], [-50, -31, -32, -25], [-50, -44, -44, 8], [-44, 8, -40, 14]]) m.flat(x0, z0, x1, z1, DIRT);
m.disc(-22, -29, 9.5, 8.5, DIRT);                     // the clearing
for (const [x0, z0, x1, z1] of [[20, 44, 62, 50], [50, -44, 56, 44], [-42, -56, 40, -50], [-56, -58, -40, -44], [40, -58, 60, -38]]) m.flat(x0, z0, x1, z1, PAVING);
// the inlet beyond the boundary
m.flat(-140, -140, 140, -70, SEA);
m.flat(70, -70, 140, 140, SEA);
m.flat(-140, -70, -70, -44, SEA);

// ---- the car park: minivan just west of the spawn (also the escape point) ----
m.prop('minivan', -59, 50, { scale: 1.2 });
m.prop('wagon', -58.5, 40.8, { height: 1.4 });
m.prop('hatchback', -51.5, 40.6, { height: 1.4 });
m.prop('bikeStand', -45.5, 40, { height: 1.6 });
m.prop('parkSign', -44, 56.5, { height: 1.4 });
m.prop('recycling', -40.8, 56.8, { scale: 1.3 });
m.prop('sedan', -60, 56.3, { rot: 90, height: 1.4 });

// park drive and seawall approach
m.prop('picnic', -25, 48.8, { height: 0.8 });
m.prop('bicycle', -12, 49.2, { rot: 90, solid: false });
m.prop('bikeStand', 3, 48.6, { scale: 0.8, height: 1.4 });
m.prop('foodCart', 36, 45.2, { height: 1.4 });
m.prop('picnic', 47, 48.9, { height: 0.8 });

// ---- Lost Lagoon: railings, a dock, boats and the fountain ----
// `water`: the side of the walk the water is on; the model's deep side points out over it
function rail(x0, z0, x1, z1, water) {
  const alongX = z0 === z1, from = alongX ? x0 : z0, length = (alongX ? x1 : z1) - from;
  const n = Math.max(1, Math.round(length / 5)), step = length / n;
  const rot = { north: 0, south: 180, east: 270, west: 90 }[water];
  const atEnd = water === 'south' || water === 'west'; // turned pieces run backwards from their origin
  for (let i = 0; i < n; i++) {
    const t = from + step * (atEnd ? i + 1 : i);
    m.prop('railing', alongX ? t : x0, alongX ? z0 : t, { rot, scale: step / 4.17, solid: false });
  }
}
rail(-38, 14, -38, 43, 'east');
rail(-8, 14, -8, 43, 'west');
rail(-25, 34, -19, 34, 'north');
rail(-25, 34, -25, 43, 'west');
rail(-19, 34, -19, 43, 'east');
m.prop('dock', -22, 31.6, { solid: false });
m.prop('rowboat', -32, 33, { rot: 90, solid: false });
m.prop('rowboat', -15, 39, { solid: false });
m.prop('sailboat', -31, 19, { rot: 90, scale: 0.7, solid: false });
m.shape('cylinder', -22, 21, [2.6, 2.9, 0.6], '#9aa0a6');     // the lagoon fountain
m.shape('cylinder', -22, 21, [2.2, 2.2, 0.7], '#7fc4dc');
m.shape('cone', -22, 21, [0.5, 3.2, 10], '#d8f0fa', { y: 0.6 });
for (let i = 0; i < 6; i++) m.shape('cone', -22 + Math.cos(i * 1.047) * 1.5, 21 + Math.sin(i * 1.047) * 1.5, [0.22, 1.5, 8], '#cdeaf7', { y: 0.6 });
for (const [x, z] of [[-43.2, 20], [-3, 24]]) m.prop('picnic', x, z, { rot: 90, scale: 0.8, height: 0.7 });

// ---- Rose Garden: low beds of flowers around the flag, an arbour on the north side ----
const ROSES = ['#c4243c', '#e26a8d', '#f0e6e0', '#d9452f'];
function bed(x0, z0, x1, z1, colour) {
  m.box(x0, z0, x1, z1, 0.4, '#5c3b2a');
  for (let x = x0 + 0.45; x < x1 - 0.2; x += 0.75) {
    for (let z = z0 + 0.45; z < z1 - 0.2; z += 0.75) {
      m.shape('dome', x, z, [0.36], '#355c34', { y: 0.38 });
      m.shape('dome', x + 0.08, z - 0.05, [0.19], ROSES[colour], { y: 0.55 });
    }
  }
}
bed(-20.5, -3.6, -17.5, -0.8, 0); bed(-20.5, 4.8, -17.5, 7.4, 1);
bed(-3.4, -3.6, -0.4, -0.8, 2); bed(-3.4, 4.8, -0.4, 7.4, 3);
for (const x of [-13.4, -8.6]) m.box(x - 0.15, -5.5, x + 0.15, -5.2, 2.4, '#e8e2d4');
m.box(-13.8, -5.55, -8.2, -5.15, 0.2, '#e8e2d4', { y: 2.4, ghost: true });
for (let x = -13.2; x <= -8.8; x += 1.1) m.shape('dome', x, -5.35, [0.42], ROSES[1], { y: 2.55 });
m.prop('picnic', -17, 10.6, { scale: 0.8, height: 0.7 });
m.prop('gnome', -17, -1.6, { scale: 1.6, solid: false });
m.prop('flamingo', 0.4, 6, { scale: 1.4, solid: false });
m.prop('mower', 2.6, -4.4, { rot: 90, solid: false });

// ---- Malkin Bowl: the shell and stage north of the lawn, facing the audience ----
m.box(27.5, 11.5, 38.5, 16, 0.8, PLANKS);                      // stage
for (let i = 0; i <= 12; i++) {                                // the curved back of the shell
  const a = Math.PI + (i * Math.PI) / 12;
  const x = 33 + Math.cos(a) * 5.4, z = 15 + Math.sin(a) * 4.6;
  m.box(x - 0.75, z - 0.75, x + 0.75, z + 0.75, 2.6 + Math.sin((i * Math.PI) / 12) * 2.6, i % 2 ? '#cfc6ae' : '#ddd5bf');
}
m.box(29.5, 10.6, 36.5, 12.6, 0.35, '#8a4a36', { y: 5.2, ghost: true }); // its hood
m.box(28.2, 11.6, 37.8, 13, 0.3, '#9c5540', { y: 4.4, ghost: true });
for (const x of [27.8, 38.2]) {
  m.box(x - 0.3, 15.2, x + 0.3, 15.8, 3.6, '#8a4a36');
  m.shape('dome', x, 15.5, [0.35], '#ffcf6e', { y: 3.85 });
}
for (const [x, z] of [[19, 19.5], [41, 19.5], [19, 34], [40, 34]]) m.box(x - 1.5, z - 0.3, x + 1.5, z + 0.3, 0.45, '#6b4a30'); // log benches
m.prop('picnic', 15.8, 24, { rot: 90, height: 0.8 });
m.prop('picnic', 42.2, 21.5, { rot: 90, height: 0.8 });
m.prop('bbq', 16, 27, { scale: 1.3 });
m.prop('recycling', 43, 32.5, { scale: 1.3 });

// ---- the Hollow Tree: a ring of bark with a way in on the camera side ----
const TREE = { x: -27, z: -34 };
m.shape('cylinder', TREE.x, TREE.z, [1.7, 1.7, 0.1], '#1d130d', { y: 0.33 });
for (let i = 0; i < 14; i++) {
  const a = (i / 14) * Math.PI * 2;
  if (i === 1 || i === 2) continue; // the opening, south-east
  m.shape('cylinder', TREE.x + Math.cos(a) * 2.1, TREE.z + Math.sin(a) * 2.1, [0.38, 0.72, 3.4 + ((i * 7) % 5) * 0.55], i % 2 ? '#6b4532' : '#573523');
  m.shape('cone', TREE.x + Math.cos(a) * 2.9, TREE.z + Math.sin(a) * 2.9, [0.5, 1.1, 7], '#4a2d1e'); // roots
}
m.colliders.push({ x: TREE.x, y: 2, z: TREE.z, hy: 2, r: 2.6 });

// ---- big cedars and fallen logs along the forest paths ----
for (const [x, z, s] of [[-5.5, -16, 1.5], [-5.5, -22.5, 1.3], [-6, -43, 1.5], [-9, -34.5, 1.4], [-36, -34.5, 1.5], [-42, -34, 1.3],
  [-53.5, -20, 1.5], [-53, -31, 1.3], [-53.5, -4, 1.4], [-53, -36, 1.2], [-34, -42, 1.4], [-18, -42, 1.5]]) m.prop('cedars', x, z, { scale: s, solid: false });
m.prop('driftwood', -45.2, -18, { rot: 90, height: 1 });
m.prop('driftwood', 2.9, -20.5, { rot: 90, height: 1 });
m.prop('driftwood', -13.5, -21.8, { scale: 0.8, height: 1 });

// ---- the seawall ----
rail(56, -38, 56, 44, 'east');
rail(-40, -56, 40, -56, 'north');
rail(-56, -58, -40, -58, 'north');
rail(-56, -58, -56, -44, 'west');
rail(40, -58, 60, -58, 'north');
rail(60, -58, 60, -38, 'east');
rail(58, 44, 62, 44, 'north');
rail(62, 44, 62, 50, 'east');
for (const [x, z] of [[-30, -50.9], [12, -50.9]]) m.prop('driftwood', x, z, { scale: 0.7, height: 0.9 });
m.prop('lifeguard', -41.5, -46, { scale: 0.8, height: 1.6 });

// a shore rock in the water off the point
m.shape('dome', -59.5, -55.5, [2.4], '#6d7278', { y: 0.1 });
m.shape('dome', -58.2, -57.2, [1.2], '#5b6066', { y: 0.1 });

// the Nine O'Clock Gun: a barrel on a stone base under a small roof
m.box(59.8, 44.5, 61.7, 46.1, 0.8, '#8b8780');
m.box(59.9, 45.05, 61.9, 45.55, 0.5, '#23262b', { y: 0.8, ghost: true });
for (const x of [59.9, 61.6]) for (const z of [44.6, 46]) m.box(x - 0.08, z - 0.08, x + 0.08, z + 0.08, 2, '#3c4048', { ghost: true });
m.box(59.6, 44.3, 61.9, 46.3, 0.18, '#7a2e26', { y: 2, ghost: true });

// Brockton Point lighthouse: red and white, on the north-east corner so it hides nothing
const L = { x: 57, z: -55 };
const WHITE = '#eae6dc', RED = '#b5302a';
m.shape('cylinder', L.x, L.z, [1.55, 1.75, 0.5], '#8b8780');
m.shape('cylinder', L.x, L.z, [1.3, 1.5, 2.6], WHITE, { y: 0.5 });
m.shape('cylinder', L.x, L.z, [1.2, 1.3, 1.4], RED, { y: 3.1 });
m.shape('cylinder', L.x, L.z, [1.05, 1.2, 2.2], WHITE, { y: 4.5 });
m.shape('cylinder', L.x, L.z, [1.55, 1.55, 0.28], RED, { y: 6.7 });
m.shape('cylinder', L.x, L.z, [0.75, 0.75, 1.1], '#ffe39a', { y: 6.98 });
m.shape('cone', L.x, L.z, [1.05, 1.2, 16], RED, { y: 8.08 });
m.colliders.push({ x: L.x, y: 2, z: L.z, hy: 2, r: 1.75 });
// two small pieces of cover on the rim of the arena
m.prop('crates', 42.3, -49, { rot: 90, height: 1.1 });
m.prop('picnic', 50, -39, { height: 0.8 });

// ---- night lamps along every path and at every flag ----
for (const [x, z] of [
  [-60.8, 57], [-60.8, 44], [-48, 38.7], [-42, 56],                        // car park
  [-31, 44.6], [-16, 49.4], [-3, 44.6], [12, 49.4], [27, 44.6], [41, 49.4], [54.5, 49.4], // drive and south seawall
  [-43.4, 14], [-43.4, 27], [-43.4, 39], [-30, 8.6], [-2.6, 18], [-2.6, 31], [-23.8, 42.8], // lagoon
  [-21.3, -5.3], [3.3, -5.3], [-21.3, 11.3], [3.3, 11.3],                   // Rose Garden
  [15, 17], [43, 17], [15, 35], [43, 35], [47, 29.4],                      // Malkin Bowl
  [50.6, 37], [50.6, 14], [50.6, -5], [50.6, -20], [50.6, -33],            // east seawall
  [-1.4, -8], [-1.4, -20], [-1.4, -35], [-1.4, -44],                       // middle trail
  [-9, -30.4], [-13, -36.8], [-31, -36.8], [-13, -21], [-31, -21], [-40, -30.4], // to and around the Hollow Tree
  [-49.4, -34], [-49.4, -20], [-49.4, -5], [-49.4, 7],                     // west trail
  [-55.3, -45], [-41, -45], [-34, -50.6], [-19, -50.6], [-4, -50.6], [11, -50.6], [26, -50.6], // point and north seawall
  [41, -39], [41, -56.8], [59, -39], [59, -48],                            // lighthouse
]) m.lamp(x, z);

// ---- the edges of the map: the land sides only, the rest is water ----
const rim = borders(m);
rim.woods('west', -44, 70);
rim.hedge('south', -70, 58);

export const GROUND = {
  open: [
    [-62, -40, 38, 58],   // the car park with the minivan
    [-44, 20, 44, 50],    // the park drive
    [-44, -38, 8, 44],    // lagoon path, west
    [-40, 0, 8, 13],      // lagoon path, north
    [-8, -2, 12, 44],     // lagoon path, east
    [-25, -19, 34, 44],   // lookout over the water
    [-22, 4, -6, 12],     // Rose Garden
    [14, 20, 36, 44],     // into the meadow
    [14, 44, 16, 36],     // Malkin Bowl lawn
    [20, 56, 44, 50],     // seawall, south
    [50, 56, -44, 44],    // seawall, east
    [54, 62, 44, 50],     // the Nine O'Clock Gun
    [44, 50, 24, 30],     // meadow to seawall
    [-2, 4, -50, -6],     // forest trail
    [-30, -2, -31, -25],  // to the Hollow Tree
    [-32, -12, -38, -20], // the clearing
    [-50, -32, -31, -25], // and west of it
    [-50, -44, -44, 8],   // west trail
    [-50, -40, 8, 14],
    [-56, -40, -58, -44], // Seawall Point
    [-42, 40, -56, -50],  // seawall, north
    [40, 60, -58, -38],   // the lighthouse
  ],
  forest: true,
  // the inlet (up to the seawall walk on the east and west of the point) and the lagoon
  sea: (x, z) => x > 58 || z < -55 || (x > 56 && z < 44) || (x < -56 && z < -44) || (x > -38 && x < -8 && z > 14 && z < 43),
  noWall: [[27, 39, 15, 16]], // the stage is the edge of the lawn there
};
const own = m.props.length;
dungeon(m, GROUND);

// The forest filler is thinned: fewer trees deep in the woods, none inside the stand-ins (boxes and shapes
// are not models, so the filler does not see them).
const FILLER = new Set(['pine', 'broadleaf', 'cedars', 'bushSet', 'dtlTreeParkA']);
const KEEP_OUT = [[26.5, 39.5, 9, 16.5], [TREE.x - 4, TREE.x + 4, TREE.z - 4, TREE.z + 4]];
const away = (x, z) => Math.min(...GROUND.open.map(([x0, x1, z0, z1]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1))));
const filler = m.props.splice(own);
m.props.push(...filler.filter((p) => {
  if (!FILLER.has(p.name)) return true;
  const [bx0, bx1, bz0, bz1] = PROPS[p.name].box;
  const half = (Math.max(bx1 - bx0, bz1 - bz0) * p.scale) / 2;
  if (KEEP_OUT.some(([x0, x1, z0, z1]) => p.cx + half > x0 && p.cx - half < x1 && p.cz + half > z0 && p.cz - half < z1)) return false;
  return m.rng() >= (away(p.cx, p.cz) > 8 ? 0.85 : 0.5);
}));

export default m.finish();
