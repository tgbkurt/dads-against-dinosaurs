// Trout Lake, 1.5 times as wide (210 m), a test beside the normal map: ?map=trout-lake-big.
// The places stand 1.5 times further apart; the models keep their size, so the world feels big next to the dads.
// The longer walks have two more waiting gangs and one more flag, on the sports fields.
import { createMap } from './builder.js';
import { borders } from './borders.js';

const m = createMap({ id: 'trout-lake-big', name: 'Trout Lake (bigger test)', spawn: [-64, 0, 82], ground: '#5f8552', seed: 11 });

// A neighbourhood moves as one block: everything in it keeps its distance to the rest of it.
const block = (dx, dz) => ({
  prop: (name, x, z, options) => m.prop(name, x + dx, z + dz, options),
  flat: (x0, z0, x1, z1, color) => m.flat(x0 + dx, z0 + dz, x1 + dx, z1 + dz, color),
  box: (x0, z0, x1, z1, h, color, options) => m.box(x0 + dx, z0 + dz, x1 + dx, z1 + dz, h, color, options),
  lamp: (x, z, model) => m.lamp(x + dx, z + dz, model),
});

// lake, shore path, beach and small dock
m.disc(9, -6, 43.5, 55.5, '#c9b893');
m.lake(9, -6, 33, 45);
m.flat(-15, 40, 36, 68, '#e3cd92');
m.prop('dock', -4.5, 33, { scale: 2, solid: false });

// sports fields: the most open part of the map, now with a flag on the southern one
m.disc(75, -30, 16, 16, '#c4935f');
m.disc(75, 27, 16, 16, '#c4935f');
m.flat(57, -7, 99, 2, '#7ba866');

// north forest path between dense trees, 5 m wide
m.narrow(-27, -77.5, 39, -72.5);
for (let x = -24, i = 0; x <= 36; x += 3.6) {
  for (const [z, jitter] of [[-80.6, 1], [-84.6, 2], [-69.4, 1], [-65.6, 2]]) {
    const tx = x + (m.rng() - 0.5) * jitter, tz = z + (m.rng() - 0.5) * 0.8;
    if (Math.abs(tx - 21) < 4) continue; // entrance to the path
    const size = 0.8 + m.rng() * 0.45;
    m.prop(i++ % 3 ? 'pine' : 'broadleaf', tx, tz, { scale: size, radius: 0.3 * size });
  }
}

// Saturday market (far corner): 4.3 m aisles between the stall rows
m.flat(51, -91, 89, -58, '#8d8a85');
const STALLS = [54, 61.2, 68.4, 75.6, 82.8];
for (const x of STALLS) {
  for (const z0 of [-88, -70]) {
    for (const dz of [1.5, 4.5, 7.5]) m.prop('marketStall', x + 1.5, z0 + dz, { rot: 90, scale: 1.15, height: 1.1 });
  }
}
m.narrow(54, -88, 86, -79);
m.narrow(54, -70, 86, -61);
for (const x of STALLS) for (const z of [-83.5, -65.5]) m.prop('lampMarket', x + 3.6, z, { rot: 90, scale: 1.7, solid: false });
m.prop('marketStalls', 56, -54, { height: 1.1 });

// Community Centre and the outdoor rink
const centre = block(-23, -7.5);
centre.prop('troutLakeCentre', -46, -28, { rot: 90, scale: 2.3 });
centre.flat(-56, -13, -36, 3, '#cfe6f2');
for (const x of [-56, -36.4]) centre.box(x, -13, x + 0.4, 3, 0.9, '#d9d6cf', { hidden: true });
[-11, -7, -3, 1].forEach((z, i) => {
  centre.prop(`dtlRinkBoards${i % 2 ? 'B' : 'A'}`, -55.8, z, { rot: 90, solid: false });
  centre.prop(`dtlRinkBoards${i % 2 ? 'B' : 'A'}`, -36.2, z, { rot: 270, solid: false });
});
centre.prop('dtlRinkIceMarkings', -46, -5, { y: 0.06, solid: false });
m.landmark('Community Centre', -69, -35.5, 14);
m.landmark('Ice Rink', -69, -12.5, 3);

// Community Centre yard: low wall with gates 5 to 6 m wide, for the big dinosaurs
m.flat(-45.5, -51, -29.5, -33, '#a9a59d');
for (const [x0, z0, x1, z1] of [
  [-45.5, -52, -40.5, -50.5], [-34.5, -52, -29.5, -50.5], [-45.5, -34.5, -40.5, -33], [-34.5, -34.5, -29.5, -33],
  [-31, -50.5, -29.5, -45], [-31, -40, -29.5, -34.5],
]) m.box(x0, z0, x1, z1, 2.2, '#b9a58c', { hidden: true });
for (const [x, z, rot] of [[-43, -51.25, 0], [-32, -51.25, 180], [-43, -33.75, 0], [-32, -33.75, 180]]) m.prop('dtlWallYardStone5m', x, z, { rot, solid: false });
m.prop('dtlWallYardStone5m5', -30.25, -47.75, { rot: 270, solid: false });
m.prop('dtlWallYardStone5m5', -30.25, -37.25, { rot: 90, solid: false });

// Commercial Drive: shops on the west edge
m.flat(-99, -42, -93, 105, '#4a4d55');
for (let i = 0, z = -36; z < 86; i++, z += 7.2) m.prop(`shop${1 + (i % 3)}`, -100.2, z, { rot: 90, scale: 1.3 });
for (const [name, z] of [['sedan', -15], ['wagon', 12], ['hatchback', 35], ['sedan', 68]]) m.prop(name, -94.4, z, { height: 1.4 });
m.prop('busStop', -91.5, 30, { rot: 90, scale: 1.3 });

// SkyTrain: station in the south-west, track on pillars
const station = block(-20, 28);
station.flat(-60, 46, -26, 66, '#8d8a85');
for (const x of [-98.5, -90.7, -82.9, -75.1, -67.3, -33, -25.2, -17.4, -9.6, -1.8]) m.prop('skytrain', x, 90, { scale: 1.3 });
station.prop('skytrainStation', -30, 62, { rot: 180, solid: false });
for (const [x, z, hx, hz, h] of [[-39, 62, 1, 1.5, 4], [-30, 62, 1, 1.5, 4], [-21, 62, 1, 1.5, 4], [-25, 54.75, 1.5, 2.75, 1.4], [-34, 55.5, 1.5, 1.5, 4]]) {
  m.colliders.push({ x: x - 20, y: h / 2, z: z + 28, hx, hy: h / 2, hz });
}
station.prop('skytrainCar', -30, 62, { rot: 90, scale: 1.3, y: 6.7, solid: false });
m.landmark('SkyTrain', -40, 90, 16);
station.prop('minivan', -49, 55, { rot: 90, scale: 1.2 });
station.prop('parkSign', -36, 44, { scale: 1.6 });
station.prop('recycling', -41, 47, { scale: 1.3 });
station.prop('bicycle', -30, 47, { rot: 90, scale: 1.3 });

// houses (facades south, where the locked camera sees them)
let houses = 0;
const house = (x, z) => m.prop(`house${1 + (houses++ % 2)}`, x, z, { scale: 0.8 });
for (let z = -94; z < 62; z += 10) house(100.5, z);
for (let x = -28; x < 86; x += 10) house(x, -102.6);
for (let x = 61; x < 98; x += 10) { house(x, 75); house(x, 89); }

// park trees
const TREES = [
  [-33, -9, 1.1], [51, 51, 1.2], [45, 57, 0.9], [-14, 78, 1], [18, 82, 1.1], [-33, 60, 1], [-50, 12, 1], [42, 80, 1], [-9, 80, 0.9],
  [84, 54, 1], [-36, 0, 0.8], [-47, 36, 1.1], [-30, 20, 0.9],
  // the wider lawns between the places
  [-60, 10, 1.1], [-64, 30, 0.9], [-76, 22, 1], [-56, 48, 1.2], [-80, 52, 1], [-70, 60, 0.9], [-52, -2, 1], [-58, -55, 1.1],
  [56, -14, 0.9], [52, 20, 1], [58, 40, 1.1], [92, -12, 1], [92, 46, 0.9], [62, -40, 1], [90, -48, 1.1], [44, -63, 0.9],
  [-55, -68, 1.2], [-70, -72, 1], [-42, -86, 1.1], [50, 66, 1], [40, 96, 1.1], [16, 96, 0.9], [-20, 96, 1],
];
for (const [i, [x, z, s]] of TREES.entries()) m.prop(i % 2 ? 'broadleaf' : 'pine', x, z, { scale: s * 1.1, radius: 0.35 });
for (const [x, z] of [[93, -87], [99, -57], [99, -27], [93, 3], [93, 33], [-36, -96], [-6, -96], [24, -96], [53, 81], [83, 81], [-70, -55], [-70, -63]]) m.prop('bushSet', x, z, { solid: false });

// lamps: round the park and along the whole walk, so the long stretches stay readable
for (const [x, z] of [
  [-21, -54], [39, -45], [54, 12], [45, 45], [-21, 45], [-30, 12], [27, 69], [-15, 69], [-72, 72],
  [-52, 75], [-2, 61], [-24, 48], [-39, 22], [-39, -2], [-40, -20], [-44, -56], [-34, -68], [-14, -73], [2, -77], [36, -73], [46, -76],
  [-62, -8], [-66, 40], [64, 14], [88, 14], [88, 40],
]) m.lamp(x, z);
for (const z of [-30, 2, 18, 44, 68]) m.lamp(-93, z, 'lampStreet');
m.lamp(-91.5, 78, 'lampBroken');
// work lights on the sports fields
for (const [x, z, rot] of [[60, -41, 0], [91, -20, 270], [60, 17, 0], [91, 39, 270]]) m.prop('floodlight', x, z, { rot, scale: 1.3, solid: false });

// route: station -> beach -> lake shore -> Community Centre yard -> forest path -> market
m.route([[-64, 81], [-36, 73], [-12, 66], [10.5, 55], [-14, 42], [-34, 34], [-34.5, 16], [-34, -12], [-37.5, -27], [-37.5, -42], [-37.5, -57], [-31, -67], [-28, -75], [9, -75], [39, -75], [72, -74.5]], 0);
m.gang(-27, 68);   // leaving the station
m.gang(-35, 6);    // the shore path
m.gang(-22, -75);  // mouth of the forest path
m.gang(30, -75);   // before the market
m.gang(75, 6);     // on the way over the fields
m.gang(56, -42);   // behind the fields
m.raid(84, 14, -1, 0);   // from the sports fields
m.raid(-85, 30, 1, 0);   // from Commercial Drive
m.raid(9, -96, 0, 1);    // from the forest
m.raid(36, 80, -1, -0.5); // from the houses

m.zone('beach', 'Trout Lake Beach', 10.5, 54, 5.5, 'plaza', 'Lake at your back, open ground ahead; they charge from all sides.');
m.zone('yard', 'Community Centre Yard', -37.5, -42, 4.5, 'tight', 'A yard with four gates; hold the gates.');
m.zone('fields', 'Sports Fields', 75, 27, 5.5, 'plaza', 'The widest open ground in the park; keep moving.');
m.zone('market', 'Market', 72, -74.5, 4.5, 'tight', 'Last stand among the stalls; opens after the other flags.', true);

// ready-made models: park furniture
for (const [x, z, rot] of [[-24, 45, 0], [42, 60, 90], [30, 75, 0], [-57, 21, 90], [-57, 48, 0], [57, 9, 90], [-68, 6, 0], [66, 46, 0]]) m.prop('picnic', x, z, { rot, scale: 1.4 });
for (const [x, z] of [[-20, 48], [45, 66], [-53, 26], [94, -57]]) m.prop('bbq', x, z, { scale: 1.3 });
m.prop('playground', -69, 36, { scale: 2 });
for (const [x, z] of [[53, -57], [87, -57], [52, -94]]) m.prop('recycling', x, z, { scale: 1.3 });
m.prop('bicycle', 88, -86, { scale: 1.3 });
m.prop('bicycle', -52, -24, { rot: 90, scale: 1.3 });
m.prop('ladder', 58, -74, { scale: 1.3 });

// house fences: a wide gap at every house; broken pieces can be walked through
let fences = 0;
const fence = (x, z, rot = 0) => {
  const broken = ++fences % 5 === 0;
  m.prop(broken ? 'fenceBroken' : 'fence', x, z, { rot, scale: 1.3, height: 1, solid: !broken });
};
for (let hz = -94; hz < 62; hz += 10) for (const dz of [0, 2.6]) fence(96.5, hz + dz, 90); // east row
for (let hx = -28; hx < 48; hx += 10) { fence(hx - 3.6, -96.5); fence(hx + 1, -96.5); }   // north row
for (let x = 59; x < 96; x += 10) { fence(x, 71.5); fence(x + 2.6, 71.5); }               // south houses
for (const z of [76, 83.6, 91.2]) fence(57.5, z, 90);
for (let x = -24; x < 90; x += 20) m.prop('mailbox', x, -95.5, { solid: false });
for (const [x, z] of [[61, 71], [71, 71], [81, 71], [96, -83], [96, -23], [96, 37]]) m.prop('flamingo', x, z, { scale: 1.4, solid: false });
for (const [x, z] of [[65, 71], [96, -73], [96, 7]]) m.prop('gnome', x, z, { scale: 1.6, solid: false });
m.prop('mower', 76, 71, { scale: 1.3 });
for (const [x, z] of [[-90, -82], [-75, -90], [-57, -87], [-90, -63], [-40, -96], [-78, -74]]) m.prop('cedars', x, z, { scale: 1.2 });

// picnic spots in the wide lawns, each with its own lamp, so the long walks pass something lit
for (const [x, z] of [[60, -28], [68, -46], [-73, 10], [-55, 38], [48, 34], [60, 60], [-22, 76]]) {
  m.lamp(x, z);
  m.prop('picnic', x + 2.6, z + 1.2, { rot: 90, scale: 1.4 });
  m.prop('bbq', x - 1.8, z + 2.2, { scale: 1.3 });
  m.prop('recycling', x + 1, z - 2.4, { scale: 1.3 });
}

// the edges of the map (see borders.js)
const rim = borders(m);
rim.woods('north', -105, 105);
rim.woods('west', -105, -42);
rim.town('west', -42, 84, ['house1', 'house2'], 12, 4);
rim.woods('west', 84, 105);
rim.blockade('south', -102, -88, '#4a4d55');
rim.wall('south', -88, -36);
rim.hedge('south', -36, 45);
rim.clutter('south', -30, 45);
rim.fence('south', 45, 105);
rim.fence('east', -105, -8);
rim.blockade('east', -8, 4, '#4a4d55');
rim.fence('east', 4, 105);

rim.lamps('south', -34, 42);
rim.lamps('south', 54, 102);
rim.lamps('east', -99, -12);
rim.lamps('east', 12, 102);

// ---- hedges and barricades: an open park, but one way on at a time ----
const hedge = (x0, z0, x1, z1) => m.fenceLine(x0, z0, x1, z1);
hedge(-105, 63, -73, 63); hedge(-61, 63, -43.5, 63);   // north side of the station forecourt
hedge(-43.5, -21, -43.5, 63);                          // west side of the shore path
hedge(-43.5, 27, -40, 27); hedge(-29, 27, -12, 27);    // across the shore path, down to the water
hedge(-39, 84, 12, 84); hedge(21, 84, 34.5, 84);       // south side of the way to the beach
hedge(34.5, 21, 34.5, 43); hedge(34.5, 55, 34.5, 105); // east of the beach
hedge(-105, -60, -95, -60); hedge(-83, -60, -38, -60); hedge(-25, -60, 9, -60); // in front of the forest
hedge(9, -60, 9, -49.5);                               // down to the north end of the lake
m.fenceLine(12, 84, 12, 102, 'fence'); m.fenceLine(21, 84, 21, 102, 'fence'); m.fenceLine(12, 102, 21, 102, 'fence'); // dead end
m.fenceLine(42, -6, 45, -6, 'fence'); m.fenceLine(57, -6, 82, -6, 'fence'); m.fenceLine(94, -6, 105, -6, 'fence'); // between the two fields

m.barrier('park', -73, 63, -61, 63, { opens: 'beach', slide: [13, 0] });
m.barrier('shore-west', -40, 27, -29, 27, { opens: 'beach', slide: [12, 0] });
m.barrier('forest', -38, -60, -25, -60, { opens: 'yard', slide: [14, 0] });
m.barrier('shore-east', 34.5, 43, 34.5, 55, { opens: 'yard', slide: [0, 13] });
m.barrier('drive-home', -95, -60, -83, -60, { opens: 'market', slide: [13, 0] });
m.barrier('field-west', 45, -6, 57, -6, { group: 'fields', slide: [13, 0] });
m.barrier('field-east', 82, -6, 94, -6, { group: 'fields', slide: [13, 0] });
m.reward('centre-stash', -82, -44);  // dead end behind the Community Centre
m.reward('garden-stash', 16.5, 97);  // dead end south of the beach

// The rest of the open grass would be bare: shrubs and a few trees scattered over it, clear of the walk,
// the flags, the gates and everything already placed. Last, so it can see all of that.
const fromRoute = (x, z) => {
  const { points } = m.paths[0];
  return Math.min(...points.slice(1).map(([bx, bz], i) => {
    const [ax, az] = points[i], dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  }));
};
const near = (r, x, z, pad) => Math.abs(x - r.x) < r.w / 2 + pad && Math.abs(z - r.z) < r.d / 2 + pad;
const open = (x, z) => fromRoute(x, z) > 5
  && !m.flats.some((f) => (f.rx ? ((x - f.x) / (f.rx + 2)) ** 2 + ((z - f.z) / (f.rz + 2)) ** 2 < 1 : near(f, x, z, 2)))
  && !m.props.some((p) => p.w && near({ x: p.cx, z: p.cz, w: p.w, d: p.d }, x, z, 2.5))
  && !m.walls.some((w) => near(w, x, z, 2.5)) && !m.gates.some((g) => near(g, x, z, 5))
  && [...m.zones, ...m.gangs, ...m.raids, ...m.rewards, ...m.lamps].every((q) => Math.hypot(x - q.x, z - q.z) > (q.r ?? 0) + 4)
  && Math.hypot(x - m.spawn[0], z - m.spawn[2]) > 12;
for (let gx = -92; gx <= 92; gx += 8) {
  for (let gz = -92; gz <= 96; gz += 8) {
    const x = gx + (m.rng() - 0.5) * 5, z = gz + (m.rng() - 0.5) * 5, roll = m.rng(), size = 0.7 + m.rng() * 0.5;
    if (roll > 0.75 || !open(x, z)) continue;
    if (roll < 0.17) m.prop(roll < 0.09 ? 'pine' : 'broadleaf', x, z, { scale: size, radius: 0.3 * size });
    else m.prop('bushSet', x, z, { scale: size + 0.2, solid: false });
  }
}

export default m.finish();
