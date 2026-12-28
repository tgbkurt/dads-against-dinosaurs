// Packs the raw Poly Haven textures (CC0) into two strips for the ground shader: public/assets/ground/{color,surface}.webp
// node scripts/pack-ground.mjs <folder with the *_1k.jpg files>
// color: the photo divided by its own average, so the map colour stays in charge and only the variation comes from the photo.
// surface: normal x, normal y, roughness.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from './chromium.mjs';

const raw = process.argv[2];
if (!raw) throw new Error('usage: node scripts/pack-ground.mjs <folder>');
const LAYERS = ['asphalt_02', 'concrete_pavement', 'forrest_ground_01', 'brown_mud_leaves_01', 'coast_sand_01', 'wood_planks_grey'];
const data = LAYERS.map((n) => ['diff', 'ao', 'nor_gl', 'rough'].map((m) => `data:image/jpeg;base64,${readFileSync(`${raw}/${n}_${m}_1k.jpg`).toString('base64')}`));
const browser = await chromium.launch();
const page = await browser.newPage();
const [color, surface] = await page.evaluate(async (layers) => {
  const S = 512;
  const pixels = async (src) => {
    const i = new Image(); i.src = src; await i.decode();
    const c = new OffscreenCanvas(S, S), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, S, S);
    return x.getImageData(0, 0, S, S).data;
  };
  const lin = (v) => (v / 255) ** 2.2, enc = (v) => Math.min(1, v) ** (1 / 2.2) * 255;
  const a = new ImageData(S, S * layers.length), b = new ImageData(S, S * layers.length);
  for (let l = 0; l < layers.length; l++) {
    const [diff, ao, nor, rough] = await Promise.all(layers[l].map(pixels));
    const mean = [0, 0, 0];
    for (let i = 0; i < diff.length; i += 4) for (let k = 0; k < 3; k++) mean[k] += lin(diff[i + k]) * (ao[i] / 255) / (S * S);
    const o = l * S * S * 4;
    for (let i = 0; i < diff.length; i += 4) {
      for (let k = 0; k < 3; k++) a.data[o + i + k] = enc(lin(diff[i + k]) * (ao[i] / 255) / mean[k] * 0.25);
      b.data[o + i] = nor[i]; b.data[o + i + 1] = nor[i + 1]; b.data[o + i + 2] = rough[i];
      a.data[o + i + 3] = b.data[o + i + 3] = 255;
    }
  }
  return Promise.all([[a, 0.86], [b, 0.9]].map(async ([img, quality]) => {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').putImageData(img, 0, 0);
    return c.toDataURL('image/webp', quality).split(',')[1];
  }));
}, data);
await browser.close();
mkdirSync('public/assets/ground', { recursive: true });
for (const [name, b64] of [['color', color], ['surface', surface]]) {
  const file = Buffer.from(b64, 'base64');
  writeFileSync(`public/assets/ground/${name}.webp`, file);
  console.log(name, Math.round(file.length / 1024), 'KB');
}
