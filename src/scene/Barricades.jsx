// Draws the wave mode's barricades by their state (game/waves.js) and keeps the physics in step.
// To read at night: the models shine a little by themselves, and the ground under each section is outlined
// (pale while whole, amber once damaged, marching gold dashes where one is gone and can be rebuilt).
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { addWall } from '../game/physics.js';
import { game } from '../game/state.js';
import { Prop } from './MapLevel.jsx';
import { NO_MIRROR_LAYER } from './uniforms.js';

const STATES = ['whole', 'damaged', 'wrecked'];
// the share of its own colour each state shines with: the wreck is low, dark wood and needs the most
const GLOW = { whole: 0.3, damaged: 0.4, wrecked: 0.9 };
const EDGE = { whole: ['#ffdca8', 0.34], damaged: ['#ff9a2e', 0.7], wrecked: ['#ffc53d', 0.95] };

const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const lifted = new Map(); // shared material and glow -> the barricade's own copy

function shine(material, glow) {
  const key = material.uuid + glow;
  if (!lifted.has(key)) {
    const own = material.clone();
    own.onBeforeCompile = material.onBeforeCompile; // rain and dirt (gfx/grime.js): clone() leaves them behind
    own.customProgramCacheKey = material.customProgramCacheKey;
    own.emissive.copy(material.color);
    own.emissiveIntensity = glow;
    lifted.set(key, own);
  }
  return lifted.get(key);
}

function outline() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, size: { value: new THREE.Vector2() }, color: { value: new THREE.Color() }, strength: { value: 0 }, gone: { value: 0 } },
    vertexShader: 'uniform vec2 size; varying vec2 p; void main() { p = position.xz * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float time, strength, gone; uniform vec2 size; uniform vec3 color; varying vec2 p;
      void main() {
        vec2 in2 = size * 0.5 - abs(p); float edge = min(in2.x, in2.y); // metres in from the rim
        float line = smoothstep(0.0, 0.03, edge) * (1.0 - smoothstep(0.15, 0.18, edge));
        float dash = step(0.42, fract((p.x + p.y) / 0.6 - time * 0.8));
        line *= mix(1.0, dash, gone);
        float fill = gone * (0.10 + 0.08 * sin(time * 4.0)) * step(0.0, edge);
        float a = max(line, fill) * strength;
        gl_FragColor = vec4(color * (1.0 + 0.8 * gone), a);
      }`,
  });
}

function Barricade({ section }) {
  const group = useRef(), looks = useRef({}), bar = useRef(), wall = useRef(null), lit = useRef(new Set());
  const edge = useMemo(outline, []);
  useEffect(() => () => edge.dispose(), [edge]);
  const turn = section.w < section.d ? Math.PI / 2 : 0; // the models are long along X
  useEffect(() => () => { wall.current?.(); wall.current = null; }, [section]);
  useFrame(() => {
    const standing = section.state !== 'wrecked'; // what is left of a wrecked one can be walked over
    if (standing && !wall.current) wall.current = addWall({ x: section.x, y: 1.5, z: section.z, hx: section.w / 2, hy: 1.5, hz: section.d / 2 });
    if (!standing && wall.current) { wall.current(); wall.current = null; }
    for (const state of STATES) if (looks.current[state]) looks.current[state].visible = section.state === state;
    const hit = game.time - section.hitAt < 0.18;
    group.current.position.set(hit ? Math.sin(game.time * 70) * 0.05 : 0, 0, 0);
    for (const state of STATES) { // once each, when its model has arrived
      if (lit.current.has(state)) continue;
      looks.current[state]?.traverse((o) => {
        if (!o.isMesh) return;
        o.material = shine(o.material, GLOW[state]);
        lit.current.add(state);
      });
    }
    const [color, strength] = EDGE[section.state], u = edge.uniforms;
    u.time.value = game.time;
    u.size.value.set(section.w + 0.5, section.d + 0.5);
    u.color.value.set(color);
    u.strength.value = strength * (section.state === 'damaged' ? 0.8 + 0.2 * Math.sin(game.time * 5) : 1);
    u.gone.value = section.state === 'wrecked' ? 1 : 0;
    bar.current.visible = section.repair > 0;
    bar.current.scale.x = Math.max(0.001, section.repair);
  }, -8.3);
  return (
    <>
      <group ref={group}>
        {STATES.map((state) => (
          <group key={state} ref={(g) => { looks.current[state] = g; }} visible={section.state === state}>
            {section.models[state] && <Prop moves name={section.models[state]} x={section.x} z={section.z} rot={turn} />}
          </group>
        ))}
      </group>
      <mesh geometry={plane} material={edge} position={[section.x, 0.29, section.z]} scale={[section.w + 0.5, 1, section.d + 0.5]} renderOrder={2} layers={NO_MIRROR_LAYER} />
      <mesh ref={bar} position={[section.x, 1.8, section.z]} rotation-y={turn} visible={false}>
        <boxGeometry args={[2.4, 0.12, 0.12]} />
        <meshBasicMaterial color={[0.3, 1.3, 0.5]} />
      </mesh>
    </>
  );
}

export function Barricades({ sections }) {
  return sections.map((section) => <Barricade key={section.id} section={section} />);
}
