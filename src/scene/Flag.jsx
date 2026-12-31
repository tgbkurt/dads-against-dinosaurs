// A flag zone: the circle on the ground, the pole with its baby monitor and the D.A.D flag.
// The rules are in game/flags.js; this file only reads them.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { game } from '../game/state.js';
import { distanceTo, players } from '../game/dads.js';
import { flagSeconds } from '../game/flags.js';
import { BOSS, combat, COMBAT, contested, enemies } from '../game/combat.js';
import { curtainShape, REACH, ZONE, zoneBurst, zoneCurtain, zonePlane, zoneRing } from '../gfx/zoneRing.js';
import { NO_MIRROR_LAYER } from './uniforms.js';
import { painted, part, preload, useBaked, without } from './models.js';

const ART = `${import.meta.env.BASE_URL}assets/flag/dad-flag.webp`;
const WIDE = 3, HIGH = 2.3, TOP = 6; // metres; TOP is the upper edge of the raised flag
const LOW = 3.4; // upper edge before it is raised
const HOIST = 1.1, BURST = 1.3; // seconds
useTexture.preload(ART);
preload('DAD_PRP_BabyMonitor');

const cloth = new THREE.PlaneGeometry(WIDE, HIGH, 22, 8).translate(WIDE / 2, -HIGH / 2, 0);

// wind 0: a soaked flag hanging down the pole; 1: flying. gust: extra flapping right after it goes up.
function clothMaterial(map) {
  const u = { time: { value: 0 }, wind: { value: 0 }, gust: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.75, side: THREE.DoubleSide, alphaTest: 0.5 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', /* glsl */ `
        uniform float time, wind, gust;
        vec3 fly(vec3 q) {
          float s = q.x / ${WIDE.toFixed(1)}, sag = (1.0 - wind) * 1.12;
          float len = q.x * mix(0.62, 1.0, wind);
          float sway = sag * (1.0 - 0.25 * s) + 0.05 * sin(time * 1.3);
          float amp = (0.05 + 0.20 * wind + 0.22 * gust) * s;
          float phase = q.x * 2.3 - time * (1.6 + 4.4 * wind + 5.0 * gust) + q.y * 0.55;
          float fold = (1.0 - wind) * 0.16 * s * sin(q.y * 5.0 + q.x * 2.0); // wet folds
          return vec3(len * cos(sway), q.y * mix(0.86, 1.0, wind) - len * sin(sway) + 0.05 * wind * s * sin(phase * 0.6), amp * sin(phase) + 0.35 * amp * sin(phase * 2.1 + 1.0) + fold);
        }
        void main() {`)
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        vec3 here = fly(position);
        vec3 objectNormal = normalize(cross(fly(position + vec3(0.05, 0.0, 0.0)) - here, fly(position + vec3(0.0, 0.05, 0.0)) - here));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = here;');
  };
  m.customProgramCacheKey = () => 'dad-flag';
  return [m, u];
}

const metal = new THREE.MeshStandardMaterial({ color: '#8f959e', metalness: 0.7, roughness: 0.35 });
const plastic = painted(0.08, 0.05, 0.55);

// The monitor the kids sleep next to, taped to the pole. Its lamp tells the same story as the circle.
function Monitor({ lamp }) {
  const body = useBaked('DAD_PRP_BabyMonitor', 'body', without('Lamp'));
  const bulb = useBaked('DAD_PRP_BabyMonitor', 'lamp', part('Lamp'));
  return (
    <group position={[0.1, 1.75, 0.1]} rotation-y={Math.PI / 4}>
      <mesh geometry={body} material={plastic} castShadow />
      <mesh geometry={bulb} material={lamp} />
    </group>
  );
}

const ease = (now, to, dt, speed) => now + (to - now) * (1 - Math.exp(-dt * speed));
// up past the top and back, like a rope pulled hard
const snap = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const red = new THREE.Color(2.4, 0.25, 0.08), gold = new THREE.Color(2.2, 1.3, 0.25), green = new THREE.Color(0.3, 2, 0.6), off = new THREE.Color(0.12, 0.04, 0.03);

export function Flag({ zone }) {
  const map = useTexture(ART);
  const refs = { cloth: useRef(), burst: useRef(), curtain: useRef() };
  const made = useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const [flag, wind] = clothMaterial(map);
    return { flag, wind, ring: zoneRing(), burst: zoneBurst(), curtain: zoneCurtain(), lamp: new THREE.MeshBasicMaterial() };
  }, [map]);
  useEffect(() => () => ['flag', 'ring', 'burst', 'curtain', 'lamp'].forEach((n) => made[n].dispose()), [made]);
  const seen = useRef({ raised: null, at: -99, from: 0, last: 0 });

  useFrame(() => {
    const s = game.flags[zone.id], was = seen.current, t = game.time;
    const dt = Math.min(0.1, Math.max(0, t - was.last));
    was.last = t;
    if (s.raised && !was.raised) Object.assign(was, { at: was.raised === false ? t : -99, from: refs.cloth.current.position.y });
    was.raised = s.raised;
    // Overtime: the flag is up but not safe, and the ring is its clock (combat.js)
    const run = combat.overtime?.zone === zone.id ? combat.overtime : null;
    const k = run ? run.progress / run.seconds : s.progress / flagSeconds(zone);
    const inside = (!!run || (!s.raised && !s.locked)) && players().some((d) => !d.self.down && distanceTo(d, zone.x, zone.z) < zone.r);
    const share = run?.share ?? 1; // 1, slowed or 0
    const stuck = inside && (run ? share === 0 : contested(zone));
    const safe = s.raised && !run;

    const guarded = COMBAT && zone.final && !s.raised && enemies.some((e) => e.type === BOSS && e.active && e.state !== 'die');

    const u = made.ring.uniforms;
    u.time.value = t;
    u.r.value = zone.r;
    u.k.value = safe ? 0 : k;
    const blocked = run && inside ? 1 - share : stuck ? 1 : 0; // a slowed Overtime shows half the stripes
    for (const [name, on] of [['filling', inside && !stuck], ['blocked', blocked], ['safe', safe], ['locked', s.locked], ['guarded', guarded], ['hold', !!run], ['away', !!run && !inside]]) u[name].value = ease(u[name].value, Number(on), dt, 9);
    u.color.value.lerp(safe ? ZONE.safe : s.locked ? ZONE.locked : ZONE.open, 1 - Math.exp(-dt * 6));

    // the flag follows the gauge half way up, then goes to the top in one pull
    const since = t - was.at, hoist = Math.min(1, since / HOIST);
    const { cloth: flag, burst, curtain } = refs;
    flag.current.position.y = s.raised ? was.from + (TOP - was.from) * snap(hoist) : ease(flag.current.position.y, LOW + k * 1.5, dt, 6);
    flag.current.rotation.y = Math.PI / 4 + 0.16 * Math.sin(t * 0.7 + zone.x); // towards the camera
    const { wind } = made;
    wind.time.value = t + zone.x;
    wind.wind.value = ease(wind.wind.value, s.raised ? 1 : s.locked ? 0 : 0.12 + 0.55 * k, dt, 4);
    wind.gust.value = s.raised ? Math.max(0, 1 - since / 2.6) : 0;
    made.flag.emissiveIntensity = s.raised ? 0.42 + 1.1 * Math.max(0, 1 - since / 1.2) : s.locked ? 0.1 : 0.24;

    const b = since / BURST;
    burst.current.visible = b < 1;
    made.burst.uniforms.k.value = b;
    const c = made.curtain.uniforms;
    c.color.value.copy(u.color.value);
    c.a.value = (0.10 + 0.22 * u.filling.value + 0.1 * u.blocked.value) * (1 - u.locked.value) + 0.9 * Math.max(0, 1 - since / 1.1);
    curtain.current.scale.y = 0.8 + 0.7 * u.filling.value + 3.5 * Math.max(0, 1 - since / 0.9);

    const blink = Math.sin(t * (stuck ? 16 : 3 + 9 * k)) > 0;
    made.lamp.color.copy(safe ? green : s.locked ? off : blink || (!inside && Math.sin(t * 2) > 0.6) ? (stuck ? red : gold) : off);
  });

  return (
    <group position={[zone.x, 0, zone.z]}>
      <mesh geometry={zonePlane} material={made.ring} position-y={0.3} scale={[zone.r, 1, zone.r]} renderOrder={1} layers={NO_MIRROR_LAYER} />
      <mesh ref={refs.burst} geometry={zonePlane} material={made.burst} position-y={0.36} scale={[zone.r * REACH, 1, zone.r * REACH]} renderOrder={3} visible={false} layers={NO_MIRROR_LAYER} />
      <mesh ref={refs.curtain} geometry={curtainShape} material={made.curtain} position-y={0.3} scale={[zone.r - 0.25, 1, zone.r - 0.25]} renderOrder={4} layers={NO_MIRROR_LAYER} />
      <mesh ref={refs.cloth} geometry={cloth} material={made.flag} position={[0, LOW, 0]} frustumCulled={false} />
      <mesh material={metal} position-y={TOP + 0.35}><sphereGeometry args={[0.16, 12, 8]} /></mesh>
      <Monitor lamp={made.lamp} />
    </group>
  );
}
