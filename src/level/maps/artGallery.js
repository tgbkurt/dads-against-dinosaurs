// Art Gallery: the wave map. Ten waves come up three streets and break the barricades (game/waves.js).
// The look is in artGalleryScenery.js; here are the things the rules read.
import { createMap } from './builder.js';
import { dress } from './artGalleryScenery.js';

const m = createMap({ id: 'art-gallery', name: 'Art Gallery', spawn: [0, 0, -2], ground: '#5d5a56', seed: 71 });
m.mode = 'waves';

// post: where the computer dad stands to hold that side; spawns: where its dinosaurs come from
m.entrance('west', { name: 'Howe Street', dir: [-1, 0], post: [-12, -4], spawns: [[-28, -7], [-28, -4], [-28, -1]] });
m.entrance('east', { name: 'Hornby Street', dir: [1, 0], post: [12, -4], spawns: [[28, -7], [28, -4], [28, -1]] });
m.entrance('south', { name: 'Georgia Street', dir: [0, 1], post: [0, 6], spawns: [[-3, 23], [0, 23], [3, 23]] });

// four sections a side, end to end
const models = { whole: 'agBarricadeWhole', damaged: 'agBarricadeDamaged', wrecked: 'agBarricadeWrecked' };
for (let i = 0; i < 4; i++) {
  const z = -10 + i * 3, x = -6 + i * 3;
  m.barricade('west', -16, z, -15, z + 3, { models });
  m.barricade('east', 15, z, 16, z + 3, { models });
  m.barricade('south', x, 9, x + 3, 10, { models });
}

dress(m);

export default m.finish();
