// Downtown: narrow streets between tall blocks, two large plazas and the
// Canada Place pier reaching into the sea.
import { createMap } from './builder.js';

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
m.disc(48, 20, 22, 22, '#b7b2a8');
m.prop('bcPlace', 50, 20, { scale: 2.15, radius: 14.8 });
m.landmark('BC Place', 50, 20, 24);

// other blocks
for (const z of [-28, -2, 24]) m.prop('skyscraper', -61.5, z, { rot: 90, scale: 1.4 }); // west edge
// glass towers and apartments (same footprints as the old boxes)
const block = (name, x, z, scale) => m.prop(name, x, z, { scale });
for (const [name, x, scale] of [['glassTower1', -48, 1.4], ['midRise', -39, 1.2], ['glassTower2', -28, 1.4], ['midRise', -20, 1.1],
  ['glassTower3', 18, 1.25], ['midRise', 27, 1.1], ['glassTower1', 38, 1.4], ['glassTower2', 46, 1.35], ['glassTower3', -62, 1.6]]) block(name, x, 58, scale);
m.prop('scienceWorld', 61, 57, { scale: 1.1 });
m.landmark('Science World', 61, 57, 12);
block('glassTower3', -11, -27, 2); block('midRise', 4.5, -27, 1.2);
block('glassTower1', 48, -26, 2); block('midRise', 63, -30, 1.3); block('midRise', 63, -18, 1.3);
block('midRise', 22, 12, 1.6); block('glassTower2', 22, 29, 2.1);
m.narrow(-4, -36, 0, -18);
m.narrow(-55, -36, -52, 36);

for (const [x, z] of [[-60, -42], [-30, -42], [8, -42], [40, -42], [-44, 42], [-18, 42], [12, 42], [44, 42], [-17, 8], [13, 8], [-17, 34], [13, 34], [13, -6], [29, -6], [30, 36]]) m.lamp(x, z, Math.abs(z) === 42 ? 'lampStreet' : 'lampGastown');
m.lamp(44, -34, 'lampBroken');
for (const [x, z] of [[-12, 30], [8, 30], [-12, 12], [8, 12], [36, -26], [36, -10], [62, -4], [62, 42]]) m.prop('broadleaf', x, z, { scale: 1.2, radius: 0.35 }); // only the trunk collides
for (const [name, x, z] of [['sedan', -46, 39.5], ['hatchback', 24, 39.5], ['wagon', 58, 39.5], ['hatchback', -46, -39.5], ['sedan', 34, -44]]) m.prop(name, x, z, { rot: 90, height: 1.4 });

m.zone('pier', 'Canada Place Point', -10, -66, 3.4, 'tight', 'End of the pier; they squeeze in along two narrow walkways.');
m.zone('granville', 'Granville Strip', -34.5, 4, 3.2, 'tight', 'Neon corridor; they come from the front and the back.');
m.zone('gallery', 'Robson Square', -2, 23, 6, 'plaza', 'Big plaza; the planters are the only cover.');
m.zone('stadium', 'BC Place Forecourt', 33, 34, 4.5, 'plaza', 'Open ground in front of the dome.');
m.zone('tower', 'Harbour Centre', 20, -13, 4.5, 'plaza', 'Last stand at the foot of the tower.', true);

// details (layout unchanged)
m.prop('minivan', 6, 50, { rot: 90, scale: 1.2 });
for (const [x, z] of [[-14, 11], [9, 11], [-14, 27], [9, 27]]) m.prop('patio', x, z, { scale: 1.2 });
for (const [x, z] of [[-8, 34], [4, 34], [26, -8], [12, -7]]) m.prop('picnic', x, z, { scale: 1.3 });
for (const [x, z, rot] of [[-22, -40, 90], [24, -44, 90], [-18, 7, 0], [30, 8, 0]]) m.prop('bicycle', x, z, { rot, scale: 1.3 });
for (const [x, z] of [[-37, 37], [15, -37], [29, 38], [-19, -44], [40, -15]]) m.prop('recycling', x, z, { scale: 1.3 });
for (const [x, z] of [[-48, -42], [48, -42], [-60, 41]]) m.prop('mailbox', x, z, { scale: 1.3 });
m.prop('bikeStand', 46, -42, { scale: 1.3 });
for (const [x, z] of [[-62, -44], [62, -44], [62, 34]]) m.prop('cedars', x, z, { scale: 0.9 });

// Steam Clock, wake-up tower, bus stop and road works
m.prop('steamClock', -36, -42, { scale: 1.4 }); // at the mouth of Granville: open to the south, visible to the camera
m.landmark('Steam Clock', -36, -42, 8);
for (const x of [-42, -28]) m.prop('streetlamp', x, -45, { scale: 1.2 });
m.prop('wakeTower', 11, -19, { scale: 1.2 });
m.prop('busStop', -10, 47.5, { rot: 180, scale: 1.3 });
m.prop('busStop', 22, 37, { scale: 1.3 });
m.prop('excavator', 56, -41, { rot: 90, scale: 1.4 });
for (const z of [-45, -39]) m.prop('barrier', 50, z, { rot: 90, scale: 1.2 });
for (const [x, z] of [[48.5, -42], [59.5, -39], [59.5, -44], [48.5, -38.5]]) m.prop('cone', x, z, { solid: false, scale: 1.3 });

m.gang(-24, 42);
m.gang(2, -42);
m.gang(34, 2);
m.raid(-12, 58, 0, -1);  // from the south
m.raid(-60, 42, 1, 0);   // from the west
m.raid(60, -42, -1, 0);  // from the east
m.raid(-34, -52, 0, 1);  // from the harbour

m.zones.find((z) => z.id === 'granville').light = [-31.6, 2.7]; // in the street, not inside the block
m.layer('dtlKerbsDowntown');
m.layer('dtlRoadMarksDowntown');
// more warm light on the pier, the plazas and the back streets
for (const [x, z] of [[-21, -58], [1, -58], [2, -50], [-2, 36], [40, 34], [-54, 0], [14, -14]]) m.lamp(x, z, 'lampGastown');

export default m.finish();
