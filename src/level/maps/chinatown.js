// Chinatown (first version): Millennium Gate, back alley, Keefer night market,
// memorial plaza and Sun Yat-Sen Garden for the boss. The real street grid is simplified.
import { createMap } from './builder.js';
import { borders } from './borders.js';

const m = createMap({ id: 'chinatown', name: 'Chinatown', spawn: [-38, 0, 56], ground: '#6f6a66', seed: 41 });
m.lampModel = 'lampDragon';

// Large models you can walk into: colliders come from their footprint at 0.4-1.6 m height.
function landmarkProp(name, x, z, rects, rot = 0) {
  m.prop(name, x, z, { rot, solid: false });
  const c = Math.round(Math.cos((rot * Math.PI) / 180)), s = Math.round(Math.sin((rot * Math.PI) / 180));
  for (const [x0, z0, x1, z1] of rects) {
    const px = (x0 + x1) / 2, pz = (z0 + z1) / 2;
    const w = (x1 - x0) / 2, d = (z1 - z0) / 2;
    m.colliders.push({ x: x + px * c + pz * s, y: 1.5, z: z + pz * c - px * s, hx: s ? d : w, hy: 1.5, hz: s ? w : d });
  }
}

// streets
m.flat(-70, -5, 70, 7, '#3f424a');     // Pender
m.flat(-70, 31, 70, 43, '#3f424a');    // Keefer
m.flat(-42, -70, -34, 70, '#383b42');  // Carrall
m.flat(40, -70, 48, 70, '#383b42');    // Columbia

// 1) Millennium Gate over Pender, a stone lion on each side
landmarkProp('gate', -28, 1, [[-9.5, -0.5, -8.5, 0.5], [-5, -0.5, -4, 2], [4, -0.5, 5, 2], [8.5, -0.5, 9.5, 0.5]], 90);
m.prop('lionL', -24, -4, { rot: 90 });
m.prop('lionR', -24, 6, { rot: 90 });
m.landmark('Millennium Gate', -28, 1, 14);

// Sam Kee: one of the thinnest buildings in the world
m.prop('samKee', -52, 9);
m.landmark('Sam Kee Building', -52, 9, 13);

// 5) Sun Yat-Sen Garden (boss arena); entrance in the south wall, right of the moon gate
m.flat(-30, -46, 2, -14, '#b4ada0');
landmarkProp('gardenArena', -14, -30, [
  [-16, -16.5, 16, -15.5], [-16.5, -16, -16, 16], [16, -16, 16.5, 16], [-16, -15.5, -15.5, 16.5], [-9.5, -15.5, -8.5, -14], [1, -15.5, 3.5, -13], [15.5, -15.5, 16, 16.5],
  [-15, -14.5, -13, -14], [-6, -13.5, -5.5, -5.5], [-4.5, -13.5, -4, -5.5], [-7, -13, -6, -12], [-5, -13, -4.5, -6], [-3.5, -13, -2.5, -12], [0, -13, 1, -12],
  [5.5, -13, 11.5, -8], [-5.5, -12.5, -5, -6], [2, -12.5, 3, -12], [-9, -11.5, -8, -10.5], [4.5, -11, 5.5, -9], [-13, -10.5, -12.5, -10], [-12, -10.5, -11.5, -9.5],
  [-14, -10, -13.5, -9.5], [-15, -9.5, -14, -9], [-13.5, -9.5, -12.5, -8.5], [-10, -9, -8.5, -8.5], [-9.5, -8.5, -8.5, -7.5], [-8.5, -8, -7.5, -6.5],
  [-7, -7.5, -6, -6.5], [3, -7.5, 4, -6.5], [1.5, -7, 3, -6], [-3.5, -6.5, -2.5, -5.5], [-1.5, -6.5, -0.5, -5.5], [-11, -6, -10, -5], [10.5, -6, 11.5, -5],
  [-14.5, -5.5, -12.5, -3], [-12.5, -4, -11.5, -2.5], [13.5, -3.5, 15, -3], [-13.5, -3, -12.5, -2.5], [12, -3, 13, -2.5], [14.5, -3, 15.5, -2], [11.5, -2.5, 12.5, -2],
  [13, -2.5, 14, -1.5], [-15.5, 3.5, -14, 4], [13, 5, 15, 7], [-12.5, 8.5, -11.5, 9.5], [11.5, 8.5, 12.5, 9.5], [-15, 10, -13, 12],
  [-15.5, 15.5, -5, 16.5], [-3, 15.5, 4, 16.5], [9, 15.5, 15.5, 16.5], [-11.5, 16.5, -9.5, 17.5], [-9, 16.5, -7.5, 18], [-0.5, 16.5, 1, 18], [1.5, 16.5, 3, 17.5],
]);
m.landmark('Sun Yat-Sen Garden', -14, -40, 12);

// 2) back alley: balcony buildings on both sides, 4 m apart
const BUILD = ['balconyA', 'balconyB', 'balconyC'];
let n = 0;
const building = (x, z, rot = 0) => m.prop(BUILD[n++ % 3], x, z, { rot, height: 6 });
for (const z of [-10.5, -16.7, -22.9, -29.1, -35.3]) building(7, z, 90);
// east side stays low: a tall row there would hide the whole alley from the locked camera
m.box(16, -38, 16.7, -7, 1.2, '#8d4a35', { hidden: true });
['A', 'C', 'B', 'A', 'C'].forEach((k, i) => m.prop(`dtlWallAlleyBrick${k}`, 16.35, -34.9 + i * 6.2, { rot: 90, solid: false }));
for (const [x, z] of [[20, -11], [22, -24], [20, -36]]) m.prop('bambooRock', x, z);
for (const [x, z] of [[19, -18], [21, -31]]) m.prop('bushSet', x, z, { solid: false });
m.narrow(12, -38, 16, -7);
for (const z of [-14, -33]) m.prop('fireEscape', 12.1, z, { rot: 90, solid: false });
m.prop('utilityPole', 16.6, -40, { solid: false });
m.prop('recycling', 12.6, -20, { scale: 1.3 });
m.prop('crates', 15, -26, { rot: 90, solid: false });

// north of Pender and the map edges (facades face south and east, where the camera sees them)
for (const x of [29.5, 35.7, 52, 58.2, 64.4]) building(x, -10);
for (let x = -62; x < 68; x += 6.2) if (x < -45 || x > -31) building(x, -60); // north edge
for (const z of [-48, -41.8, -35.6, -29.4, -23.2, -17, 19, 25.2, 47, 53.2]) building(-59, z, 90); // west edge
for (const z of [-48, -41.8, -35.6, -29.4, -23.2]) building(62, z, 270);

// shops and neon signs facing Keefer
const SHOPS = ['shopProduce', 'shopBBQ', 'shopRestaurant'];
[-20, -12, -4, 4, 12].forEach((x, i) => m.prop(SHOPS[i % 3], x, 28));
['neonDragon', 'neonNoodle', 'neonHerbal', 'neonArcade'].forEach((name, i) => m.prop(name, -16 + i * 8, 30.7, { rot: 270, y: 2.4, solid: false }));
for (const x of [32, 52, 60]) m.prop(SHOPS[x % 3], x, 27);

// 3) night market: narrow lane between shops and stalls, lantern strings above
for (let x = -17; x <= 13; x += 3.4) m.prop('marketStall', x, 36.5, { height: 1.1 });
m.narrow(-18, 31, 14, 35);
for (let x = -20; x <= 20; x += 8) m.prop('lanternString', x, 35.5, { rot: 90, solid: false });
m.prop('foodCart', 17, 41, { height: 1.4 });
m.prop('foodCart', -24, 33, { rot: 90, height: 1.4 });
for (const [x, z] of [[-22, 39], [15.5, 30], [26, 41]]) m.prop('crates', x, z, { height: 1.1 });

// 4) memorial plaza (corner of Keefer and Columbia)
m.disc(57, 54, 13, 13, '#b7b2a8');
landmarkProp('memorial', 57, 52, [
  [-3.5, -4.5, -1, -3.5], [1, -4.5, 3.5, -3.5], [-4, -4, -3.5, 0], [3.5, -4, 4, 0], [-4.5, -3.5, -4, -1], [4, -3.5, 4.5, -1], [-3.5, -3.5, -2, -2.5], [2, -3.5, 3.5, -2.5],
  [-1.5, -1.5, 1.5, 1.5], [-2.5, -0.5, -1.5, 1], [1.5, -0.5, 2.5, 1], [-4.5, 1, -3.5, 3.5], [3.5, 1, 4.5, 3.5], [-3.5, 2, -2, 4.5], [2, 2, 3.5, 4.5], [-2, 3.5, -1, 4.5], [1, 3.5, 2, 4.5],
]);
m.landmark('Chinatown Memorial', 57, 52, 11);

// details
for (const [x, z] of [[-48, 20], [-48, 52], [24, 20], [24, 52], [-24, 52], [0, 52]]) m.prop('bambooRock', x, z);
for (const [x, z] of [[28, 14], [34, 14], [-10, 16], [2, 16]]) m.prop('bushSet', x, z, { solid: false });
for (const [name, x, z, rot] of [['sedan', 41.2, 18, 0], ['wagon', 46.8, -24, 0], ['hatchback', -35.2, 22, 0], ['sedan', 20, 41.8, 90], ['hatchback', -50, 32.2, 90]]) m.prop(name, x, z, { rot, height: 1.4 });
for (const [x, z] of [[49, -44], [49, 14], [-43, -8]]) m.prop('utilityPole', x, z, { solid: false });

// the dads' minivan, parked just behind the spawn (the escape circle there stays clear)
m.prop('minivan', -38, 63.8, { scale: 1.2 });

// dragon street lamps
for (const x of [-48, -16, -2, 10, 25, 39, 52, 64]) m.lamp(x, -4.2);
for (const x of [-47, -18, -4, 10, 24, 38, 54]) m.lamp(x, 6.2);
for (const x of [-48, -32, 24, 38]) m.lamp(x, 42.2);
for (const [x, z] of [[-42.6, -30], [-42.6, 16], [-42.6, 66], [48.6, -34], [48.6, 22], [4, -46]]) m.lamp(x, z);

// route: Carrall -> gate -> alley -> night market -> memorial -> garden
m.route([[-38, 55], [-38, 1], [-18, 1], [14, 1], [14, -28], [14, 1], [44, 1], [44, 37], [14, 33], [-3, 33], [14, 33], [44, 38], [44, 60], [57, 61], [44, 60], [44, 1], [-12, 1], [-12, -12]]);
m.gang(-4, 1);
m.gang(14, -18);
m.gang(-12, 33);
m.gang(44, 24);
m.raid(62, 1, -1, 0);    // from east Pender
m.raid(-38, -46, 0, 1);  // from north Carrall
m.raid(64, 37, -1, 0);   // from east Keefer
m.raid(44, -46, 0, 1);   // from Columbia
m.raid(44, 60, 0, -1);   // from south Columbia
m.raid(-64, 1, 1, 0);    // from west Pender

m.zone('gate', 'Millennium Gate', -18, 1, 4.5, 'plaza', 'Wide street under the gate; they pour in from both ends.');
m.zone('alley', 'Back Alley', 14, -30, 2, 'tight', 'Four metres wide; hold one end and watch the other.');
m.zone('market', 'Night Market', -3, 33, 2, 'tight', 'A lane between stalls and shopfronts.');
m.zone('memorial', 'Memorial Plaza', 57, 61, 4, 'plaza', 'Open plaza; the monument is your cover.');
m.zone('garden', 'Sun Yat-Sen Garden', -12, -27, 4, 'plaza', 'Last stand inside the walls; one way in.', true);

// kerbs, road markings and a few park trees
m.layer('dtlKerbsChinatown');
m.layer('dtlRoadMarksChinatown');
[['A', -50, 26], ['B', -24, 56], ['C', 30, 20]].forEach(([k, x, z]) => m.prop(`dtlTreePark${k}`, x, z, { radius: 0.3 }));

// more warm light where it was dark: memorial plaza, garden and the southern streets
for (const [x, z] of [[47, 50], [66, 60], [-24, -19], [-2, -19], [-24, 22], [6, 52], [-50, -6]]) m.lamp(x, z);

// the edges of the map (see borders.js)
const rim = borders(m);
// the four streets are barricaded where they leave the district; brick walls close the gaps
const ROADS = { west: [[-5, 7], [31, 43]], east: [[-5, 7], [31, 43]], north: [[-42, -34], [40, 48]], south: [[-42, -34], [40, 48]] };
for (const [side, roads] of Object.entries(ROADS)) {
  let at = -70;
  for (const [from, to] of roads) {
    rim.wall(side, at, from);
    rim.blockade(side, from, to, '#3f424a');
    at = to;
  }
  rim.wall(side, at, 70);
}
// more buildings beyond the far edges
rim.town('north', -66, -46, BUILD, 6.4, 3);
rim.town('north', -30, 36, BUILD, 6.4, 3);
rim.town('north', 52, 68, BUILD, 6.4, 3);
rim.town('west', -66, -10, BUILD, 6.4, 3);
rim.town('west', 46, 68, BUILD, 6.4, 3);

rim.lamps('south', -28, 34);
rim.lamps('east', -66, -12);
rim.lamps('east', 46, 68);

// ---- fences and barricades: the four streets are the corridors, the blocks are closed off ----
// The painting of this map stays true: only fences and barricades were added.
const fence = (x0, z0, x1, z1) => m.fenceLine(x0, z0, x1, z1, 'fence');
// Carrall (west side has a dead end by the minivan)
fence(-42, -70, -42, -5); fence(-42, 7, -42, 31); fence(-42, 43, -42, 52); fence(-42, 64, -42, 70);
fence(-58, 52, -42, 52); fence(-58, 52, -58, 64); fence(-58, 64, -42, 64);
fence(-34, -70, -34, -5); fence(-34, 7, -34, 31); fence(-34, 43, -34, 70);
// Columbia
fence(40, -70, 40, -5); fence(40, 7, 40, 31); fence(40, 43, 40, 70);
fence(48, -70, 48, -5); fence(48, 7, 48, 31); fence(48, 43, 48, 54); fence(48, 68, 48, 70);
// Pender
fence(-70, -5, -42, -5); fence(-34, -5, -18, -5); fence(-6, -5, 11, -5); fence(17, -5, 40, -5); fence(48, -5, 70, -5);
fence(-70, 7, -42, 7); fence(-24, 7, 18, 7); fence(28, 7, 40, 7); fence(48, 7, 70, 7);
// Keefer
fence(-70, 31, -42, 31); fence(48, 31, 70, 31);
fence(-70, 43, -42, 43); fence(-34, 43, 40, 43); fence(48, 43, 70, 43);
// two cuts from Pender to Keefer through the middle block
fence(-24, 7, -24, 31); fence(18, 7, 18, 31); fence(28, 7, 28, 31);
// the back alley stops here: no way round into the garden
fence(11, -39, 17, -39);
fence(17, -12, 17, -5);   // or east
fence(11, -12, 11, -5);   // nor west from its mouth, behind the buildings

const barricades = (x0, z0, x1, z1) => { // a row of barricades over a gap
  const alongX = z0 === z1, length = alongX ? x1 - x0 : z1 - z0, n = Math.round(length / 3);
  return Array.from({ length: n }, (_, q) => ({
    name: 'dtlBorderBarricade', rot: alongX ? 0 : 90, scale: length / n / 3,
    x: alongX ? x0 + (length * (q + 0.5)) / n : x0, z: alongX ? z0 : z0 + (length * (q + 0.5)) / n,
  }));
};
const gate = (id, x0, z0, x1, z1, options) => {
  const alongX = z0 === z1;
  m.gate(id, alongX ? x0 : x0 - 0.75, alongX ? z0 - 0.75 : z0, alongX ? x1 : x1 + 0.75, alongX ? z1 + 0.75 : z1,
    { ...options, models: barricades(x0, z0, x1, z1) });
};
gate('pender-east', -8, -5, -8, 7, { opens: 'gate', slide: [0, 13] });
gate('keefer-west', -22, 31, -22, 43, { opens: 'alley', slide: [0, 13] });
gate('columbia-south', 40, 11, 48, 11, { opens: 'alley', slide: [9, 0] });
gate('cut-west', -34, 7, -24, 7, { opens: 'alley', slide: [11, 0] });
gate('cut-east', 18, 7, 28, 7, { opens: 'alley', slide: [11, 0] });
gate('memorial-way', 48, 54, 48, 68, { opens: 'market', slide: [0, -15] });
gate('garden-way', -18, -5, -6, -5, { opens: 'memorial', slide: [13, 0] });
gate('cut-west-end', -34, 29, -24, 29, { group: 'cuts', slide: [11, 0] });
gate('cut-east-end', 18, 29, 28, 29, { group: 'cuts', slide: [11, 0] });
m.reward('carrall-stash', -38, -62); // far up north Carrall
m.reward('yard-stash', -53, 58);     // dead end by the minivan

export default m.finish();
