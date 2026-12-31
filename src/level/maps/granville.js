// Granville Island: the public market, painted sheds, the silos, the marina docks, under the bridge.
// PLAN (layout only): the route, the flags, the gates and the walkable ground.
import { createMap } from './builder.js';
import { borders } from './borders.js';
import { dungeon } from './dungeon.js';

const m = createMap({ id: 'granville', name: 'Granville Island', spawn: [-48, 0, 62], ground: '#72706b', seed: 61 });

m.zone('kids', 'Kids Market', -46, 14, 4.5, 'plaza', 'The square by the causeway.');
m.zone('courtyard', 'Market Courtyard', -19, 14, 5, 'plaza', 'In front of the market doors.');
m.zone('dock', 'Market Waterfront', -19, -40, 3.2, 'tight', 'A boardwalk between the hall and the water.');
m.zone('marina', 'Marina Docks', 18, -62, 3.2, 'tight', 'The end of the piers; two narrow ways in.');
m.zone('park', 'Ron Basford Park', 50, 8, 5, 'plaza', 'Last stand in the park under the bridge.', true);

m.landmark('Kids Market', -52, 8, 8);
m.landmark('Public Market', -19, -14, 12);
m.landmark('Ocean Concrete Silos', 30, -6, 16);
m.landmark('Marina', 18, -66, 4);
m.landmark('Granville Bridge', 9, 18, 18);

// the order: Kids Market, courtyard, waterfront, marina, park
m.barrier('anderson', -36, 24, -36, 32, { opens: 'kids', slide: [0, 8] });
m.barrier('market-west', -34, -8, -28, -8, { opens: 'courtyard', slide: [6, 0] });
m.barrier('market-east', -8, -8, -2, -8, { opens: 'courtyard', slide: [6, 0] });
m.barrier('net-loft', 4, -2, 4, 4, { opens: 'courtyard', slide: [0, 6] });
m.barrier('boardwalk', 4, -44, 4, -36, { opens: 'dock', slide: [0, 8] });
m.barrier('park-south', 40, 24, 40, 32, { opens: 'marina', slide: [0, 8] });
m.barrier('park-north', 40, -12, 46, -12, { opens: 'marina', slide: [6, 0] });

m.reward('silo-stash', 31, -7, 2);
m.reward('west-stash', -55, -40);

m.gang(-19, 28);  // on Anderson Street
m.gang(-5, -20);  // beside the market hall
m.gang(26, 2);    // in the silo yard
m.gang(10, -52);  // on the piers

m.raid(-48, 66, 0, -1);
m.raid(-56, -40, 1, 0);
m.raid(36, 28, -1, 0);
m.raid(43, -34, 0, 1);
m.raid(10, -46, 0, 1);

m.route([[-48, 62], [-48, 28], [-46, 14], [-46, 28], [-19, 28], [-19, 14], [-31, 4], [-31, -40], [-19, -40], [10, -40], [10, -62], [18, -62], [26, -62], [26, -40], [43, -40], [43, -10], [50, 8]], 0);

// ---- scenery ----
// Footprints the filler must keep free. The sheds, silos and so on are boxes and shapes, which dungeon()
// does not see, so they are listed as props until it has run.
const reserved = [];
const reserve = (x0, z0, x1, z1) => {
  const r = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 };
  reserved.push(r);
  m.props.push(r);
};
const deco = (x0, z0, x1, z1, h, color, y = 0) => m.box(x0, z0, x1, z1, h, color, { y, ghost: true });
const post = (x, z, r, h, color, y = 0) => m.shape('cylinder', x, z, [r, r, h], color, { y });

// A corrugated shed: walls, a stepped ridge roof running east-west and pale ribs on it.
function shed(x0, z0, x1, z1, h, wall, roof) {
  m.box(x0, z0, x1, z1, h, wall);
  const zc = (z0 + z1) / 2, half = (z1 - z0) / 2;
  deco(x0 - 0.1, zc - half * 0.7, x1 + 0.1, zc + half * 0.7, 0.45, roof, h + 0.25);
  deco(x0 - 0.15, zc - half * 0.35, x1 + 0.15, zc + half * 0.35, 0.45, roof, h + 0.7);
  for (let x = x0 + 1; x < x1 - 0.5; x += 1.6) {
    deco(x, z0 + 0.1, x + 0.25, z1 - 0.1, 0.1, '#c9ccd0', h + 0.25);
    deco(x, zc - half * 0.7, x + 0.25, zc + half * 0.7, 0.1, '#c9ccd0', h + 0.7);
  }
}
// doors and awnings on a south face (z) and on an east face (x)
const southDoor = (x, z, color) => {
  deco(x - 0.9, z, x + 0.9, z + 0.08, 2.2, '#ffcf7a');
  deco(x - 1.4, z, x + 1.4, z + 0.7, 0.14, color, 2.35);
};
const eastDoor = (x, z, color) => {
  deco(x, z - 0.9, x + 0.08, z + 0.9, 2.2, '#ffcf7a');
  deco(x, z - 1.4, x + 0.7, z + 1.4, 0.14, color, 2.35);
};

// the Public Market: a row of painted sheds between the two lanes
shed(-25.5, -33, -9.4, -25.5, 2.3, '#4f7d5a', '#3d6247');
shed(-25.2, -25.5, -9, -15.5, 2.7, '#3f6f8f', '#30566f');
shed(-25.5, -15.5, -9.4, -6, 2.4, '#d2a23a', '#a87f28');
shed(-25.4, -6, -9, 3.2, 2.8, '#a8432f', '#843322');
reserve(-28, -36, -8, 4);
for (const [x, color] of [[-23.5, '#e0d8c8'], [-18, '#2f7a8a'], [-12.5, '#e0d8c8']]) southDoor(x, 3.2, color);
for (const [z, x, color] of [[-30, -9.4, '#d2a23a'], [-20.5, -9, '#e0d8c8'], [-11, -9.4, '#a8432f'], [-1.5, -9, '#e0d8c8']]) eastDoor(x, z, color);
for (const x of [-22, -14]) m.prop('lampMarket', x, 4.6, { solid: false });

// Kids Market: a yellow house with a red roof and a little tower, north-west of its square
shed(-55.5, -4, -40, 4.6, 4.2, '#e0b640', '#b5402f');
post(-53.5, 3.6, 1.6, 6.6, '#3f6f8f');
m.shape('cone', -53.5, 3.6, [2, 2.4, 12], '#b5402f', { y: 6.6 });
deco(-55, 2.5, -52, 4.5, 6.2, '#3f6f8f'); // inside the tower: opens the see-through hole behind it
for (const [x, color] of [[-50, '#2f7a8a'], [-44, '#a8432f']]) southDoor(x, 4.6, color);
reserve(-57, -5, -39, 6);
m.prop('playground', -52.6, 9);
m.prop('picnic', -38, 9);
m.prop('picnic', -53, 20);
for (const [x, z, color] of [[-39, 19, '#d24b3a'], [-38.2, 20.4, '#3f8fd0'], [-39.6, 21.2, '#e0b640']]) { // balloons on sticks
  post(x, z, 0.04, 1.7, '#d8d8d8');
  m.shape('dome', x, z, [0.42], color, { y: 1.7 });
}

// Market Courtyard: stalls before the doors and down the west side, low things on the south edge
for (const x of [-25, -15]) m.prop('marketStall', x, 6.2, { height: 1.1 });
m.prop('marketStall', -28.6, 19, { rot: 90, height: 1.1 });
m.prop('foodCart', -10, 17, { rot: 90, height: 1.4 });
m.prop('crates', -10, 7, { height: 1.1 });
for (const x of [-27, -13]) m.prop('picnic', x, 22.8);

// Anderson Street: cars left at the kerb
for (const [name, x, z] of [['sedan', -30, 25.2], ['wagon', 6, 30.6], ['hatchback', 33, 25.2]]) m.prop(name, x, z, { rot: 90, height: 1.4 });
for (const [x, z] of [[-33, 30.8], [-8, 30.8], [22, 25]]) m.prop('crates', x, z, { height: 1.1 });

// the lanes beside the hall: clutter on the outer side only
for (const [x, z] of [[-33.2, -2], [-33.2, -24]]) m.prop('crates', x, z, { rot: 90, height: 1.1 });
for (const [x, z] of [[-33.4, 12], [-2.6, 14], [-2.6, -27]]) m.prop('recycling', x, z, { scale: 1.3 });
m.prop('bicycle', -2.6, -15, { scale: 1.3, solid: false });

// Net Loft: a small blue shed north of its lane
shed(-0.8, -10, 4.6, -3.4, 3.2, '#3f6f8f', '#30566f');
reserve(-1.5, -11, 5.5, -3);

// Ocean Concrete: four painted silos north of the yard, each one a giant in its own colours
[[13, '#3f7fbf', '#e0b640'], [20, '#d9674a', '#3d8a66'], [27, '#e0b640', '#8a4f9e'], [34, '#3d8a66', '#d9674a']].forEach(([x, body, legs], i) => {
  const z = -14.5, r = 3;
  m.shape('cylinder', x, z, [r, r, 11], body, { solidRadius: r });
  post(x, z, r + 0.04, 3.2, legs);
  post(x, z, r + 0.05, 0.45, '#2b2f38', 3.2);
  post(x, z, r + 0.04, 2.8, '#e8c9a0', 7.4);
  m.shape('cone', x, z, [r + 0.25, 1.4, 24], i % 2 ? '#8d9096' : '#b5402f', { y: 11 });
  for (const dx of [-0.8, 0.8]) deco(x + dx - 0.25, z + r - 0.1, x + dx + 0.25, z + r + 0.1, 0.5, '#20232a', 8.9);
  deco(x - 0.8, z + r - 0.1, x + 0.8, z + r + 0.1, 0.25, '#7a3328', 8);
  deco(x - 1.9, z - 1.9, x + 1.9, z + 1.9, 10.4, body); // inside the silo: opens the see-through hole
  reserve(x - 3.5, z - 3.5, x + 3.5, z + 3.5);
});
deco(13, -15, 34, -14, 0.5, '#6f7278', 12.6); // conveyor over the tops
for (const x of [16.5, 30.5]) deco(x - 0.2, -14.7, x + 0.2, -14.3, 1.7, '#6f7278', 11);
// the yard: gravel piles and a parked mixer truck
for (const [x, z, r] of [[14, 9.5, 1.6], [16.6, 10.4, 1.1], [32.4, 10, 1.4]]) m.shape('cone', x, z, [r, r * 0.9, 10], '#8f8a7e', { solidRadius: r * 0.8 });
m.box(13, -8.6, 18, -6.4, 1, '#3a3d45');
deco(16.3, -8.6, 18, -6.4, 1.3, '#d9674a', 1);
post(14.6, -7.5, 1.05, 1.5, '#d8d8d8', 1);
m.shape('cone', 14.6, -7.5, [1.05, 0.8, 16], '#d9674a', { y: 2.5 });
m.prop('barrier', 32, 4, { rot: 90 });
m.prop('excavator', 13.8, 1.5, { rot: 180, height: 1.4 });

// Granville Bridge: a high deck north-south, pillars off every walkway. It stands a little west of x 9:
// seen from the camera it then covers ground west of x 3, clear of the two barricades at x 4.
for (let z = -70; z < 70; z += 20) {
  for (const x of [3.5, 8.15]) deco(x, z, x + 0.35, z + 20, 0.6, '#6f827c', 9.2); // girders
  for (let q = z + 2; q < z + 20; q += 5) deco(3.85, q, 8.15, q + 0.3, 0.25, '#4d5a57', 9.3); // cross beams
}
for (const z of [-68.5, -54, -24, -12, 14, 40, 58]) m.prop('skytrain', 5, z, { scale: 1.7 });

// waterfront: railing on the water side, benches, planters
for (const [from, to] of [[-56, 5], [13, 23], [29, 46]]) m.fenceLine(from, -44.5, to, -44.5, 'fence');
for (const x of [-48, -37, -8, 36]) m.prop('picnic', x, -37.2);
for (const x of [-27, 1]) m.prop('crates', x, -37, { height: 1.1 });
m.prop('foodCart', -55, -37.4, { height: 1.4 });
// the causeway over the water, and the park's sea edge
for (const x of [-52.5, -43.5]) m.fenceLine(x, 46, x, 68, 'fence');
m.fenceLine(62.5, -6, 62.5, 22, 'fence');

// marina: bollards, finger floats and boats, all in the water
for (let z = -56; z <= -46; z += 5) for (const x of [7.8, 12.2, 23.8, 28.2]) post(x, z, 0.16, 0.6, '#3a3d45');
for (let x = 9; x <= 27; x += 4.5) post(x, -66.2, 0.16, 0.6, '#3a3d45');
for (const z of [-48.5, -54.5]) for (const x of [14.35, 21.65]) m.prop('dock', x, z, { rot: 90, solid: false });
for (const [x, z, rot] of [[17.8, -46.8, 0], [18.2, -53, 0], [2, -50, 0], [2.5, -60, 0], [32, -50, 0], [36, -58, 0], [33, -66, 90], [13, -68.8, 90], [23, -68.8, 90], [-30, -52, 90], [-48, -55, 90]]) m.prop('sailboat', x, z, { rot, solid: false });
for (const [x, z, rot] of [[14.5, -51.5, 90], [21.5, -46, 90], [21.5, -51.5, 90], [31, -57, 0], [-12, -48, 90], [-41, -48, 90]]) m.prop('rowboat', x, z, { rot, solid: false });

// Ron Basford Park: open grass, two tables, trees behind it
for (const [x, z] of [[55.8, 14.5], [55.8, 1.6]]) m.prop('picnic', x, z);
for (const [x, z] of [[36.5, 8], [37, 18], [48, -9.5], [55, -10], [61, -9]]) m.prop('dtlTreeParkA', x, z, { solid: false });
for (const [x, z] of [[47, 23.2], [53, 23.4], [59, 23.2]]) m.prop('bushSet', x, z, { solid: false });
for (const [x, z] of [[49, -7.2], [58, -7.2]]) m.prop('bushSet', x, z, { solid: false });
m.prop('parkSign', 51, -8.5, { solid: false });

// the dads' minivan, parked just behind the spawn
m.prop('minivan', -48, 65.6, { rot: 90, scale: 1.2 });

// ---- ground ----
for (const [x0, z0, x1, z1] of [[-140, -140, 140, -70], [-140, 70, 140, 140], [-140, -70, -70, 70], [70, -70, 140, 70]]) m.flat(x0, z0, x1, z1, '#2f6f99'); // water beyond the boundary
m.flat(-52, 30, -44, 70, '#43464e'); // causeway
m.flat(-54, 24, 40, 32, '#43464e'); // Anderson Street
m.flat(40, -36, 46, 32, '#43464e'); // Johnston Street
m.flat(-56, 6, -36, 24, '#b7b2a8'); // Kids Market square
m.flat(-30, 4, -8, 24, '#c9c3b6'); // courtyard
m.flat(-34, -36, -28, 24, '#8d8a85'); // lanes beside the hall
m.flat(-8, -36, -2, 24, '#8d8a85');
m.flat(-2, -2, 12, 4, '#a9a59d'); // Net Loft lane
m.flat(12, -10, 34, 12, '#8d8a85'); // silo yard
m.flat(18, 12, 24, 24, '#8d8a85');
m.flat(-56, -44, 46, -36, '#9a7650'); // boardwalk
for (const [x0, z0, x1, z1] of [[8, -64, 12, -44], [24, -64, 28, -44], [8, -66, 28, -58]]) m.flat(x0, z0, x1, z1, '#9a7650'); // piers
m.flat(46, -6, 62, 22, '#7ba866'); // the park
m.disc(50, 8, 4.5, 4.5, '#c9b893');

// ---- night lamps: along the route, at every flag, round the park ----
for (const [x, z] of [[-51.6, 58], [-44.4, 50], [-51.6, 42], [-44.4, 34]]) m.lamp(x, z);
for (const [x, z] of [[-40, 31.6], [-26, 24.4], [-12, 31.6], [3, 24.4], [16, 31.6], [30, 31.6]]) m.lamp(x, z, 'lampStreet');
for (const [x, z] of [[-54, 16], [-40.5, 7], [-41, 23], [-29.4, 9], [-8.6, 23], [-8.6, 9], [-22, 23.6]]) m.lamp(x, z, 'lampGastown');
for (const [x, z] of [[-33.6, 3], [-33.6, -14], [-33.6, -32], [-2.4, -6], [-2.4, -33], [1, 3.6], [11, -1.6], [18.4, 18], [13, 11], [33, -9]]) m.lamp(x, z);
for (const x of [-52, -40, -26, -12, -1, 17, 32, 43]) m.lamp(x, -43.4, 'lampGastown');
for (const [x, z] of [[8.4, -47], [11.6, -56], [24.4, -56], [27.6, -47], [8.4, -65.4], [27.6, -65.4], [15, -58.4], [22, -58.4]]) m.lamp(x, z);
for (const [x, z] of [[40.4, -26], [45.6, -16], [40.4, -3], [40.4, 19], [45.6, 30], [50, -5.4], [61, -2], [61, 18], [50, 21.4]]) m.lamp(x, z);

// the causeway ends at the edge of the map; everywhere else the water is the edge
borders(m).blockade('south', -52, -44, '#43464e');

export const GROUND = {
  open: [
    [-52, -44, 30, 70],   // the causeway, up to the barricade
    [-54, 40, 24, 32],    // Anderson Street
    [-56, -36, 6, 24],    // Kids Market square
    [-30, -8, 4, 24],     // market courtyard
    [-34, -28, -36, 24],  // lane west of the market hall
    [-8, -2, -36, 24],    // lane east of the market hall
    [-56, 46, -44, -36],  // boardwalk along False Creek
    [-2, 12, -2, 4],      // Net Loft lane
    [12, 34, -10, 12],    // silo yard
    [18, 24, 12, 24],     // to Anderson Street
    [8, 12, -64, -44],    // west pier
    [24, 28, -64, -44],   // east pier
    [8, 28, -66, -58],    // the floating walk at the end
    [40, 46, -36, 32],    // Johnston Street
    [40, 62, -6, 22],     // Ron Basford Park
  ],
  // the island ends here; everything outside that nobody walks on is False Creek
  sea: (x, z) => x < -58 || x > 63 || z < -44 || z > 46,
};
// low sheds and shops fill the blocks
dungeon(m, {
  ...GROUND,
  noWall: [[-28, -8, -36, 4]], // the market hall is its own wall
  buildings: [
    { name: 'shop1', scale: 0.9, clear: 3 },
    { name: 'shop2', scale: 0.9, clear: 3 },
    { name: 'shop3', scale: 0.9, clear: 3 },
    { name: 'shop3', scale: 0.7, clear: 2 },
  ],
});
for (const r of reserved) m.props.splice(m.props.indexOf(r), 1);

export default m.finish();
