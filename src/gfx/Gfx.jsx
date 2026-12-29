// Single entry point of the visual systems: App renders <Gfx />.
import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { game } from '../game/state.js';
import { QUALITY } from '../config.js';
import { MAP } from '../level/maps/index.js';
import { gfx, USE } from './look.js';
import { groundNoise } from './noise.js';
import { shoreTexture } from './shore.js';
import { loadGroundMaps } from './groundMaps.js';
import { Grass } from './Grass.jsx';
import { EdgeProps } from './EdgeProps.jsx';
import { installSoftShadows } from './softShadows.js';
import { installSafeLight } from './safeLight.js';
import { Mirror } from './Mirror.jsx';
import { Sea } from './Sea.jsx';
import { Sparks } from './Sparks.jsx';
import { MapRain } from './MapRain.jsx';
import { Silhouettes } from './silhouette.js';
import { ease, refreshQuality, stepDown, useQuality } from './quality.js';

if (MAP) { // the Gastown test area keeps its own look
  gfx.uNoise.value = groundNoise();
  gfx.uShore.value = shoreTexture(MAP);
  if (USE.tex) loadGroundMaps();
  if (USE.shadow) installSoftShadows();
  if (USE.safe) installSafeLight();
}
if (import.meta.env.DEV) window.__gfx = gfx; // read by automated tests

// Night sky, computed once, so metal, glass and wet surfaces have something to reflect.
function NightSky() {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    const sky = new THREE.Scene();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; void main() {
        vec3 n = normalize(d);
        vec3 c = mix(vec3(0.10, 0.09, 0.10), vec3(0.05, 0.09, 0.19), smoothstep(-0.1, 0.5, n.y));
        c += vec3(0.55, 0.32, 0.14) * smoothstep(0.22, 0.0, abs(n.y - 0.05)) * (0.5 + 0.5 * sin(atan(n.x, n.z) * 5.0));
        c += vec3(3.0, 3.8, 5.2) * smoothstep(0.985, 0.997, dot(n, normalize(vec3(-18.0, 34.0, 14.0))));
        gl_FragColor = vec4(c, 1.0); }`,
    }));
    sky.add(dome);
    const pmrem = new THREE.PMREMGenerator(gl);
    const rt = pmrem.fromScene(sky, 0.02);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.38;
    pmrem.dispose();
    return () => { scene.environment = null; rt.dispose(); };
  }, [gl, scene]);
  return null;
}

// Slow for a while: under 48 fps a small saving nobody sees, under 38 fps a lower graphics level. See quality.js.
export function Gfx() {
  const slow = useRef(0), crawl = useRef(0), rest = useRef(0), long = useRef(0);
  const { tufts } = useQuality();
  useFrame((_, delta) => {
    gfx.uTime.value = game.time;
    gfx.frame++;
    refreshQuality();
    long.current = delta > 0.25 ? long.current + 1 : 0;
    if (long.current === 1 || long.current === 2 || game.time < 4) return; // ignore tab switches and first load
    rest.current -= delta;
    if (rest.current > 0) return; // a change needs a moment to show
    slow.current = Math.max(0, slow.current + (delta > 1 / 48 ? delta : -delta));
    crawl.current = Math.max(0, crawl.current + (delta > 1 / 38 ? delta : -delta));
    if (crawl.current > 4) {
      crawl.current = 0;
      if (stepDown()) rest.current = 3;
    } else if (slow.current > 2.5) { ease(); slow.current = 0; }
  }, -8);
  return (
    <>
      {USE.env && <NightSky />}
      {USE.wet && !QUALITY.low && <Mirror />}
      {USE.sea && MAP.waters.length > 0 && <Sea />}
      {USE.sparks && <Sparks />}
      {USE.rain && <MapRain />}
      {USE.rim && <Silhouettes />}
      {USE.tufts && !QUALITY.low && tufts > 0 && <Grass />}
      {USE.edges && <EdgeProps />}
    </>
  );
}
