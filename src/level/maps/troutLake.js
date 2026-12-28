// Trout Lake: the lake in the middle of a wide park. Running and circling in the open,
// tight spots among market stalls and on the forest path.
import { createMap } from './builder.js';
import { borders } from './borders.js';

const m = createMap({ id: 'trout-lake', name: 'Trout Lake', spawn: [-44, 0, 54], ground: '#5f8552', seed: 11 });

// lake, shore path, beach and small dock
m.disc(6, -4, 29, 37, '#c9b893');
m.lake(6, -4, 22, 30);
m.flat(-10, 27, 24, 45, '#e3cd92');
m.prop('dock', -3, 23, { scale: 2, solid: false });

// sports fields: the most open part of the map
m.disc(50, -20, 13, 13, '#c4935f');
m.disc(50, 18, 13, 13, '#c4935f');
m.flat(38, -4, 66, 2, '#7ba866');

// north forest path: dense trees on both sides, 3.5 m path
m.narrow(-18, -52, 26, -48);
for (let x = -16; x <= 24; x += 3.4) {
  for (const [z, jitter] of [[-54.6, 1], [-58.5, 2], [-45.6, 1], [-42, 2]]) {
    const tx = x + (m.rng() - 0.5) * jitter, tz = z + (m.rng() - 0.5) * 0.8;
    if (tz > -46 && Math.hypot((tx - 6) / 29, (tz + 4) / 37) < 1) continue;
    if (Math.abs(tx - 14) < 3) continue; // entrance to the path
    m.tree(tx, tz, 0.8 + m.rng() * 0.45);
  }
}
// Saturday market (far corner): 3 m corridors between stall rows
m.flat(28, -66, 61, -33, '#8d8a85');
for (const x of [31, 37, 43, 49, 55]) {
  for (const z0 of [-63, -45]) {
    for (const dz of [1.5, 4.5, 7.5]) m.prop('marketStall', x + 1.5, z0 + dz, { rot: 90, scale: 1.15, height: 1.1 });
  }
}
m.narrow(31, -63, 58, -54);
m.narrow(31, -45, 58, -36);
// Community Centre (facing the yard) and the outdoor rink
m.prop('troutLakeCentre', -46, -28, { rot: 90, scale: 2.3 });
m.flat(-56, -13, -36, 3, '#cfe6f2');
for (const x of [-56, -36.4]) m.box(x, -13, x + 0.4, 3, 0.9, '#d9d6cf', { hidden: true });
[-11, -7, -3, 1].forEach((z, i) => {
  m.prop(`dtlRinkBoards${i % 2 ? 'B' : 'A'}`, -55.8, z, { rot: 90, solid: false });
  m.prop(`dtlRinkBoards${i % 2 ? 'B' : 'A'}`, -36.2, z, { rot: 270, solid: false });
});
m.prop('dtlRinkIceMarkings', -46, -5, { y: 0.06, solid: false });
m.landmark('Community Centre', -46, -28, 14);
m.landmark('Ice Rink', -46, -5, 3);

// Community Centre yard (by the rink): low wall with three gates
m.flat(-32, -36, -18, -19, '#a9a59d');
for (const [x0, z0, x1, z1] of [[-32, -37, -27, -35.5], [-23, -37, -18, -35.5], [-32, -20.5, -27, -19], [-23, -20.5, -18, -19], [-19.5, -35.5, -18, -30], [-19.5, -26, -18, -20.5]]) m.box(x0, z0, x1, z1, 2.2, '#b9a58c', { hidden: true });
// the lantern pillar on the +X end of each piece marks the gates
for (const [x, z, rot] of [[-29.5, -36.25, 0], [-20.5, -36.25, 180], [-29.5, -19.75, 0], [-20.5, -19.75, 180]]) m.prop('dtlWallYardStone5m', x, z, { rot, solid: false });
m.prop('dtlWallYardStone5m5', -18.75, -32.75, { rot: 270, solid: false });
m.prop('dtlWallYardStone5m5', -18.75, -23.25, { rot: 90, solid: false });
// Commercial Drive: a row of shops on the west edge
m.flat(-66, -28, -60, 70, '#4a4d55');
for (let i = 0, z = -24; z < 56; i++, z += 7.2) m.prop(`shop${1 + (i % 3)}`, -67.2, z, { rot: 90, scale: 1.3 });

// SkyTrain: station in the south-west, track and pillars
m.flat(-60, 46, -26, 66, '#8d8a85');
// track: the station on its own pillars, single pillars on both sides
for (const x of [-62.56, -54.76, -46.96, -13.04, -5.24, 2.56]) m.prop('skytrain', x, 62, { scale: 1.3 });
m.prop('skytrainStation', -30, 62, { rot: 180, solid: false });
// what the dad bumps into: three pillars, stair foot, lift
for (const [x, z, hx, hz, h] of [[-39, 62, 1, 1.5, 4], [-30, 62, 1, 1.5, 4], [-21, 62, 1, 1.5, 4], [-25, 54.75, 1.5, 2.75, 1.4], [-34, 55.5, 1.5, 1.5, 4]]) m.colliders.push({ x, y: h / 2, z, hx, hy: h / 2, hz });
m.prop('busStop', -58.5, 20, { rot: 90, scale: 1.3 });
m.prop('skytrainCar', -30, 62, { rot: 90, scale: 1.3, y: 6.7, solid: false });
m.landmark('SkyTrain', -20, 62, 16);
m.prop('marketStalls', 33, -29, { height: 1.1 });

// houses (facades south, where the locked camera sees them) and park trees
let houses = 0;
const house = (x, z) => m.prop(`house${1 + (houses++ % 2)}`, x, z, { scale: 0.8 });
for (let z = -63; z < 40; z += 10) house(65.5, z);
for (let x = -19; x < 56; x += 10) house(x, -67.6);
for (let x = 37; x < 68; x += 10) { house(x, 49); house(x, 63); }
for (const [i, [x, z, s]] of [[-22, -6, 1.1], [34, 34, 1.2], [30, 38, 0.9], [-14, 52, 1], [12, 56, 1.1], [-22, 40, 1], [-33, 8, 1], [28, 56, 1], [-6, 56, 0.9], [56, 36, 1], [-24, 0, 0.8], [-31, 24, 1.1], [-20, 16, 0.9]].entries()) m.prop(i % 2 ? 'broadleaf' : 'pine', x, z, { scale: s * 1.1, radius: 0.35 });
for (const [x, z] of [[-14, -36], [26, -30], [36, 8], [30, 30], [-14, 30], [-20, 8], [18, 46], [-10, 46], [-48, 48], [-62, -20], [-62, 12], [-62, 45], [-30, -44]]) m.lamp(x, z, x === -62 ? 'lampStreet' : undefined);
m.lamp(-59, 52, 'lampBroken');
// market lights: a string of bulbs on the corridor side of each stall row
for (const x of [31, 37, 43, 49, 55]) for (const z of [-58.5, -40.5]) m.prop('lampMarket', x + 3.6, z, { rot: 90, scale: 1.7, solid: false });

// route: station -> beach -> lake shore -> Community Centre yard -> forest path -> market
// (width 0: the route is only for the hazards and the map, nothing is painted on the grass)
m.route([[-44, 53], [-24, 49], [-8, 44], [7, 37], [-10, 26], [-23, 23], [-23, 10], [-22, -8], [-14, -28], [-25, -28], [-25, -38], [-21, -44], [-19, -50], [6, -50], [26, -50], [45.5, -50]], 0);
m.gang(-18, 45);
m.gang(-28, 4);
m.gang(4, -50);
m.gang(50, -2);  // on the way over the fields
m.raid(56, 10, -1, 0);   // from the sports fields
m.raid(-57, 20, 1, 0);   // from Commercial Drive
m.raid(6, -64, 0, 1);    // from the forest
m.raid(24, 54, -1, -0.5); // from the houses

m.zone('beach', 'Trout Lake Beach', 7, 37, 5.5, 'plaza', 'Lake at your back, open ground ahead; they charge from all sides.');
m.zone('yard', 'Community Centre Yard', -25, -28, 4, 'tight', 'A yard with three gates; hold the gates.');
m.zone('market', 'Market', 45.5, -50, 4, 'tight', 'Last stand among the stalls; opens after the other two flags.', true);
// ready-made models: park, market and houses
for (const [name, z] of [['sedan', -10], ['wagon', 18], ['hatchback', 40]]) m.prop(name, -61.4, z, { height: 1.4 }); // parked on Commercial Drive
for (const [x, z] of [[62, -58], [68, -38], [68, -18], [62, 2], [62, 22], [-24, -63], [-4, -63], [16, -63], [35, 54], [55, 54], [-42, -22], [-42, -34]]) m.prop('bushSet', x, z, { solid: false });
m.prop('minivan', -49, 55, { rot: 90, scale: 1.2 });
m.prop('parkSign', -36, 44, { scale: 1.6 });
m.prop('playground', -46, 24, { scale: 2 });
for (const [x, z, rot] of [[-16, 30, 0], [28, 40, 90], [20, 50, 0], [-38, 14, 90], [-38, 32, 0], [38, 6, 90]]) m.prop('picnic', x, z, { rot, scale: 1.4 });
for (const [x, z] of [[-13, 32], [30, 44], [-35, 17], [63, -38]]) m.prop('bbq', x, z, { scale: 1.3 });
for (const [x, z] of [[30, -34], [59, -34], [29, -65], [-41, 47]]) m.prop('recycling', x, z, { scale: 1.3 });
for (const [x, z, rot] of [[59, -60, 0], [-33, -17, 90], [-30, 47, 90]]) m.prop('bicycle', x, z, { rot, scale: 1.3 });
m.prop('ladder', 34.5, -50, { scale: 1.3 });
// house fences: a wide gap at every house; broken pieces can be walked through.
// Low (does not block shots); .5 coordinates so the dinosaur grid counts them too.
let fences = 0;
const fence = (x, z, rot = 0) => {
  const broken = ++fences % 5 === 0;
  m.prop(broken ? 'fenceBroken' : 'fence', x, z, { rot, scale: 1.3, height: 1, solid: !broken });
};
for (let hz = -63; hz < 40; hz += 10) for (const dz of [0, 2.6]) fence(61.5, hz + dz, 90); // east row
for (let hx = -19; hx < 26; hx += 10) { fence(hx - 3.6, -61.5); fence(hx + 1, -61.5); }    // north row
for (let x = 35; x < 66; x += 10) { fence(x, 45.5); fence(x + 2.6, 45.5); }               // south houses
for (const z of [50, 57.6, 65.2]) fence(33.5, z, 90);
for (let x = -15; x < 58; x += 20) m.prop('mailbox', x, -60.5, { solid: false });
for (const [x, z] of [[37, 45], [47, 45], [57, 45], [61, -55], [61, -15], [61, 25]]) m.prop('flamingo', x, z, { scale: 1.4, solid: false });
for (const [x, z] of [[41, 45], [61, -45], [61, 5]]) m.prop('gnome', x, z, { scale: 1.6, solid: false });
m.prop('mower', 52, 45, { scale: 1.3 });
for (const [x, z] of [[-60, -55], [-50, -60], [-38, -58], [-60, -42], [-27, -64]]) m.prop('cedars', x, z, { scale: 1.2 });

m.treeModels = 'dtlTreesTroutLake';
m.layer('dtlKerbsTroutLake');
m.layer('dtlRoadMarksTroutLake');
// work lights on the sports fields and more park lamps
for (const [x, z, rot] of [[39, -28, 0], [61, -12, 270], [39, 10, 0], [61, 26, 270]]) m.prop('floodlight', x, z, { rot, scale: 1.3, solid: false });
for (const [x, z] of [[-42, 12], [-12, -38], [2, 42], [-34, 40]]) m.lamp(x, z);

// the edges of the map (see borders.js)
const rim = borders(m);
// north: the forest behind the last houses; west: woods above Commercial Drive
rim.woods('north', -70, 70);
rim.woods('west', -70, -28);
rim.town('west', -28, 56, ['house1', 'house2'], 12, 4);
rim.woods('west', 56, 70);
// south: the drive is barricaded, the station has a yard wall, then garden fences
rim.blockade('south', -68, -59, '#4a4d55');
rim.wall('south', -59, -24);
rim.hedge('south', -24, 30);
rim.clutter('south', -20, 30);
rim.fence('south', 30, 70);
// east: back fences of the houses
rim.fence('east', -70, -5);
rim.blockade('east', -5, 3, '#4a4d55');
rim.fence('east', 3, 70);

rim.lamps('south', -22, 28);
rim.lamps('south', 36, 68);
rim.lamps('east', -66, -8);
rim.lamps('east', 8, 68);

// ---- hedges and barricades: an open park, but one way on at a time ----
// The beach first. It opens the lake shore (short, with a gang) and the park gate (long, by the playground).
// The yard opens the forest path and the way back east over the fields. The market opens a short way home.
// The paintings of this map stay true: only hedges, fences and barricades were added.
const hedge = (x0, z0, x1, z1) => m.fenceLine(x0, z0, x1, z1);
hedge(-70, 42, -49, 42); hedge(-39, 42, -29, 42); // north side of the station forecourt
hedge(-29, -14, -29, 42);                         // west side of the shore path
hedge(-29, 18, -26, 18); hedge(-20, 18, -8, 18);  // across the shore path, down to the water
hedge(-26, 56, 8, 56); hedge(14, 56, 23, 56);     // south side of the way to the beach
hedge(23, 14, 23, 28); hedge(23, 38, 23, 70);     // east of the beach
hedge(-70, -40, -63, -40); hedge(-53, -40, -25, -40); hedge(-16, -40, 6, -40); // in front of the forest
hedge(6, -40, 6, -33);                            // down to the north end of the lake
m.fenceLine(8, 56, 8, 68, 'fence'); m.fenceLine(14, 56, 14, 68, 'fence'); m.fenceLine(8, 68, 14, 68, 'fence'); // dead end
m.fenceLine(28, -4, 30, -4, 'fence'); m.fenceLine(39, -4, 55, -4, 'fence'); m.fenceLine(64, -4, 70, -4, 'fence'); // between the two fields

const barricades = (x0, z0, x1, z1) => { // a row of barricades over a gap
  const alongX = z0 === z1, length = alongX ? x1 - x0 : z1 - z0, n = Math.round(length / 3);
  return Array.from({ length: n }, (_, k) => ({
    name: 'dtlBorderBarricade', rot: alongX ? 0 : 90, scale: length / n / 3,
    x: alongX ? x0 + (length * (k + 0.5)) / n : x0, z: alongX ? z0 : z0 + (length * (k + 0.5)) / n,
  }));
};
const gate = (id, x0, z0, x1, z1, options) => {
  const alongX = z0 === z1;
  m.gate(id, alongX ? x0 : x0 - 0.75, alongX ? z0 - 0.75 : z0, alongX ? x1 : x1 + 0.75, alongX ? z1 + 0.75 : z1,
    { ...options, models: barricades(x0, z0, x1, z1) });
};
gate('park', -49, 42, -39, 42, { opens: 'beach', slide: [11, 0] }); // wide: the stampede comes through here
gate('shore-west', -26, 18, -20, 18, { opens: 'beach', slide: [7, 0] });
gate('forest', -25, -40, -16, -40, { opens: 'yard', slide: [10, 0] });
gate('shore-east', 23, 28, 23, 38, { opens: 'yard', slide: [0, 11] });
gate('drive-home', -63, -40, -53, -40, { opens: 'market', slide: [11, 0] });
gate('field-west', 30, -4, 39, -4, { group: 'fields', slide: [10, 0] });
gate('field-east', 55, -4, 64, -4, { group: 'fields', slide: [10, 0] });
m.reward('centre-stash', -59, -36);     // dead end behind the Community Centre
m.reward('garden-stash', 11, 65);       // dead end south of the beach

export default m.finish();
