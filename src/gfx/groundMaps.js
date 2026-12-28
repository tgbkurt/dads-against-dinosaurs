// Photographed ground surfaces (CC0, packed by scripts/pack-ground.mjs) as two texture arrays: one layer per surface.
import * as THREE from 'three';

export const LAYER = { asphalt: 0, slab: 1, grass: 2, mud: 3, sand: 4, planks: 5 };
const COUNT = 6;

function array(data, size, colorSpace) {
  const t = new THREE.DataArrayTexture(data, size, size, COUNT);
  t.colorSpace = colorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// Neutral until the files arrive, so the first frames show the plain map colours instead of black.
const plain = (rgb) => Uint8Array.from({ length: COUNT * 4 }, (_, i) => [...rgb, 255][i % 4]);
export const groundMaps = {
  uGroundColor: { value: array(plain([136, 136, 136]), 1, THREE.SRGBColorSpace) },
  uGroundSurface: { value: array(plain([128, 128, 200]), 1, THREE.NoColorSpace) },
};

async function load(name, uniform, colorSpace) {
  const image = new Image();
  image.src = `${import.meta.env.BASE_URL}assets/ground/${name}.webp`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const old = uniform.value;
  uniform.value = array(new Uint8Array(ctx.getImageData(0, 0, image.width, image.height).data.buffer), image.width, colorSpace);
  old.dispose();
}

export function loadGroundMaps() {
  Promise.all([load('color', groundMaps.uGroundColor, THREE.SRGBColorSpace), load('surface', groundMaps.uGroundSurface, THREE.NoColorSpace)])
    .catch((e) => console.warn('Ground textures did not load, plain colours stay:', e.message));
}
