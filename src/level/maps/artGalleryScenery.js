// The look of the Art Gallery map: a plaza in front of the gallery with three streets leading to it.
// The real block is turned round, so the columns and lions face the camera (south).
// artGallery.js calls dress(map). The barricade lines themselves belong to the map file; the ground
// round the plaza is solid apart from the three street mouths they close:
//   west   x = -15.5, z -10..2    (Howe Street)
//   east   x =  15.5, z -10..2    (Hornby Street)
//   south  z =  9.5,  x -6..6     (Georgia Street)
import { dungeon } from './dungeon.js';

// walkable rectangles [x0, x1, z0, z1] on whole metres
export const OPEN = [
  [-15, 15, -14, 10], // the plaza
  [-21, -7, 3, 14], // its south-west corner, by the food truck
  [7, 21, 3, 14], // its south-east corner, by the lawn chair
  [-70, -15, -10, 2], // Howe Street
  [15, 70, -10, 2], // Hornby Street
  [-6, 6, 9, 70], // Georgia Street
];

export function dress(m) {
  // ---- ground ----
  m.flat(-70, -10, -15, 2, '#43464e');
  m.flat(15, -10, 70, 2, '#43464e');
  m.flat(-6, 10, 6, 70, '#43464e');
  m.flat(-15, -14, 15, 10, '#b7b2a8');
  m.flat(-21, 3, -7, 14, '#b7b2a8');
  m.flat(7, 3, 21, 14, '#b7b2a8');
  m.flat(-6, -14, 6, -11, '#c9c3b6'); // the foot of the front steps

  // a lamp at both ends of each barricade line, so the sections stand out at night
  for (const [x, z] of [[-15.5, -10.6], [-15.5, 2.6], [15.5, -10.6], [15.5, 2.6], [-6.6, 9.5], [6.6, 9.5]]) m.lamp(x, z);

  // ---- the gallery behind the plaza ----
  m.prop('artGallery', 0, -14 - 6.3 * 1.75, { scale: 1.75, height: 6 });
  m.landmark('Vancouver Art Gallery', 0, -20, 14);
  m.prop('lionL', -7.8, -12.6, { scale: 1.4 });
  m.prop('lionR', 7.8, -12.6, { scale: 1.4 });
  for (const x of [-13.8, -5.9, 5.9, 13.8]) m.prop('agBanner', x, -13.4, { radius: 0.45 });
  for (const x of [-11.6, -4.2, 4.2, 11.6]) m.lamp(x, -13.2, 'lampGastown');

  // ---- the south corners ----
  m.prop('agFoodTruck', -17.6, 9.2, { height: 2.6 });
  m.prop('agLawnChair', 16.4, 9.2, { radius: 2 });
  for (const x of [-19.4, -16.4, -13.4, -10.4]) m.prop('dtlBorderSandbags', x, 14.45, { solid: false });
  m.prop('dtlBorderBus', 12.2, 15.8, { solid: false });
  for (const [x, z] of [[-20.2, 4], [20.2, 4], [-7.8, 13.2], [7.8, 13.2]]) m.lamp(x, z, 'lampGastown');

  // ---- the streets: lamps where the waves come from, cars pushed to the kerb ----
  for (const [x, z] of [[-18.5, -9.4], [-31, 1.4], [18.5, -9.4], [31, 1.4], [-5.4, 19], [5.4, 30]]) m.lamp(x, z, 'lampStreet');
  m.prop('sedan', -36, -8.6, { rot: 90, height: 1.4 });
  m.prop('wagon', 37, 0.6, { rot: 90, height: 1.4 });
  m.prop('hatchback', -4.7, 34, { height: 1.4 });

  dungeon(m, { open: OPEN, noWall: [[-13.5, 13.5, -34, -14]] });
}
