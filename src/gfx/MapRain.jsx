// Night rain: falling streaks and splashes on the ground. Lamps, shots and the flashlight's reach light them up;
// away from light the rain is barely visible, so it never hides the fight.
import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { game } from '../game/state.js';
import { seeded } from '../level/random.js';
import { CAMERA, QUALITY } from '../config.js';
import { gfx, LAMPS } from './look.js';
import { quality } from './quality.js';

const DROPS = QUALITY.low ? 1500 : 6500, SPLASHES = QUALITY.low ? 0 : 1800;
const BOX = new THREE.Vector3(56, 24, 56);

const lit = /* glsl */ `
  uniform vec4 uLampPos[${LAMPS + 1}]; uniform vec3 uLampColor[${LAMPS + 1}];
  vec3 lampLight(vec3 p) {
    vec3 sum = vec3(0.0);
    for (int k = 0; k < ${LAMPS + 1}; k++) {
      vec3 d = uLampPos[k].xyz - p;
      float r2 = dot(d, d), w = max(0.0, 1.0 - r2 / 100.0);
      sum += uLampColor[k] * w * w / (r2 * 0.12 + 1.0);
    }
    return sum;
  }`;

function instanced(count, corners, seed) {
  const rng = seeded(seed);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, rng), 4));
  g.instanceCount = count;
  return g;
}

export function MapRain() {
  const [fall, splash] = useMemo(() => {
    const yaw = THREE.MathUtils.degToRad(CAMERA.yawDeg);
    const uniforms = {
      uTime: gfx.uTime, uFocus: { value: game.cameraFocus }, uBox: { value: BOX }, uLampPos: { value: gfx.lampPos }, uLampColor: { value: gfx.lampColor },
      uRight: { value: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)) },
    };
    const common = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms };
    const streaks = new THREE.ShaderMaterial({
      ...common,
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; uniform float uTime; uniform vec3 uFocus, uBox, uRight; varying vec3 vColor; varying float vAcross;
        ${lit}
        void main() {
          vec3 fall = vec3(-3.4, -21.0 - aSeed.w * 7.0, 1.6);
          vec3 p = aSeed.xyz * uBox + fall * uTime;
          vec3 base = vec3(uFocus.x, 0.0, uFocus.z) - uBox * vec3(0.5, 0.0, 0.5);
          p = base + mod(p - base, uBox);
          vec3 light = vec3(0.030, 0.040, 0.056) + lampLight(p) * 0.55;
          p += uRight * position.x * 0.022 - normalize(fall) * position.y * (0.7 + aSeed.w * 0.8);
          vColor = light * (0.4 + 0.6 * aSeed.w) * position.y;
          vAcross = position.x * 2.0;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying vec3 vColor; varying float vAcross; void main() { gl_FragColor = vec4(vColor * (1.0 - vAcross * vAcross), 1.0); }',
    });
    const rings = new THREE.ShaderMaterial({
      ...common,
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; uniform float uTime; uniform vec3 uFocus; varying vec3 vColor; varying vec2 vQ; varying float vK;
        ${lit}
        void main() {
          float beat = uTime * (2.6 + aSeed.w) + aSeed.z * 9.0, n = floor(beat);
          vK = beat - n;
          vec2 at = fract(aSeed.xy + n * vec2(0.618, 0.382)) * 46.0; // a new place for every drop
          vec2 base = uFocus.xz - 23.0;
          at = base + mod(at - base, 46.0);
          vec3 p = vec3(at.x, 0.29, at.y);
          vColor = (vec3(0.035, 0.046, 0.062) + lampLight(p) * 0.45) * (1.0 - vK);
          vQ = position.xz * 2.0;
          p.xz += position.xz * (0.07 + 0.20 * vK);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying vec3 vColor; varying vec2 vQ; varying float vK; void main() { float r = length(vQ); gl_FragColor = vec4(vColor * (smoothstep(0.25, 0.0, abs(r - 0.7)) + smoothstep(0.5, 0.0, r) * 2.0 * step(vK, 0.3)), 1.0); }',
    });
    return [
      { geometry: instanced(DROPS, [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 5), material: streaks },
      { geometry: instanced(Math.max(SPLASHES, 1), [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5], 9), material: rings },
    ];
  }, []);

  useFrame(() => { // lighter rain on lower graphics levels
    const share = quality().rain;
    fall.geometry.instanceCount = Math.round(DROPS * share);
    splash.geometry.instanceCount = Math.round(SPLASHES * share);
  }, -8);

  return (
    <>
      <mesh {...fall} frustumCulled={false} layers={1} renderOrder={4} />
      {SPLASHES > 0 && <mesh {...splash} frustumCulled={false} layers={1} renderOrder={3} />}
    </>
  );
}
