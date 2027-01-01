// Visual settings in one place: fog, wetness and sea per map. `?v=fog,wet` turns parts on one by one.
import * as THREE from 'three';
import { MAP } from '../level/maps/index.js';

const v = (new URLSearchParams(window.location.search).get('v') ?? 'all').split(',');
const on = (name) => v.includes('all') || v.includes(name);
export const USE = { fog: on('fog'), wet: on('wet'), shadow: on('shadow'), lamps: on('lamps'), env: on('env'), sea: on('sea'), sparks: on('sparks'), rain: on('rain'), grime: on('grime'), rim: on('rim'), grade: on('grade'), safe: !v.includes('nosafe'), tex: on('tex'), tufts: on('tufts'), edges: on('edges') };

// wetOn: ground colours that get wet (null = all hard ground). Grass and sand never puddle.
const LOOKS = {
  'trout-lake-big': { wet: 0.95, puddle: 0.57, fog: 0.15, fogTop: 7, mist: '#64809a', surf: 0.12, wetOn: ['#8d8a85', '#a9a59d', '#4a4d55'] },
  downtown: { wet: 1, puddle: 0.55, fog: 0.15, fogTop: 7, mist: '#5f7ba6', surf: 0.15, wetOn: null },
  chinatown: { wet: 1, puddle: 0.54, fog: 0.14, fogTop: 7, mist: '#6c7796', surf: 0, wetOn: null },
  'trout-lake': { wet: 0.95, puddle: 0.57, fog: 0.15, fogTop: 7, mist: '#64809a', surf: 0.12, wetOn: ['#8d8a85', '#a9a59d', '#4a4d55'] },
  kitsilano: { wet: 0.95, puddle: 0.58, fog: 0.14, fogTop: 7, mist: '#587699', surf: 1, wetOn: ['#cfc6b4', '#9a7650'] },
  gastown: { wet: 1, puddle: 0.53, fog: 0.16, fogTop: 7, mist: '#737591', surf: 0, wetOn: null },
  'art-gallery': { wet: 0.75, puddle: 0.57, fog: 0.12, fogTop: 7, mist: '#5f7ba6', surf: 0, wetOn: null, lift: 1.8 },
  granville: { wet: 0.95, puddle: 0.55, fog: 0.15, fogTop: 7, mist: '#5f7ba6', surf: 0.3, wetOn: null },
  stanley: { wet: 0.9, puddle: 0.6, fog: 0.17, fogTop: 7, mist: '#5d7f86', surf: 0.15, wetOn: ['#a9a59d', '#c9c3b6', '#43464e', '#3f424a', '#9a7650'] },
};
export const LOOK = LOOKS[MAP?.id] ?? LOOKS.downtown;

export const LAMPS = 12;
export const gfx = {
  uTime: { value: 0 },
  uNoise: { value: null },
  uMirror: { value: null }, uMirrorMatrix: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 },
  uShore: { value: null },
  frame: 0,
  moon: null, // moonlight: the fog reads its shadow map
  torch: null, // flashlight
  lampPos: Array.from({ length: LAMPS + 1 }, () => new THREE.Vector4(0, -99, 0, 1)), // the last one is the muzzle flash
  lampColor: Array.from({ length: LAMPS + 1 }, () => new THREE.Color(0, 0, 0)),
};
