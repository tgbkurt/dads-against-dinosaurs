// Downtown: streets that squeeze the player along a route, rooms at the flags, the Canada Place pier
// reaching into the sea. Barricades (map.gate) open as flags are raised.
import { createMap } from './builder.js';
import { borders } from './borders.js';
import { dungeon } from './dungeon.js';

const m = createMap({ id: 'downtown', name: 'Downtown', spawn: [0, 0, 46], ground: '#77797f', seed: 37 });

// Coal Harbour
m.water(-70, -70, -24, -46);
m.water(4, -70, 70, -46);
m.flat(-140, -140, 140, -70, '#2f6f99'); // sea beyond the boundary

// streets
m.flat(-70, -46, 70, -38, '#43464e'); // Cordova
m.flat(-70, 38, 70, 46, '#43464e'); // Georgia
m.flat(-38, -38, -31, 38, '#2f3138'); // Granville
m.flat(30, -38, 38, 38, '#43464e');

// Canada Place: white sails, a 4.5 m walkway on each side
m.flat(-24, -70, 4, -46, '#b7b2a8');
m.prop('canadaPlace', -10.4, -54, { rot: 90, scale: 1.2 });
m.narrow(-24, -62, -19.5, -46);
m.narrow(-0.5, -62, 4, -46);
m.landmark('Canada Place', -10, -54, 14);

// Harbour Centre
m.prop('harbourCentre', 20, -29, { scale: 2.3 });
m.flat(10, -22, 30, -4, '#b7b2a8');
m.landmark('Harbour Centre', 20, -29, 36);

// Granville: unbroken buildings on both sides, neon signs, two narrow side passages
const TOWER = ['#8796a8'];
const tower = (x0, z0, x1, z1) => m.box(x0, z0, x1, z1, 12, TOWER[0], { hidden: true });
for (const [z0, z1] of [[-36, -16], [-13, 14], [17, 36]]) {
  tower(-52, z0, -38, z1);
  tower(-31, z0, -20, z1);
}
// the buildings carry their own signs; only the camera-facing sides are detailed, so do not rotate them
[['W1Hotel', -45, -26], ['W2Theatre', -45, 0.5], ['W3Arcade', -45, 26.5], ['E1Records', -25.5, -26], ['E2Office', -25.5, 0.5], ['E3Bar', -25.5, 26.5]]
  .forEach(([name, x, z]) => m.prop(`dtlGranville${name}`, x, z, { solid: false }));
m.narrow(-38, -36, -31, 36);
m.narrow(-52, -16, -38, -13);
m.narrow(-31, 14, -20, 17);
m.landmark('Granville Street', -35, -24, 9);

// Art Gallery and Robson Square
m.flat(-18, 6, 14, 36, '#c9c3b6');
m.prop('artGallery', -2, -5.3, { scale: 1.8 });
m.landmark('Art Gallery', -2, -4, 15);
for (const x of [-14, 8]) m.box(x, 16, x + 5, 19, 0.8, '#8fb06f', { hidden: true });
for (const x of [-11.5, 10.5]) m.prop('dtlPlanterRobson', x, 17.5, { solid: false }); // planters, plants included

// BC Place with a wide walkway around it
m.disc(52, 20, 19, 19, '#b7b2a8');
m.prop('bcPlace', 53.5, 20, { scale: 2.15, radius: 14.8 });
m.landmark('BC Place', 53.5, 20, 24);

// other blocks
for (const z of [-28, -2, 24]) m.prop('skyscraper', -63, z, { rot: 90, scale: 1.4 }); // west edge
// glass towers and apartments (same footprints as the old boxes)
const block = (name, x, z, scale) => m.prop(name, x, z, { scale });
for (const [name, x, scale] of [['glassTower1', -48, 1.4], ['midRise', -39, 1.2], ['glassTower2', -28, 1.4], ['midRise', -20, 1.1],
  ['glassTower3', 18, 1.25], ['midRise', 27, 1.1], ['glassTower1', 38, 1.4], ['glassTower2', 46, 1.35], ['glassTower3', -62, 1.6]]) block(name, x, 58, scale);
m.prop('scienceWorld', 61, 57, { scale: 1.1 });
m.landmark('Science World', 61, 57, 12);
block('glassTower3', -12, -27, 2); block('midRise', 4.5, -27, 1.2);
block('glassTower1', 48, -26, 2); block('midRise', 63, -30, 1.3); block('midRise', 63, -18, 1.3);
m.narrow(-4, -36, 0, -18);
m.narrow(-55, -36, -52, 36);

// lamps mark the way
for (const [x, z] of [[-30, -45], [-10, -39], [12, -45], [26, -39], [-48, -45], [-44, 45], [-24, 39], [12, 45], [26, 45], [-17, 8], [13, 8], [-17, 34], [13, 34], [13, -6], [26, -20], [31, 14], [37, -20], [23, 22]]) m.lamp(x, z, z === -45 || Math.abs(z) === 45 || Math.abs(z) === 39 ? 'lampStreet' : 'lampGastown');
m.lamp(37, -34, 'lampBroken');
for (const [x, z] of [[-12, 30], [8, 30], [-12, 12], [8, 12], [36, -26], [36, -10], [62, -4], [62, 42]]) m.prop('broadleaf', x, z, { scale: 1.2, radius: 0.35 }); // only the trunk collides
for (const [name, x, z] of [['hatchback', 30, 39.5], ['hatchback', -46, -39.5], ['sedan', 22, -44]]) m.prop(name, x, z, { rot: 90, height: 1.4 });

m.zone('gallery', 'Robson Square', -2, 23, 6, 'plaza', 'Big plaza; the planters are the only cover.');
m.zone('granville', 'Granville Strip', -34.5, 4, 3.2, 'tight', 'Neon corridor; they come from the front and the back.');
m.zone('pier', 'Canada Place Point', -10, -66, 3.4, 'tight', 'End of the pier; they squeeze in along two narrow walkways.');
m.zone('stadium', 'BC Place Forecourt', 33, 34, 4.5, 'plaza', 'Open ground in front of the dome.');
m.zone('tower', 'Harbour Centre', 20, -13, 4.5, 'plaza', 'Last stand at the foot of the tower.', true);

// details (layout unchanged)
m.prop('minivan', 6, 50, { rot: 90, scale: 1.2 });
for (const [x, z] of [[-14, 11], [9, 11], [-14, 27], [9, 27]]) m.prop('patio', x, z, { scale: 1.2 });
for (const [x, z] of [[-8, 34], [4, 34], [25, -18], [14.5, -7]]) m.prop('picnic', x, z, { scale: 1.3 });
for (const [x, z, rot] of [[-22, -40, 90], [-16.5, 9, 0], [12, 30, 0]]) m.prop('bicycle', x, z, { rot, scale: 1.3 });
for (const [x, z] of [[-37, 37], [-19, -44]]) m.prop('recycling', x, z, { scale: 1.3 });
m.prop('mailbox', -48, -39, { scale: 1.3 });
for (const [x, z] of [[-62, -44], [62, -44], [62, 34]]) m.prop('cedars', x, z, { scale: 0.9 });

// Steam Clock, wake-up tower, bus stop and road works
m.prop('steamClock', -36, -42, { scale: 1.4 }); // at the mouth of Granville: open to the south, visible to the camera
m.landmark('Steam Clock', -36, -42, 8);
for (const x of [-42, -28]) m.prop('streetlamp', x, -45, { scale: 1.2 });
m.prop('wakeTower', 14.5, -19, { scale: 1.2 });
m.prop('busStop', -10, 47.5, { rot: 180, scale: 1.3 });

m.gang(-25, 15.5); // in the alley: the short way to Granville
m.gang(-2.5, -24); // guards the stash at the end of the dead end
m.gang(34, 2);     // on the street to BC Place
m.raid(-12, 58, 0, -1);  // from the south
m.raid(-60, 42, 1, 0);   // from the west
m.raid(60, -42, -1, 0);  // from the east
m.raid(-34, -52, 0, 1);  // from the harbour

m.zones.find((z) => z.id === 'granville').light = [-31.6, 2.7]; // in the street, not inside the block
m.layer('dtlKerbsDowntown');
m.layer('dtlRoadMarksDowntown');
// more warm light on the pier, the plazas and the back streets
for (const [x, z] of [[-21, -58], [1, -58], [2, -50], [-2, 36], [40, 34], [-54, 0], [14, -14]]) m.lamp(x, z, 'lampGastown');

// ---- the route ----
// Robson Square first. It opens the way to Granville (long by Georgia, or short through the alley),
// Granville opens Cordova to the pier, the pier opens the way east to BC Place, BC Place opens the
// loop home and the boss plaza, and the last flag opens the shortcut to the minivan.
// One of the two barricades at the north end of Granville is closed, chosen each run.
const barricade = (x, z, rot) => ({ name: 'dtlBorderBarricade', x, z, rot, scale: 1 });
const across = (z0, z1, x) => { // barricades across a street that runs east-west
  const n = Math.ceil((z1 - z0) / 3);
  return Array.from({ length: n }, (_, i) => barricade(x, z0 + ((z1 - z0) * (i + 0.5)) / n, 90));
};
const along = (x0, x1, z) => { // and across one that runs north-south
  const n = Math.ceil((x1 - x0) / 3);
  return Array.from({ length: n }, (_, i) => barricade(x0 + ((x1 - x0) * (i + 0.5)) / n, z, 0));
};
m.gate('georgia-west', -20.5, 38, -19, 46, { opens: 'gallery', slide: [0, 9], models: across(38, 46, -19.75) });
m.gate('alley', -20, 14, -18.5, 17, { opens: 'gallery', slide: [0, -4], models: across(14, 17, -19.25) });
m.gate('cordova-west', -29, -46, -27, -38, { opens: 'granville', slide: [0, -10], models: [{ name: 'dtlBorderBus', x: -28, z: -42, rot: 90, scale: 1 }] });
m.gate('cordova-east', 7, -46, 9, -38, { opens: 'pier', slide: [0, -10], models: [{ name: 'dtlBorderBus', x: 8, z: -42, rot: 90, scale: 1 }] });
m.gate('georgia-east', 25.5, 38, 27, 46, { opens: 'stadium', slide: [0, 9], models: across(38, 46, 26.25) });
m.gate('boss-plaza', 27.5, -12, 29, -4, { opens: 'stadium', slide: [0, -9], models: across(-12, -4, 28.25) });
m.gate('shortcut', 16, 6, 24, 7.5, { opens: 'tower', slide: [9, 0], models: along(16, 24, 6.75) });
m.gate('granville-north', -38, -37.5, -31, -36, { group: 'north-end', slide: [8, 0], models: along(-38, -31, -36.75) });
m.gate('back-lane', -55, -37.5, -52, -36, { group: 'north-end', slide: [-4, 0], models: along(-55, -52, -36.75) });
m.reward('alley-stash', -2.5, -20, 1);
m.reward('lane-stash', -53.5, 33);
// the way through, for the steam vents (width 0: nothing is painted on the street)
m.route([[0, 46], [-2, 30], [-2, 42], [-26, 42], [-34.5, 40], [-34.5, 4], [-34.5, -42], [-10, -42], [34, -42], [34, 30], [33, 38], [34, -8], [20, -8]], 0);

// north: the harbour, with a railing and barricade at the end of the pier
borders(m).blockade('north', -24, 4);

// [x0, x1, z0, z1]: where the dad can walk. Everything else is city.
dungeon(m, {
  open: [
    [-38, 38, 38, 46], // Georgia
    [-6, 14, 46, 55], // where the minivan is parked
    [-18, 14, 6, 38], // Robson Square
    [16, 24, 4, 38], // shortcut
    [12, 27, -22, 4], // Harbour Centre plaza (boss)
    [27, 30, -12, -4], // its entrance
    [30, 38, -38, 38], // street to BC Place
    [30, 46, 28, 46], // BC Place forecourt
    [-55, 38, -46, -38], // Cordova
    [-24, 4, -70, -46], // the pier
    [-38, -31, -38, 38], // Granville
    [-52, -38, -16, -13], // side passage west
    [-31, -18, 14, 17], // alley east
    [-55, -52, -38, 36], // back lane
    [-5, 0, -38, -18], // dead end off Cordova
  ],
  water: [[-70, -24, -70, -46], [4, 70, -70, -46]],
  noWall: [[-52, -20, -36, 36]], // the Granville buildings are the walls there
});

export default m.finish();
