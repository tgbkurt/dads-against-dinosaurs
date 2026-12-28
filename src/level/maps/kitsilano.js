// Kitsilano: all beach. The route follows the seawall from the pool in the south-west
// to the museum pier in the north-east. The shoreline looks horizontal on screen.
import { createMap } from './builder.js';
import { borders } from './borders.js';

const m = createMap({ id: 'kitsilano', name: 'Kitsilano', spawn: [-20, 0, 56], ground: '#6a8b56', seed: 23 });

const edge = (x) => Math.min(56, Math.max(-62, -0.85 * x - 8)); // shoreline

// sea and sand in 2 m steps
for (let x = -70; x < 70; x += 2) {
  const shore = edge(x + 1);
  m.flat(x, shore, x + 2, shore + 15, '#e3cd92');
  let sea = shore;
  if (x >= -56 && x < -26) sea = Math.min(sea, 26); // pool deck
  if (x >= 38 && x < 44) sea = -60; // museum pier
  m.water(x, -70, x + 2, sea);
}
m.flat(-140, -140, 140, -70, '#2f6f99'); // sea beyond the boundary
m.flat(-140, -70, -70, 52, '#2f6f99');

// Kits Pool: a deck reaching into the sea with a narrow walkway around
m.flat(-56, 26, -26, 45, '#cfc6b4');
m.prop('poolBasin', -41.5, 35, { height: 1, y: 0.18 }); // above the deck ground
m.narrow(-56, 26, -26, 30);
m.narrow(-56, 40, -26, 45);
m.narrow(-56, 30, -50, 40);
m.prop('poolPavilion', -49, 49.5, { scale: 1.1 }); // pool building
m.landmark('Kits Pool', -42, 35, 5);

// sand: logs, lifeguard towers, kiosk
for (const [x, z] of [[-14, 14], [-7, 1], [4, 9], [8, -4], [-20, 18]]) m.prop('driftwood', x + 2, z + 0.4, { height: 0.7 });
for (const [x, z] of [[-11.2, 6.8], [36.8, -29.2]]) m.prop('lifeguard', x, z);
m.box(4, 24, 11, 29, 3, '#e0b46a', { hidden: true });
m.prop('dtlKioskBeach', 7.5, 26.5, { solid: false });

// beach volleyball: three nets with narrow lanes between
m.flat(13, -20, 33, -7, '#f0ddaa');
for (const x of [17, 23, 29]) m.prop('volleyNet', x, -13.5, { rot: 90, scale: 2.1 });
m.narrow(17, -18, 29, -9);
m.landmark('Beach Volleyball', 23, -14, 5);

// Maritime Museum (A-frame roof) and the Heritage Harbour pier
m.prop('maritimeMuseum', 52, -31, { scale: 1.7 });
m.landmark('Maritime Museum', 52, -31, 13);
m.flat(38, -60, 44, -40, '#9a7650');
m.narrow(38, -60, 44, -42);
for (const [x, z] of [[35.2, -48.5], [49.2, -54.5]]) m.prop('sailboat', x, z, { scale: 1.6, solid: false }); // moored boats

// park south-east of the seawall
for (let x = -14; x < 68; x += 8.5) {
  for (let z = -40; z < 66; z += 8.5) {
    const tx = x + (m.rng() - 0.5) * 5, tz = z + (m.rng() - 0.5) * 5;
    if (tz < edge(tx) + 27 || tx > 68 || tz > 66 || m.rng() < 0.35) continue;
    if (tx > 43 && tx < 61 && tz < -21) continue; // museum
    m.tree(tx, tz, 0.8 + m.rng() * 0.45);
  }
}
for (const [x, z] of [[-24, 55], [-22, 37], [-8, 25], [6, 12], [30, -1], [44, -20], [44, -38], [36, -38], [-58, 48]]) m.lamp(x, z);

// seawall: pool -> beach -> volleyball -> museum pier (width 4.5: painted on the ground)
m.route([[-20, 56], [-27, 45], [-29.5, 35], [-22, 20], [-13, 11], [-3, 7], [6, 3], [15, 2], [20, -6], [26, -14], [30, -23], [38, -23], [41, -38], [41, -56]], 4.5);
m.gang(-12, 16); // on the coast road
m.gang(-4, 31);  // on the park path
m.gang(17, -1);  // before the volleyball courts
m.gang(37, -20); // on the way to the pier
m.raid(30, 30, -1, -1); // from the park
m.raid(60, -4, -1, 0);
m.raid(-2, 50, 0, -1);
m.raid(8, -24, 0.5, 1); // from the sea

m.zone('pool', 'Kits Pool', -29.5, 35, 3.4, 'tight', 'Narrow poolside; back to the water and they come from one side.');
m.zone('sand', 'Kits Beach', -3, 7, 6.5, 'plaza', 'Widest arena; no cover but the logs.');
m.zone('volleyball', 'Volleyball Courts', 20, -13, 3, 'plaza', 'They come between the nets; hold the lanes.');
m.zone('pier', 'Museum Pier', 41, -56, 2.8, 'tight', 'Last stand: water on three sides, one way in.', true);

// ready-made models: seawall, sand and park
m.prop('minivan', -14, 58, { rot: 90, scale: 1.2 });
m.prop('sedan', -3, 58.5, { rot: 90, height: 1.4 });
m.prop('wagon', 6, 58.5, { rot: 90, height: 1.4 });
for (const [x, z] of [[-54, 56], [-22, 62], [31, 62], [56, 62], [62, 20], [62, 52]]) m.prop('bushSet', x, z, { solid: false });
for (let x = -55; x < -30; x += 6.3) m.prop('railing', x, 26.6, { scale: 1.5, solid: false });
m.prop('bikeStand', -12, 40, { scale: 1.5 });
for (const [x, z] of [[-18, 12], [2, -8], [12, 9], [-3, 23], [33, -24]]) m.prop('patio', x, z, { scale: 1.3 });
for (const [x, z] of [[-15, 8], [14, 6], [35, -22]]) m.prop('bbq', x, z, { scale: 1.3 });
for (const [x, z] of [[6, 20], [20, 9]]) m.prop('kiddiePool', x, z, { scale: 1.3, solid: false });
for (const [x, z, rot] of [[-24, 46, 0], [-17, 25, 90], [28, -1, 90], [40, -28, 0]]) m.prop('bicycle', x, z, { rot, scale: 1.3 });
for (const [x, z] of [[-30, 48], [12, 27], [44, -23]]) m.prop('recycling', x, z, { scale: 1.3 });
for (const [x, z] of [[-48, 62], [-36, 62], [10, 62], [24, 62]]) m.prop('deck', x, z, { rot: 180, scale: 2 });
for (const z of [30, 44]) m.prop('deck', 62, z, { rot: 270, scale: 2 });
for (const [x, z] of [[2, 62], [44, 62], [62, 10], [62, 60]]) m.prop('cedars', x, z, { scale: 1.2 });
for (const x of [-42, -30, 16]) m.prop('fence', x, 56.5, { scale: 1.5, solid: false });

m.treeModels = 'dtlTreesKitsilano';
m.zones.find((z) => z.id === 'pier').light = [43.2, -58]; // on the pier, not in the sea beside it
// work lights on the beach and lamps along the seawall
for (const [x, z, rot] of [[-15, 11, 0], [10, -6, 270], [32, -20, 270]]) m.prop('floodlight', x, z, { rot, scale: 1.3, solid: false });
for (const [x, z] of [[-34, 46], [-14, 30], [18, 6], [34, -2], [16, 24]]) m.lamp(x, z);

// the edges of the map (see borders.js)
const rim = borders(m);
// north and most of the west are the sea; the park ends in hedges, and the street in a barricade
rim.woods('west', 54, 70);
rim.hedge('south', -70, -16);
rim.blockade('south', -16, -6, '#4a4d55');
rim.hedge('south', -6, 70);
rim.clutter('south', 4, 70);
rim.hedge('east', -60, 8);
rim.blockade('east', 8, 18, '#4a4d55');
rim.hedge('east', 18, 70);
rim.clutter('east', -56, 4);

rim.lamps('south', -68, -20);
rim.lamps('south', 0, 68);
rim.lamps('east', -56, 4);
rim.lamps('east', 22, 68);

// ---- hedges and barricades: the coast road squeezes him, the park is the long way round ----
// The pool first. It opens the coast road (short) and a way in from the park (long, round the back).
// The beach opens the courts, the courts open the pier, and the last flag opens a short way home.
// The painting of this map stays true: only hedges, fences and barricades were added.
const hedge = (x0, z0, x1, z1) => m.fenceLine(x0, z0, x1, z1);
// between the coast and the park, in steps along the shore
hedge(-18, 31, -10, 31); hedge(-10, 22, -10, 31); hedge(-10, 22, -9, 22); hedge(1, 14, 1, 22); hedge(1, 14, 12, 14);
hedge(12, 6, 24, 6); hedge(24, -6, 24, 6); hedge(24, -6, 34, -6); hedge(34, -16, 44, -16); hedge(44, -23, 44, -16);
// across the coast road
hedge(-18, 6, -18, 13); hedge(-18, 25, -18, 31);
hedge(12, -18, 12, -4); hedge(12, 8, 12, 14);
hedge(34, -37, 34, -29); hedge(34, -17, 34, -6);
// north end of the park, behind the museum
hedge(59, -38, 60, -38); hedge(69, -38, 70, -38);
// the park: one of two ways through is closed, chosen each run
hedge(26, -6, 26, 15); hedge(26, 27, 26, 46); hedge(26, 58, 26, 66);
// dead end in the park
m.fenceLine(52, 30, 62, 30, 'fence'); m.fenceLine(62, 30, 62, 42, 'fence'); m.fenceLine(52, 42, 62, 42, 'fence');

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
gate('coast-road', -18, 13, -18, 25, { opens: 'pool', slide: [0, 13] });
gate('park-path', -9, 22, 1, 22, { opens: 'pool', slide: [11, 0] });
gate('to-courts', 12, -4, 12, 8, { opens: 'sand', slide: [0, 13] });
gate('to-pier', 34, -29, 34, -17, { opens: 'volleyball', slide: [0, 13] });
gate('park-home', 60, -38, 69, -38, { opens: 'pier', slide: [-10, 0] });
gate('park-north', 26, 15, 26, 27, { group: 'park', slide: [0, 13] });
gate('park-south', 26, 46, 26, 58, { group: 'park', slide: [0, 13] });
m.reward('pool-stash', -53, 35);  // at the far end of the pool deck
m.reward('park-stash', 59, 36);   // dead end in the park

export default m.finish();