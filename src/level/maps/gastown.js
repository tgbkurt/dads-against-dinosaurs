// Gastown: narrow brick streets, the steam clock corner, Blood Alley and Maple Tree Square.
// PLAN (layout only): the route, the flags, the gates and the walkable ground.
import { createMap } from './builder.js';
import { borders } from './borders.js';
import { dungeon } from './dungeon.js';
import { PROPS } from './props.js';

const m = createMap({ id: 'gastown', name: 'Gastown', spawn: [-59, 0, 50], ground: '#6e6560', seed: 53 });

m.zone('clock', 'Steam Clock', -38, 0, 4.5, 'plaza', 'The corner at Water and Cambie; three streets meet.');
m.zone('station', 'Waterfront Station', -48, -49, 4.5, 'plaza', 'Wide forecourt at the end of Cambie.');
m.zone('blood', 'Blood Alley Square', -7, 19, 3.2, 'tight', 'A brick yard with four ways in.');
m.zone('woodward', "Woodward's Corner", 38, 32, 4, 'plaza', 'The open lot on Cordova.');
m.zone('maple', 'Maple Tree Square', 50, -2, 5, 'plaza', 'Last stand where the streets fan out.', true);

m.landmark('Steam Clock', -44, -6, 8);
m.landmark('Waterfront Station', -52, -54, 10);
m.landmark('Blood Alley', -7, 16, 6);
m.landmark("Woodward's W", 43, 26, 16);
m.landmark('Maple Tree Square', 56, -10, 10);

// the order: clock, station, blood alley, Woodward's, Maple Tree Square
m.barrier('cambie-north', -42, -16, -35, -16, { opens: 'clock', slide: [7, 0] });
m.barrier('water-east', -24, -4, -24, 4, { opens: 'station', slide: [0, 8] });
m.barrier('alley-arm', -28, 17, -28, 21, { opens: 'station', slide: [0, -4] });
m.barrier('mews', 8, 28, 12, 28, { opens: 'station', slide: [4, 0] });
m.barrier('abbott-south', 18, 28, 24, 28, { opens: 'station', slide: [6, 0] });
m.barrier('rail-lane', -28, -52, -28, -46, { opens: 'station', slide: [0, 6] });
m.barrier('woodward-way', 26, 32, 26, 40, { opens: 'blood', slide: [0, 8] });
m.barrier('water-square', 36, -4, 36, 4, { opens: 'woodward', slide: [0, 8] });
m.barrier('columbia', 46, 17, 52, 17, { opens: 'woodward', slide: [6, 0] });
// one of these two is closed in a run
m.barrier('water-mid', 4, -4, 4, 4, { group: 'ways', slide: [0, 8] });
m.barrier('rail-mid', 0, -52, 0, -46, { group: 'ways', slide: [0, 6] });

m.reward('pier-stash', -22, -60);
m.reward('cordova-stash', -17, 53, 0);

m.gang(-17, 48);   // guards the stash south of Cordova
m.gang(-38, -28);  // on Cambie, on the way to the station
m.gang(-7, 0);     // on Water Street
m.gang(21, -24);   // on Abbott

m.raid(-64, 36, 1, 0);
m.raid(-38, -62, 0, 1);
m.raid(58, 36, -1, 0);
m.raid(21, -58, 0, 1);
m.raid(-17, 62, 0, -1);

m.route([[-59, 50], [-58, 36], [-38, 36], [-38, 0], [-38, -49], [-38, -28], [-38, 0], [-7, 0], [-10, 9], [-7, 19], [7, 19], [10, 30], [30, 36], [38, 32], [44, 27], [49, 25], [50, -2]], 0);

export const GROUND = {
  open: [
    [-66, -52, 36, 56],   // the car park with the minivan
    [-62, 50, 32, 40],    // Cordova
    [-42, -34, 8, 32],    // Cambie, south
    [-48, -28, -10, 10],  // the steam clock corner
    [-42, -35, -44, -10], // Cambie, north
    [-62, -30, -58, -40], // Waterfront Station forecourt
    [-30, 24, -52, -46],  // the lane along the railway
    [-24, -20, -63, -52], // dead end toward the pier
    [-28, 40, -4, 4],     // Water Street
    [18, 24, -46, 32],    // Abbott
    [-16, 2, 14, 24],     // Blood Alley Square
    [-34, -16, 17, 21],   // alley from Cambie
    [-12, -8, 4, 14],     // alley from Water Street
    [2, 12, 17, 21],      // Gaoler's Mews
    [8, 12, 21, 32],
    [-20, -14, 40, 56],   // dead end south of Cordova
    [28, 46, 24, 40],     // Woodward's lot
    [46, 52, 10, 30],     // Columbia
    [38, 62, -16, 12],    // Maple Tree Square
  ],
};
// ---- places and details (before the city blocks, so the filler stays clear of them) ----
m.lampModel = 'lampGastown';
const BRICK = '#80655e', PAVING = '#b7b2a8', PALE = '#a9a59d', ASPHALT = '#43464e', DARK = '#383b42';
const WINDOW = '#f0c878', STONE = '#d9d6cf';
const deco = (x0, z0, x1, z1, h, color, y = 0) => m.box(x0, z0, x1, z1, h, color, { y, ghost: true });
// a block that holds a stand-in of its own: it stops the dad like any block, but gets no filler buildings
const reserved = [];
const reserve = (x0, x1, z0, z1) => {
  reserved.push([x0, x1, z0, z1]);
  m.box(x0, z0, x1, z1, 1.4, '#3a3d45', { hidden: true });
};
// lit windows on a face that looks south
const windows = (x0, x1, z, rows, step = 3) => {
  for (const y of rows) for (let x = x0; x + 1 <= x1; x += step) deco(x, z, x + 1, z + 0.12, 1.1, WINDOW, y);
};
const post = (x, z, r, h, color) => m.shape('cylinder', x, z, [r, r, h], color, { solidRadius: r });

// streets: asphalt behind, red-brown brick on Water Street and in the old yards
m.flat(-66, 36, -52, 56, ASPHALT); // the car park
m.flat(-62, 32, 50, 40, ASPHALT);  // Cordova
m.flat(-42, 8, -34, 32, DARK);     // Cambie
m.flat(-42, -44, -35, -10, DARK);
m.flat(18, -46, 24, 32, DARK);     // Abbott
m.flat(46, 10, 52, 32, DARK);      // Columbia
m.flat(-30, -52, 24, -46, DARK);   // the lane along the railway
m.flat(-24, -66, -20, -52, PALE);
m.flat(-48, -10, -28, 10, BRICK);  // the steam clock corner
m.flat(-28, -4, 40, 4, BRICK);     // Water Street
m.flat(-16, 14, 2, 24, BRICK);     // Blood Alley Square
m.flat(-34, 17, -16, 21, BRICK);
m.flat(-12, 4, -8, 14, BRICK);
m.flat(2, 17, 12, 21, BRICK);      // Gaoler's Mews
m.flat(8, 21, 12, 32, BRICK);
m.flat(-20, 40, -14, 56, BRICK);
m.flat(-62, -58, -30, -40, PAVING); // station forecourt
m.flat(28, 24, 46, 40, PALE);      // Woodward's lot
m.flat(38, -16, 62, 12, BRICK);    // Maple Tree Square
m.disc(50, -2, 8, 8, PALE);
// kerb strips along Water Street
m.flat(-28, -4, 40, -3.2, PAVING);
m.flat(-28, 3.2, 40, 4, PAVING);

// the minivan, just behind the spawn, and what else was left in the car park
m.prop('minivan', -59, 54.2, { rot: 90 });
m.prop('sedan', -64.6, 41, { height: 1.4 });
m.prop('hatchback', -64.7, 46.5, { height: 1.4 });
m.prop('mailbox', -53, 55, { scale: 1.3 });
m.prop('recycling', -53, 41.5, { scale: 1.3 });

// 1) Steam Clock at Water and Cambie
m.prop('steamClock', -44, -6, { scale: 1.8 });
m.disc(-44, -6, 2.6, 2.6, PAVING);
for (let a = 0; a < 5; a++) post(-46.8 + a * 1.4, -8.8, 0.18, 0.9, '#2b2b30'); // bollards behind the clock
m.prop('picnic', -45.5, 7, { scale: 1.2 });
m.prop('bicycle', -47, -2, { scale: 1.3 });
m.prop('mailbox', -30, -8.5, { scale: 1.3 });
m.prop('foodCart', -30.5, 8, { height: 1.4 });

// 2) Waterfront Station: a long brick front with a row of columns, lit from inside
reserve(-62, -30, -70, -58);
deco(-61, -69, -31, -61, 7.5, '#8d5a46');
windows(-59.5, -31.5, -61, [1.2, 4]);
for (let x = -59; x <= -32; x += 3) m.shape('cylinder', x, -59.2, [0.42, 0.5, 5.6], STONE);
deco(-61, -61, -31, -58.5, 0.9, STONE, 5.6);
deco(-52, -61, -40, -58.6, 0.7, STONE, 6.5);
deco(-49, -61, -43, -58.7, 0.7, STONE, 7.2);
m.prop('busStop', -55, -42, { rot: 180, scale: 1.2 });
m.prop('dtlPlanterRobson', -59, -55, { scale: 0.8, height: 0.9 });
m.prop('dtlPlanterRobson', -35, -55.5, { scale: 0.8, height: 0.9 });
m.prop('sedan', -46, -41.4, { rot: 90, height: 1.4 }); // taxis at the kerb
m.prop('wagon', -60, -45, { height: 1.4 });
m.prop('picnic', -32.5, -42.5, { scale: 1.2 });
m.prop('mailbox', -61, -50, { scale: 1.3 });

// the railway behind the north lane, with a train left on it, and the water beyond
reserve(-20, 46, -66, -52);
m.flat(-20, -64, 46, -53, DARK);
m.flat(-70, -140, 70, -66, '#2f6f99');
for (let x = -19; x <= 43; x += 2) deco(x, -60.6, x + 0.6, -54.4, 0.1, '#4b3526');
for (const z of [-59.8, -58.4, -56.6, -55.2]) deco(-20, z, 44, z + 0.18, 0.1, '#9aa0a8', 0.1);
for (const x of [-9, 4.5]) m.prop('skytrainCar', x, -59.1, { rot: 90, solid: false });
for (let x = -18; x <= 22; x += 4) m.prop('dtlBorderBarricade', x, -52.5, { solid: false }); // lineside barrier
m.prop('crates', 14, -51.2, { height: 1.1 });
m.prop('recycling', -12, -51.3, { scale: 1.3 });
m.prop('crates', -22.9, -55, { rot: 90, solid: false, scale: 0.8 });

// 3) Blood Alley: brick on the closed sides, fire escapes, bins and crates in the corners
const wall = (k, x, z, length, rot = 0) => m.prop(`dtlWallAlleyBrick${k}`, x, z, { rot, scale: length / 6.2, solid: false });
wall('A', -16.2, 15.5, 3, 90);
wall('B', -16.2, 22.5, 3, 90);
wall('C', -14, 13.8, 4);
for (const x of [-4.5, 0]) m.prop('fireEscape', x, 14.05, { solid: false });
m.prop('crates', -14.6, 23, { height: 1.1 });
m.prop('recycling', 1.2, 14.8, { scale: 1.3 });
m.prop('recycling', 1.2, 23.2, { scale: 1.3 });
for (const [x, z] of [[-15.3, 14.7], [-4, 23.3]]) post(x, z, 0.45, 1, '#6b4a2f'); // barrels
m.narrow(-34, 17, -16, 21);
m.narrow(-12, 4, -8, 14);

// Water, Cambie, Cordova and Abbott: parked cars, road works
m.prop('sedan', -17, -2.8, { rot: 90, height: 1.4 });
m.prop('hatchback', 12, 2.8, { rot: 90, height: 1.4 });
m.prop('wagon', 29, -2.8, { rot: 90, height: 1.4 });
m.prop('foodCart', -3, -2.9, { height: 1.4 });
m.prop('excavator', -41, -23, { scale: 1.2, height: 1.6 });
m.prop('barrier', -41.4, -18.8);
for (const [x, z] of [[-39.8, -25], [-39.8, -22.5], [-39.8, -20]]) m.prop('cone', x, z, { solid: false, scale: 1.3 });
m.prop('excavator', 19.1, -12, { scale: 1.1, height: 1.6 });
m.prop('barrier', 18.2, -8);
for (const z of [-14.5, -12, -9.5]) m.prop('cone', 20.6, z, { solid: false, scale: 1.3 });
m.prop('hatchback', -41, 27, { height: 1.4 });
m.prop('sedan', -49, 33.2, { rot: 90, height: 1.4 });
m.prop('wagon', -4, 38.8, { rot: 90, height: 1.4 });
m.prop('barrier', 14, 33);
m.prop('crates', -26, 38.8, { height: 1.1 });
m.prop('sedan', 23, -38, { height: 1.4 });
m.prop('recycling', -35, 30, { scale: 1.3 });
m.prop('crates', -18.9, 55, { height: 1.1 });
m.prop('recycling', -14.7, 43, { scale: 1.3 });

// 4) Woodward's: the brick block north of the lot, its tower and the big red W
reserve(27, 46, 8, 23);
deco(28, 15, 45, 22.5, 3, '#8d4a35');
windows(29, 44.5, 22.5, [0.9]);
deco(38, 9, 45, 15, 3.5, '#7a4335');
deco(31, 11, 37, 17, 4.5, '#96503a'); // kept low: Water Street is behind it
windows(31.8, 36.5, 17, [3], 2);
deco(33.7, 15.6, 34.3, 16.2, 1, '#3a3d45', 4.5); // mast under the letter
// the W, drawn with small red blocks on the roof edge
[[0, 4], [0, 3], [1, 2], [1, 1], [2, 0], [3, 1], [3, 2], [4, 3], [5, 2], [5, 1], [6, 0], [7, 1], [7, 2], [8, 3], [8, 4]]
  .forEach(([i, j]) => deco(30.6 + i * 0.75, 15.6, 31.4 + i * 0.75, 16.2, 0.6, '#e0282e', 5.3 + j * 0.55));
m.prop('excavator', 30, 26.6, { scale: 1.2, height: 1.6 });
m.prop('barrier', 32, 25);
for (const [x, z] of [[29, 30], [31, 29.5], [33, 28.5], [34.5, 26]]) m.prop('cone', x, z, { solid: false, scale: 1.3 });
m.prop('crates', 43.5, 38.6, { height: 1.1 });
m.prop('sedan', 31, 38.8, { rot: 90, height: 1.4 });

// 5) Maple Tree Square: the big maple, and the wedge of the Hotel Europe on its corner
reserve(27, 37, -18, -5);
// flatiron stand-in: slices that narrow toward the south
[[29, -17], [30.2, -15.5], [31.4, -14], [32.6, -12.5], [33.8, -11], [35, -9.5], [35.8, -8]]
  .forEach(([x0, z0]) => deco(x0, z0, 37, z0 + 1.5, 8.5, '#9a5a44'));
m.shape('cylinder', 36.3, -6.3, [0.75, 0.75, 9], STONE);
windows(29.4, 35, -17 + 1.5, [9]);
for (const y of [1.2, 3.8, 6.4]) deco(37, -15, 37.12, -14, 1.1, WINDOW, y);
for (const y of [1.2, 3.8, 6.4]) deco(37, -11, 37.12, -10, 1.1, WINDOW, y);
m.prop('broadleaf', 42, -12.5, { scale: 2.4, radius: 0.6 });
m.disc(42, -12.5, 2.4, 2.4, PAVING);
m.prop('barrier', 42.5, 5.5); // the two pieces of cover inside the boss arena
m.prop('crates', 56.5, -9, { height: 1.1 });
m.prop('picnic', 60, 6, { scale: 1.2 });
m.prop('picnic', 57, -14.5, { scale: 1.2 });
m.prop('foodCart', 40, 10, { height: 1.4 });
for (const [x, z] of [[47, -14.8], [51, -14.8]]) post(x, z, 0.18, 0.9, '#2b2b30');

// globe lamps along the route and at every flag
for (const [x, z] of [
  [-54, 38], [-64, 50], [-53.5, 50], [-46, 33], [-30, 39], [-22, 33], [-6, 33], [6, 39], [20, 33], [-41, 17], [-35, 27],
  [-47, 9], [-29, -9], [-33, 9], [-35.8, -14], [-41.3, -31], [-35.8, -38],
  [-58, -51], [-39, -56], [-53, -56.5], [-33, -46], [-18, -46.8], [-4, -51.2], [10, -46.8], [22, -51.2],
  [-22, -3.3], [-14, 3.3], [-5, -3.3], [8, 3.3], [16, -3.3], [26, 3.3], [34, -3.3],
  [23.3, -34], [18.7, -20], [23.3, 14],
  [-27, 17.6], [-15, 18], [-10.5, 6], [1, 17], [7, 20.4], [11.3, 28],
  [-15, 50], [29, 39], [45, 25], [44.5, 34], [51.3, 20],
  [40.5, 7.5], [59, 8], [60, -13], [46, -15],
]) m.lamp(x, z);

// ---- edges of the map: low brick on the camera side, more houses beyond the far sides ----
const rim = borders(m);
const OLD = ['balconyA', 'balconyB', 'balconyC'];
rim.wall('south', -70, 70);
rim.wall('east', -70, 70);
rim.wall('west', -70, 70);
rim.town('west', -56, 66, OLD, 6.4, 3);
rim.town('north', 48, 68, OLD, 6.4, 2);
rim.clutter('south', -40, 60);
rim.lamps('south', -44, 40);

// low and mid-rise brick: balcony buildings, apartments and corner shops
const BLOCKS = [ // large and small take turns, so no one shop fills every narrow gap
  { name: 'balconyA', scale: 1, clear: 10 },
  { name: 'shop1', scale: 0.95, clear: 2 },
  { name: 'balconyB', scale: 1, clear: 10 },
  { name: 'shop2', scale: 1.08, clear: 2 },
  { name: 'balconyC', scale: 1, clear: 10 },
  { name: 'shop3', scale: 0.98, clear: 2 },
  { name: 'midRise', scale: 0.9, clear: 5 },
];
dungeon(m, {
  ...GROUND,
  water: reserved, // no sea here: this only keeps the filler out of the stand-ins
  noWall: [[-62, -30, -60, -58], [-20, 24, -54, -52], [-17, -16, 14, 17], [-17, -16, 21, 24], [-16, -12, 13, 14]],
  buildings: BLOCKS,
});

// Shops more than DEEP metres from any street are only seen as roofs: a plain box costs far less to draw.
const DEEP = 11;
const away = (x, z) => Math.min(...GROUND.open.map(([x0, x1, z0, z1]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1))));
const ROOFS = ['#6d4a41', '#7a5a4c', '#5f4a48'];
let roofs = 0;
for (let i = m.props.length - 1; i >= 0; i--) {
  const p = m.props[i];
  if (!/^shop\d$/.test(p.name) || away(p.cx, p.cz) <= DEEP) continue;
  const [x0, x1, z0, z1] = PROPS[p.name].box;
  const half = (Math.min(x1 - x0, z1 - z0) * p.scale) / 2;
  m.props.splice(i, 1);
  m.box(p.cx - half, p.cz - half, p.cx + half, p.cz + half, 3, ROOFS[roofs++ % ROOFS.length], { ghost: true });
}

export default m.finish();
