// Gun effects: muzzle flash, sparks, smoke, shell cases (the bullets are in scene/Shots.jsx). The GPU computes the motion;
// all in one draw call (premultiplied alpha: alpha 0 adds light, 1 covers).
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { game } from '../game/state.js';
import { combat } from '../game/combat.js';
import { stats } from '../game/progress.js';
import { gfx, LAMPS } from './look.js';

const MAX = 1024;
const SPARK = 0, SMOKE = 1, FLASH = 2, SHELL = 3;
const dir = new THREE.Vector3(), side = new THREE.Vector3();
const rnd = (a, b) => a + Math.random() * (b - a);

function build() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const attr = (name, size) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * size), size).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
    return a;
  };
  const buffers = { from: attr('aFrom', 3), speed: attr('aSpeed', 3), info: attr('aInfo', 4) }; // info: birth, life, size, kind
  buffers.info.array.fill(-99);
  g.instanceCount = MAX;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uNow: { value: 0 }, uNoise: gfx.uNoise },
    vertexShader: /* glsl */ `
      attribute vec3 aFrom, aSpeed; attribute vec4 aInfo; uniform float uNow;
      varying vec2 vQ; varying float vK, vKind, vSeed;
      void main() {
        float age = uNow - aInfo.x, k = age / aInfo.y, kind = aInfo.w;
        vQ = position.xy; vK = k; vKind = kind; vSeed = fract(aInfo.x * 7.31 + aFrom.x + aSpeed.x);
        if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 p = aFrom, v = aSpeed;
        float size = aInfo.z;
        if (kind == 1.0) { p += v * (1.0 - exp(-age * 3.0)) / 3.0 + vec3(0.25, 0.55, 0.1) * age; size *= 1.0 + 3.5 * sqrt(k); }
        else if (kind == 0.0) { p += v * (1.0 - exp(-age * 2.5)) / 2.5; p.y -= 5.0 * age * age; p.y = max(p.y, 0.28); }
        else if (kind == 3.0) { p += v * age; p.y -= 4.9 * age * age; p.y = p.y < 0.3 ? 0.3 + abs(sin(age * 14.0)) * 0.18 * (1.0 - k) : p.y; }
        else p += v * age;
        vec4 view = viewMatrix * vec4(p, 1.0);
        if (kind == 0.0) { // streak along the velocity
          vec3 vv = v * exp(-age * 2.5) - vec3(0.0, 10.0 * age, 0.0);
          vec2 d = (viewMatrix * vec4(vv, 0.0)).xy;
          float len = length(d);
          d = len > 0.001 ? d / len : vec2(1.0, 0.0);
          float stretch = size + len * 0.018;
          view.xy += d * position.x * stretch + vec2(-d.y, d.x) * position.y * size;
        } else {
          float a = vSeed * 6.28 + (kind == 3.0 ? age * 20.0 : age * 0.6);
          view.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * size * (kind == 3.0 ? vec2(1.0, 0.4) : vec2(1.0));
        }
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoise; varying vec2 vQ; varying float vK, vKind, vSeed;
      void main() {
        float r = length(vQ), left = 1.0 - vK;
        float kind = floor(vKind + 0.5); // interpolation can turn 1.0 into 0.99999
        if (kind == 0.0) {
          float a = smoothstep(1.0, 0.0, abs(vQ.y)) * smoothstep(1.0, 0.2, abs(vQ.x)) * left;
          gl_FragColor = vec4(mix(vec3(3.0, 0.7, 0.1), vec3(7.0, 4.6, 2.0), left * left) * a, 0.0);
        } else if (kind == 1.0) {
          float n = texture2D(uNoise, vQ * 0.22 + vSeed).r;
          float a = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.9) * left * left * 0.34;
          gl_FragColor = vec4(vec3(0.20, 0.22, 0.26) * a, a);
        } else if (kind == 2.0) {
          float angle = atan(vQ.y, vQ.x);
          float star = 0.35 + 0.65 * pow(abs(cos(angle * 2.5 + vSeed * 6.0)), 6.0);
          float a = smoothstep(star, 0.0, r) * left;
          gl_FragColor = vec4(mix(vec3(2.0, 0.7, 0.12), vec3(3.6, 2.6, 1.4), smoothstep(0.4, 0.0, r)) * a, 0.0);
        } else {
          float a = step(r, 1.3) * smoothstep(0.0, 0.2, left);
          gl_FragColor = vec4(vec3(1.1, 0.72, 0.22) * a, a);
        }
      }`,
  });
  return { g, material, buffers };
}

export function Sparks() {
  const { g, material, buffers } = useMemo(build, []);
  const light = useRef();
  const state = useRef({ next: 0, last: -1, flash: -1 });

  useFrame(() => {
    const s = state.current, now = game.time;
    material.uniforms.uNow.value = now;
    const emit = (kind, x, y, z, vx, vy, vz, life, size) => {
      const i = s.next++ % MAX;
      buffers.from.setXYZ(i, x, y, z);
      buffers.speed.setXYZ(i, vx, vy, vz);
      buffers.info.setXYZW(i, now, life, size, kind);
    };
    const before = s.next, m = combat.muzzle;
    for (const shot of combat.shots) {
      if (shot.at <= s.last) continue;
      dir.set(shot.x - m.x, shot.y - m.y, shot.z - m.z);
      dir.normalize();
      side.set(dir.z, 0, -dir.x);
      emit(FLASH, m.x + dir.x * 0.15, m.y, m.z + dir.z * 0.15, 0, 0, 0, 0.055, rnd(0.4, 0.6));
      for (let i = 0; i < 4; i++) emit(SPARK, m.x, m.y, m.z, dir.x * rnd(5, 12) + rnd(-2, 2), rnd(0, 2.5), dir.z * rnd(5, 12) + rnd(-2, 2), rnd(0.1, 0.25), 0.022);
      emit(SMOKE, m.x + dir.x * 0.3, m.y, m.z + dir.z * 0.3, dir.x * 2, 0.4, dir.z * 2, rnd(0.5, 0.9), rnd(0.16, 0.26));
      emit(SHELL, m.x - dir.x * 0.5, m.y, m.z - dir.z * 0.5, side.x * rnd(1.2, 2.2), rnd(1.6, 2.6), side.z * rnd(1.2, 2.2), 1.3, 0.055);
      for (let i = 0; i < 9; i++) emit(SPARK, shot.x, shot.y, shot.z, rnd(-5, 5) - dir.x * 3, rnd(1, 6), rnd(-5, 5) - dir.z * 3, rnd(0.2, 0.5), 0.026);
      emit(SMOKE, shot.x, shot.y, shot.z, -dir.x, 0.6, -dir.z, 0.55, 0.3);
      s.flash = now;
    }
    for (const shot of combat.shots) s.last = Math.max(s.last, shot.at);
    if (s.next !== before) for (const b of Object.values(buffers)) b.needsUpdate = true;

    // the flash lights the surroundings and the fog; the light always exists so shaders never recompile
    const glow = Math.max(0, 1 - (now - s.flash) / 0.09);
    light.current.position.copy(m);
    light.current.intensity = 30 * glow;
    light.current.color.set(stats.line ? '#6fd0ff' : '#ffb060'); // the energy bolt is cold blue
    gfx.lampPos[LAMPS].set(m.x, m.y, m.z, 7);
    if (stats.line) gfx.lampColor[LAMPS].setRGB(0.4 * glow, 1.3 * glow, 2 * glow);
    else gfx.lampColor[LAMPS].setRGB(2 * glow, 1.1 * glow, 0.45 * glow);
  }, -5);

  return (
    <>
      <mesh geometry={g} material={material} frustumCulled={false} renderOrder={5} layers={1} />
      <pointLight ref={light} color="#ffb060" distance={11} decay={1.7} intensity={0} />
    </>
  );
}
