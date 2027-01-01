// Night lighting of the maps: blue moonlight, street and park lamps, shop and market lights,
// a work light at each flag and a soft light that follows the dad (so dinosaurs stay readable).
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { game } from '../game/state.js';
import { QUALITY } from '../config.js';
import { MAP } from '../level/maps/index.js';
import { PROPS } from '../level/maps/props.js';
import { gfx, LOOK, USE } from '../gfx/look.js';
import { quality, START } from '../gfx/quality.js';

const SHADED = USE.lamps && !QUALITY.low ? START.lampShadows : 0; // this many nearest lamps cast real shadows

const NIGHT = '#060a12';
const LIFT = LOOK.lift ?? 1;
const SUN = new THREE.Vector3(-18, 34, 14);
const RANGE = 36;
const POOL = QUALITY.low ? 4 : START.lamps; // how many sources give real light, however many the map has

const WARM = '#ffb46a', SHOP = '#ffc880', COOL = '#bfdcff', WORK = '#fff0d0';
// Light thrown from a model's front: colour, power, height, ground halo radius.
// New models with a light only need an entry here.
const front = (color, power, y, glow) => ({ color, power, y, glow });
const FRONT = {
  shop1: front(SHOP, 28, 2.4, 3.2), shop2: front('#ff8fd0', 28, 2.4, 3.2), shop3: front(SHOP, 28, 2.4, 3.2),
  house1: front(WARM, 26, 2.2, 2.8), house2: front(WARM, 26, 2.2, 2.8),
  busStop: front(COOL, 24, 2.2, 2.6),
  troutLakeCentre: front(SHOP, 80, 3.5, 6), communityCentre: front(SHOP, 80, 3.5, 6),
  artGallery: front('#ffe2b0', 110, 4, 9), poolPavilion: front(COOL, 80, 3, 6), maritimeMuseum: front(SHOP, 70, 3.5, 6),
  canadaPlace: front(COOL, 80, 4, 6), bcPlace: front(COOL, 110, 5, 8), harbourCentre: front('#7fe8ff', 80, 3.5, 6),
  scienceWorld: front('#9fb8ff', 80, 4, 7),
  glassTower1: front(COOL, 45, 2.8, 4), glassTower2: front(COOL, 45, 2.8, 4), glassTower3: front(COOL, 45, 2.8, 4),
  midRise: front(WARM, 45, 2.8, 4), skyscraper: front(COOL, 45, 2.8, 4),
  skytrainStation: front(COOL, 80, 5, 8),
  excavator: front(WORK, 60, 3, 4),
  spBowl: front(WARM, 80, 3.5, 6),
  shopProduce: front(SHOP, 28, 2.4, 3.2), shopBBQ: front('#ff9a6a', 28, 2.4, 3.2), shopRestaurant: front(SHOP, 28, 2.4, 3.2),
  balconyA: front(WARM, 26, 2.2, 2.8), balconyB: front(WARM, 26, 2.2, 2.8), balconyC: front(WARM, 26, 2.2, 2.8),
  gate: front('#ff8a5a', 90, 5, 8), gardenArena: front(WARM, 90, 4, 9), memorial: front(WARM, 90, 4, 6), foodCart: front(COOL, 24, 2.2, 2.6),
  neonDragon: front('#ff5a9c', 25, 2.5, 2.5), neonNoodle: front('#5ae0ff', 25, 2.5, 2.5), neonHerbal: front('#5affc8', 25, 2.5, 2.5), neonArcade: front('#ff6ad8', 25, 2.5, 2.5),
  dtlKioskBeach: front(SHOP, 40, 2.6, 4),
  agFoodTruck: front(SHOP, 40, 2.4, 3.6), agBanner: front(WARM, 20, 4.2, 2.2),
};
// Granville blocks front the street with their long +X side: neon and shop light along the pavement.
const FACADE = {
  dtlGranvilleW1Hotel: ['#ff5a4a', SHOP], dtlGranvilleW2Theatre: [SHOP, '#ff9a3c', '#ff4f9a'], dtlGranvilleW3Arcade: ['#ff5ad0', '#5ad8ff'],
  dtlGranvilleE1Records: ['#ff8a4a', '#58e0c8'], dtlGranvilleE2Office: [COOL, WARM], dtlGranvilleE3Bar: ['#5ab4ff', '#ff6a3c'],
};

// Bulb position (LightPoint in the model) and power of the lamp models
const lamp = (x, y, power, glow, color = WARM) => ({ x, light: { y, power, glow, color } });
const LAMP = {
  lampStreet: lamp(1.62, 6.0, 120, 5.5, '#ffa04c'), lampBroken: lamp(2.46, 4.2, 70, 4, '#ffa04c'),
  lampPark: lamp(0, 3.4, 70, 4.2), lampGastown: lamp(0, 4.6, 90, 4.8), lampMarket: lamp(0, 3.4, 30, 3.4, SHOP),
  lampDragon: lamp(0, 4.2, 90, 4.8, '#ff9a52'),
};

function sources(map) {
  const list = [];
  for (const p of map.props) {
    const [x0, x1, z0, z1] = PROPS[p.name].box;
    const at = (px, pz) => ({ x: p.x + (px * Math.cos(p.rot) + pz * Math.sin(p.rot)) * p.scale, z: p.z + (pz * Math.cos(p.rot) - px * Math.sin(p.rot)) * p.scale });
    if (LAMP[p.name]) list.push({ ...at(LAMP[p.name].x, 0), ...LAMP[p.name].light, buzz: p.name === 'lampBroken' ? 0.25 : 0 });
    else if (p.name === 'streetlamp') list.push({ ...at(0, 0), y: 3.8, color: WARM, power: 80, glow: 4.5 });
    // lantern pillars of the yard wall: halo only
    else if (/^dtlWallYardStone/.test(p.name)) list.push({ ...at(0, 0), y: 2, color: WARM, power: 10, glow: 2.4, lit: false });
    // only a halo under the stalls; the string lights give the real light
    else if (p.name === 'marketStall') list.push({ ...at(0, z1 + 0.3), y: 2.4, color: SHOP, power: 16, glow: 2.2, lit: false });
    else if (FACADE[p.name]) FACADE[p.name].forEach((color, i, a) => list.push({ ...at(x1 + 0.9, z0 + ((i + 0.5) * (z1 - z0)) / a.length), color, power: 42, y: 2.8, glow: 3.6, buzz: i ? 0.6 : 0 }));
    else if (FRONT[p.name]) list.push({ ...at((x0 + x1) / 2, z1 + 0.5), ...FRONT[p.name], buzz: /^neon/.test(p.name) ? 0.6 : 0 });
  }
  for (const z of map.zones) list.push({ x: z.x, z: z.z, y: 5.5, color: WORK, power: 55, glow: z.r * 1.4 });
  return list;
}

// Neon buzzes, the broken lamp cuts out; the rest burn steady.
function flicker(s) {
  if (!s.buzz) return 1;
  const n = Math.sin(game.time * 13 + s.x) * Math.sin(game.time * 7.3 + s.z) * Math.sin(game.time * 2.1 + s.x * 0.7);
  return n > s.buzz ? 0.35 : 1;
}

// Cheap halo on the ground: distant lamps look lit too.
function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function glowGeometry(list) {
  return mergeGeometries(list.map((s, i) => {
    const g = new THREE.PlaneGeometry(s.glow * 2, s.glow * 2).rotateX(-Math.PI / 2).translate(s.x, 0.27 + (i % 7) * 0.001, s.z);
    const c = new THREE.Color(s.color);
    g.setAttribute('color', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [c.r, c.g, c.b]), 3));
    return g;
  }));
}

export function MapLights() {
  const scene = useThree((s) => s.scene);
  const moon = useRef();
  const hero = useRef();
  const pool = useRef([]);
  const spots = useRef([]);
  const feet = useMemo(() => Array.from({ length: SHADED }, () => new THREE.Object3D()), []);
  const target = useMemo(() => new THREE.Object3D(), []);
  const all = useMemo(() => sources(MAP), []);
  const lit = useMemo(() => all.filter((s) => s.lit !== false).map((s) => ({ ...s, d: 0 })), [all]);
  const glows = useMemo(() => glowGeometry(all), [all]);
  const glowMap = useMemo(glowTexture, []);

  // night instead of App's daytime background and fog
  useLayoutEffect(() => {
    scene.background = new THREE.Color(NIGHT);
    scene.fog = new THREE.Fog(NIGHT, 38, 86);
  }, [scene]);

  useFrame(() => {
    const f = game.cameraFocus, { spots: spotsEvery, moonEvery } = quality();
    const shade = moon.current.shadow;
    shade.autoUpdate = moonEvery === 1; // a kept shadow map keeps its own matrix too, so it still lines up
    if (gfx.frame % moonEvery === 0) shade.needsUpdate = true;
    const step = (RANGE * 2) / 2048 * 8; // keeps shadow edges from shimmering
    target.position.set(Math.round(f.x / step) * step, 0, Math.round(f.z / step) * step);
    moon.current.position.copy(target.position).add(SUN);
    hero.current.position.set(f.x + 1, 4.5, f.z + 1);

    // screen centre sits slightly beyond the dad; the nearest sources give real light, with a soft handover
    for (const s of lit) s.d = Math.hypot(s.x - f.x + 3, s.z - f.z + 3);
    lit.sort((a, b) => a.d - b.d);
    const cutoff = lit[POOL]?.d ?? Infinity;
    for (let i = 0; i < POOL; i++) {
      const light = pool.current[i];
      const s = lit[i];
      if (!s) { light.intensity = 0; continue; }
      light.position.set(s.x, s.y, s.z);
      light.color.set(s.color);
      light.intensity = s.power * 1.35 * flicker(s) * THREE.MathUtils.smoothstep(cutoff - s.d, 0, 6);
      gfx.lampPos[i].set(s.x, s.y, s.z, 9);
      gfx.lampColor[i].copy(light.color).multiplyScalar(light.intensity * 0.03);
      if (i < SHADED) { // the shadowed light fades into the plain one before the order changes
        const share = THREE.MathUtils.smoothstep((lit[SHADED]?.d ?? Infinity) - s.d, 0, 4);
        const spot = spots.current[i];
        if (spot.position.distanceToSquared(light.position) > 0.01 || gfx.frame % spotsEvery === 1) spot.shadow.needsUpdate = true;
        spot.position.copy(light.position);
        feet[i].position.set(s.x, 0, s.z);
        spot.color.copy(light.color);
        spot.intensity = light.intensity * share;
        light.intensity *= 1 - share;
      }
    }
  }, -6);

  return (
    <>
      <hemisphereLight args={['#6f8cc4', '#1d1a1c', (QUALITY.low ? 0.6 : 0.32) * LIFT]} />
      <directionalLight ref={(l) => { moon.current = l; gfx.moon = l; }} target={target} color="#86a8e4" intensity={0.5 * LIFT} castShadow
        shadow-mapSize={QUALITY.low ? [1024, 1024] : [START.moon, START.moon]} shadow-bias={-0.0006} shadow-normalBias={0.05} shadow-radius={USE.shadow ? 1.3 : 1}>
        <orthographicCamera attach="shadow-camera" args={[-RANGE, RANGE, RANGE, -RANGE, 1, 90]} />
      </directionalLight>
      <primitive object={target} />
      <pointLight ref={hero} color="#e4ecff" intensity={15} distance={13} decay={1.6} />
      {Array.from({ length: POOL }, (_, i) => (
        <pointLight key={i} ref={(l) => { pool.current[i] = l; }} distance={14} decay={1.8} intensity={0} />
      ))}
      {feet.map((foot, i) => (
        <group key={i}>
          <primitive object={foot} />
          <spotLight ref={(l) => { spots.current[i] = l; }} target={foot} angle={1.2} penumbra={0.6} distance={14} decay={1.8} intensity={0}
            castShadow shadow-mapSize={[512, 512]} shadow-bias={-0.003} shadow-normalBias={0.04} shadow-camera-near={0.7} shadow-radius={1.2} shadow-autoUpdate={false} />
        </group>
      ))}
      <mesh geometry={glows} renderOrder={1}>
        <meshBasicMaterial map={glowMap} vertexColors transparent opacity={0.11} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </mesh>
    </>
  );
}
