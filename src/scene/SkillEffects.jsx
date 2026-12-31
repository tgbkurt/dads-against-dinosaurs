// Draws the ground warnings, paint balls, blasts, the dash and the two abilities.
// The logic lives in game/combat.js and game/skills.js.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { game } from '../game/state.js';
import { combat, REVIVE, wayToVan } from '../game/combat.js';
import { dads, distanceTo, lead, players } from '../game/dads.js';
import { settings } from '../game/settings.js';
import { hazard, vents, world } from '../game/world.js';
import { ZONE, zoneRing } from '../gfx/zoneRing.js';
import { BossMarks } from './BossMarks.jsx';
import { painted, part, preload, useBaked, without } from './models.js';

const square = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

// One material per mark, since each has its own fill. p runs from -1 to 1 across the square; m is p in metres.
const ground = (fragment, uniforms = {}) => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { size: { value: new THREE.Vector2(1, 1) }, k: { value: 0 }, fade: { value: 1 }, color: { value: new THREE.Color() }, ...uniforms },
  vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec2 size; uniform float k, fade; uniform vec3 color; varying vec2 p; void main() { vec2 m = p * size; float a; ${fragment} gl_FragColor = vec4(color, a * fade); }`,
});

// A red outline that fills up; it hits when full.
const circle = `
  float r = length(p); if (r > 1.0) discard;
  a = 0.16 + 0.34 * step(r, k) + 0.6 * smoothstep(0.14, 0.07, (1.0 - r) * size.x);`;
const lane = `
  float edge = min((1.0 - abs(p.x)) * size.x, (1.0 - abs(p.y)) * size.y);
  float arrows = step(0.62, fract((m.y - abs(m.x) * 0.9) * 0.55));
  a = 0.14 + 0.3 * step(p.y * 0.5 + 0.5, k) + 0.16 * arrows + 0.6 * smoothstep(0.14, 0.07, edge);`;
// Expanding rings and the wind of the leaf blower.
const ring = `
  float r = length(p); if (r > 1.0) discard;
  a = (smoothstep(k - 0.35, k, r) * step(r, k) + 0.25 * step(r, k)) * (1.0 - k * k);`;
const wind = `
  float r = length(p); float t = abs(atan(p.x, p.y)); if (r > 1.0 || t > 0.85) discard;
  float w = atan(p.x, p.y);
  float puff = 0.5 + 0.5 * sin(w * 21.0 + sin(r * 11.0 - k * 9.0) * 1.7);
  float gust = 0.5 + 0.5 * sin(r * 26.0 - k * 30.0 + sin(w * 7.0) * 2.0);
  a = 0.5 * (0.35 + 0.65 * puff * gust) * smoothstep(k * 1.5 - 0.75, k * 1.5 - 0.15, r) * smoothstep(k * 1.5, k * 1.5 - 0.12, r) * (1.0 - k) * smoothstep(0.85, 0.5, t);`;

/** `count` flat marks; `list` gives what to show this frame, `place` sets one of them up. */
function Marks({ count, shader, list, place, order = 2 }) {
  const refs = useRef([]);
  const materials = useMemo(() => Array.from({ length: count }, () => (typeof shader === 'function' ? shader() : ground(shader))), [count, shader]);
  useFrame(() => {
    const items = list();
    refs.current.forEach((mesh, i) => {
      if (!mesh) return;
      mesh.visible = i < items.length;
      if (mesh.visible) place(mesh, mesh.material.uniforms, items[i]);
    });
  }, -8.2);
  return materials.map((m, i) => <mesh key={i} ref={(r) => { refs.current[i] = r; }} geometry={square} material={m} frustumCulled={false} renderOrder={order} visible={false} />);
}

const share = (w) => Math.min(1, (game.time - w.from) / (w.full ?? w.until - w.from));
const circles = () => combat.warnings.filter((w) => w.r && !w.boss); // the bosses' are drawn in BossMarks.jsx
const lanes = () => combat.warnings.filter((w) => w.len && !w.boss);
function placeCircle(mesh, u, w) {
  mesh.position.set(w.x, 0.34, w.z);
  mesh.scale.setScalar(w.r);
  u.size.value.set(w.r, w.r);
  u.k.value = share(w);
  u.color.value.setRGB(1.6, 0.16, 0.06);
}
function placeLane(mesh, u, w) {
  mesh.position.set(w.x + Math.sin(w.angle) * w.len * 0.5, 0.34, w.z + Math.cos(w.angle) * w.len * 0.5);
  mesh.rotation.y = w.angle;
  mesh.scale.set(w.width, 1, w.len / 2);
  u.size.value.set(w.width, w.len / 2);
  u.k.value = share(w);
  u.color.value.setRGB(1.6, 0.16, 0.06);
}

const BLAST = { fire: [2.6, 0.8, 0.12, 0.45], ice: [0.12, 0.62, 1.25, 0.6], paint: [1.9, 0.25, 1.3, 0.45], call: [1.8, 1.3, 0.3, 0.9], steam: [0.9, 0.9, 0.95, 0.5], water: [0.25, 0.75, 1.15, 0.6] };
const blasts = () => combat.blasts.filter((b) => !b.boss && game.time - b.at < BLAST[b.kind][3]);
function placeBlast(mesh, u, b) {
  const [red, green, blue, seconds] = BLAST[b.kind];
  mesh.position.set(b.x, 0.42, b.z);
  mesh.scale.setScalar(b.r);
  u.fade.value = settings.effects;
  u.k.value = 1 - (1 - (game.time - b.at) / seconds) ** 2;
  u.color.value.setRGB(red, green, blue);
}

// The minivan: a green circle that fills while he gets in, and arrows on the ground that show the way.
const chevron = `
  float d = abs(p.y + abs(p.x) * 0.8 - 0.25);
  a = 0.85 * smoothstep(0.24, 0.14, d) * step(abs(p.x), 0.85) * k;`;
const van = () => (combat.escape && !combat.won ? [combat.escape] : []);
// the same circle as a flag zone (gfx/zoneRing.js)
function zone(u, r, k, color, at) {
  u.time.value = game.time;
  u.r.value = r;
  u.k.value = k;
  u.filling.value = players().some((d) => !d.self.down && distanceTo(d, at.x, at.z) < r) ? 1 : 0;
  u.color.value.copy(color);
}
function placeVan(mesh, u, v) {
  mesh.position.set(v.x, 0.33, v.z);
  mesh.scale.setScalar(v.r);
  zone(u, v.r, v.progress, ZONE.safe, v);
}
let way = [], wayAt = -1;
function arrows() {
  if (!combat.escape || combat.won || combat.dead) return [];
  if (game.time - wayAt > 0.12 || game.time < wayAt) {
    wayAt = game.time;
    const { x, z } = game.player.position, all = wayToVan(x, z, 17);
    way = [];
    for (let i = 3; i + 2 < all.length; i += 2) way.push({ x: all[i][0], z: all[i][1], angle: Math.atan2(all[i + 2][0] - all[i - 2][0], all[i + 2][1] - all[i - 2][1]), n: way.length });
  }
  return way;
}
function placeArrow(mesh, u, c) {
  mesh.position.set(c.x, 0.35, c.z);
  mesh.rotation.y = c.angle;
  mesh.scale.setScalar(0.62);
  u.k.value = 0.35 + 0.65 * Math.max(0, Math.sin(game.time * 7 - c.n * 0.9)); // a wave running towards the van
  u.color.value.setRGB(0.3, 1.5, 0.55);
}

// Hazards while they are quiet: an iron cover with a coloured rim, or a dark patch of mud.
const cover = `
  float r = length(p); if (r > 1.0) discard;
  float bars = step(0.5, fract(p.x * 4.0)) * step(r, 0.66);
  a = mix(0.75, 0.95, bars) * smoothstep(1.0, 0.94, r);
  if (r > 0.78) { gl_FragColor = vec4(color * (0.55 + 0.45 * sin(k)), a * fade); return; }
  if (bars < 0.5) { gl_FragColor = vec4(0.05, 0.055, 0.06, a * fade); return; }
  gl_FragColor = vec4(0.012, 0.012, 0.015, a * fade); return;`;
const mud = `
  float w = atan(p.x, p.y), r = length(p) * (1.0 + 0.1 * sin(w * 3.0 + k) + 0.06 * sin(w * 7.0 + k * 2.0));
  if (r > 1.0) discard;
  float ripple = 0.5 + 0.5 * sin(r * 17.0 + sin(w * 2.0 + k) * 0.8);
  a = 0.86 * smoothstep(1.0, 0.8, r);
  gl_FragColor = vec4(color * (0.88 + 0.24 * ripple), a * fade); return;`;
const RIM = { water: [0.1, 0.45, 0.8], steam: [0.5, 0.5, 0.45], fire: [0.8, 0.12, 0.05] };
const hazards = () => (hazard?.kind === 'fire' ? [] : vents); // the firecrackers are crates (Crates)
function placeHazard(mesh, u, v) {
  const muddy = hazard.kind === 'mud', size = muddy ? hazard.r : 0.75;
  mesh.position.set(v.x, 0.31, v.z);
  mesh.scale.setScalar(size);
  u.k.value = muddy ? v.x : game.time * 3 + v.x;
  u.color.value.setRGB(...(muddy ? [0.1, 0.055, 0.024] : RIM[hazard.kind]));
}

// A side job: a blue circle that fills while he works on it. The elite carries his around with him.
const jobs = () => (world.job && !combat.dead ? [world.job] : []);
function placeJob(mesh, u, job) {
  const r = job.r || 1.5;
  mesh.position.set(job.x, 0.33, job.z);
  mesh.scale.setScalar(r);
  zone(u, r, job.progress, ZONE.job, job);
}

const alarmOn = new THREE.Color(2.4, 0.5, 0.05), alarmOff = new THREE.Color(0.25, 0.05, 0.01);
function JobThing() {
  const box = useRef(), alarm = useRef(), beam = useRef();
  const ice = useBaked('DAD_PRP_IceCooler');
  useFrame(() => {
    const { job } = world;
    box.current.visible = job?.kind === 'cooler';
    alarm.current.visible = job?.kind === 'alarm';
    beam.current.visible = !!job && !combat.dead;
    if (!job) return;
    for (const ref of [box, alarm]) ref.current.position.set(job.x, 0.3, job.z);
    box.current.rotation.y = 0.5;
    alarm.current.children[1].material.color.copy(Math.sin(game.time * 12) > 0 ? alarmOn : alarmOff);
    beam.current.position.set(job.x, 5, job.z);
    beam.current.material.opacity = 0.13 + 0.05 * Math.sin(game.time * 5);
  }, -8.2);
  return (
    <>
      <group ref={box} visible={false}>
        <mesh geometry={ice} material={cooled} position-y={0.38} scale={1.3} castShadow />
      </group>
      <group ref={alarm} visible={false}>
        <mesh castShadow position-y={0.6}><cylinderGeometry args={[0.12, 0.3, 1.2, 10]} /><meshStandardMaterial color="#2b2f38" roughness={0.6} /></mesh>
        <mesh position-y={1.35}><sphereGeometry args={[0.24, 14, 10]} /><meshBasicMaterial /></mesh>
      </group>
      <mesh ref={beam} visible={false} renderOrder={4}>
        <cylinderGeometry args={[0.35, 0.6, 10, 16, 1, true]} />
        <meshBasicMaterial color={[0.45, 1.1, 1.4]} transparent depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
    </>
  );
}

const WIND = 0.55;
const winds = () => dads.filter((d) => d.ability.id === 'blower' && game.time - d.skills.abilityAt < WIND);
function placeWind(mesh, u, { ability, skills, body: { position } }) {
  mesh.position.set(position.x, 0.8, position.z);
  mesh.rotation.y = skills.abilityAngle;
  mesh.scale.setScalar(ability.range);
  u.fade.value = settings.effects;
  u.k.value = (game.time - skills.abilityAt) / WIND;
  u.color.value.setRGB(0.95, 1.05, 0.9);
}

// Things in the air: paint balls and the cooler, on an arc.
const dummy = new THREE.Object3D();
function arc(o, height, y0) {
  const k = Math.min(1, (game.time - o.at) / (o.land - o.at));
  dummy.position.set(o.x0 + (o.x - o.x0) * k, y0 * (1 - k) + 4 * height * k * (1 - k) + 0.2, o.z0 + (o.z - o.z0) * k);
}

preload('DAD_PRP_IceCooler', 'DAD_PRP_BugZapper', 'DAD_PRP_FirecrackerCrate');
const cooled = painted(0.35, 0.1, 0.5), tin = painted(0.3, 0.35, 0.4), planks = painted(0.55, 0, 0.7);
const zapGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 2, 2.8) });

// The Porch Bug Zapper hangs in the air behind the lead dad's head while it runs; its bolts start in the lantern.
const LANTERN = { back: 0.4, high: 2.2, size: 1.4 };
function lantern({ body: { position, heading } }) {
  return {
    x: position.x - Math.sin(heading) * LANTERN.back,
    y: position.y + LANTERN.high + Math.sin(game.time * 3) * 0.08,
    z: position.z - Math.cos(heading) * LANTERN.back,
  };
}
function Zapper({ d }) {
  const ref = useRef();
  const body = useBaked('DAD_PRP_BugZapper', 'body', without('Glow'));
  const tubes = useBaked('DAD_PRP_BugZapper', 'glow', part('Glow'));
  useFrame(() => {
    ref.current.visible = game.time < combat.zapUntil && !d.self.down && !combat.won && !combat.dead;
    if (!ref.current.visible) return;
    const at = lantern(d);
    ref.current.position.set(at.x, at.y, at.z);
    ref.current.rotation.set(Math.sin(game.time * 2.3) * 0.12, game.time * 0.8, 0);
    const left = combat.zapUntil - game.time; // it flickers out at the end
    ref.current.children[1].visible = left > 3 || Math.sin(game.time * 25) > 0;
  }, -8.2);
  return (
    <group ref={ref} visible={false} scale={LANTERN.size}>
      <mesh geometry={body} material={tin} />
      <mesh geometry={tubes} material={zapGlow} />
    </group>
  );
}

// Chinatown's hazard: crates of firecrackers, with a spark at the end of the fuse. Nothing here is solid.
const FUSE = new THREE.Vector3(0.12, 0.05, 0.48), MOST_CRATES = 16;
function Crates() {
  const crates = useRef(), sparks = useRef();
  const crate = useBaked('DAD_PRP_FirecrackerCrate');
  useFrame(() => {
    const list = vents.slice(0, MOST_CRATES);
    list.forEach((v, i) => {
      dummy.position.set(v.x, 0.3, v.z);
      dummy.rotation.set(0, v.x * 1.7, 0);
      dummy.scale.setScalar(1.15);
      dummy.updateMatrix();
      crates.current.setMatrixAt(i, dummy.matrix);
      const lit = !v.struck; // the warning is running: the fuse flares
      dummy.position.copy(FUSE).applyMatrix4(dummy.matrix);
      dummy.rotation.set(game.time * 11 + i, game.time * 7, 0);
      dummy.scale.setScalar((lit ? 0.14 : 0.06) * (0.75 + 0.25 * Math.sin(game.time * 31 + i * 2)));
      dummy.updateMatrix();
      sparks.current.setMatrixAt(i, dummy.matrix);
    });
    for (const mesh of [crates.current, sparks.current]) { mesh.count = list.length; mesh.instanceMatrix.needsUpdate = true; }
  }, -8.2);
  return (
    <>
      <instancedMesh ref={crates} args={[crate, planks, MOST_CRATES]} count={0} frustumCulled={false} castShadow />
      <instancedMesh ref={sparks} args={[undefined, undefined, MOST_CRATES]} count={0} frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color={[3, 1.5, 0.3]} />
      </instancedMesh>
    </>
  );
}

// Sparks jumping from one dinosaur to the next.
function Arcs() {
  const ref = useRef();
  useFrame(() => {
    const list = combat.arcs.slice(-24);
    list.forEach((a, i) => {
      const thick = 0.09 * (1 - (game.time - a.at) / 0.18);
      const porch = a.porch && dads.find((d) => d.kind === a.porch); // the zapper's bolts come down from its lantern
      const from = porch ? lantern(porch) : { x: a.x0, y: 0.9, z: a.z0 };
      if (porch) from.y += 0.33 * LANTERN.size;
      dummy.position.set((a.x + from.x) / 2, (0.9 + from.y) / 2, (a.z + from.z) / 2);
      dummy.lookAt(a.x, 0.9, a.z);
      dummy.scale.set(Math.max(0.001, thick), Math.max(0.001, thick), Math.hypot(a.x - from.x, 0.9 - from.y, a.z - from.z));
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.count = list.length;
    ref.current.instanceMatrix.needsUpdate = true;
  }, -8.2);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 24]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color={[0.5, 1.7, 2.6]} />
    </instancedMesh>
  );
}

// A dad who is down: the circle fills while the other one stands next to him.
const fallen = () => (combat.dead ? [] : dads.filter((d) => d.self.down));
function placeFallen(mesh, u, { self, body: { position } }) {
  const beat = 0.75 + 0.25 * Math.sin(game.time * 6);
  mesh.position.set(position.x, 0.35, position.z);
  mesh.scale.setScalar(REVIVE.radius);
  u.size.value.set(REVIVE.radius, REVIVE.radius);
  u.k.value = self.revive;
  u.color.value.setRGB(0.2 * beat, 0.9 * beat, 1.6 * beat);
}

function Thrown() {
  const globs = useRef(), cooler = useRef();
  const ice = useBaked('DAD_PRP_IceCooler');
  useFrame(() => {
    combat.globs.slice(0, 12).forEach((g, i) => {
      arc(g, 2.4, 1.1);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0.26 + Math.sin(game.time * 30 + i) * 0.03);
      dummy.updateMatrix();
      globs.current.setMatrixAt(i, dummy.matrix);
    });
    globs.current.count = Math.min(12, combat.globs.length);
    globs.current.instanceMatrix.needsUpdate = true;
    const thrown = dads.find((d) => d.skills.cooler)?.skills.cooler; // only Murat has one
    cooler.current.visible = !!thrown;
    if (thrown) {
      arc(thrown, 2.2, 1.2);
      cooler.current.position.copy(dummy.position);
      cooler.current.rotation.set(game.time * 9, game.time * 5, 0);
    }
  }, -8.2);
  return (
    <>
      <instancedMesh ref={globs} args={[undefined, undefined, 12]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color={[1.7, 0.22, 1.15]} />
      </instancedMesh>
      <mesh ref={cooler} geometry={ice} material={cooled} visible={false} castShadow />
    </>
  );
}

// The dash leaves a short row of fading streaks behind.
const GHOSTS = 6;
function DashTrail({ d: { skills, body } }) {
  const ref = useRef();
  const from = useRef({ at: -10, x: 0, z: 0 });
  useFrame(() => {
    const { position } = body, f = from.current;
    if (f.at !== skills.dashAt) Object.assign(f, { at: skills.dashAt, x: position.x, z: position.z });
    const k = (game.time - skills.dashAt) / 0.38;
    ref.current.visible = k >= 0 && k < 1;
    if (!ref.current.visible) return;
    if (skills.dashLeft > 0) { f.toX = position.x; f.toZ = position.z; }
    for (let i = 0; i < GHOSTS; i++) {
      const s = (i + 0.5) / GHOSTS;
      dummy.position.set(f.x + ((f.toX ?? f.x) - f.x) * s, 0.95, f.z + ((f.toZ ?? f.z) - f.z) * s);
      dummy.rotation.set(0, Math.atan2(skills.dashX, skills.dashZ), 0);
      const w = Math.max(0.001, (1 - k) * (0.4 + s * 0.6));
      dummy.scale.set(w * 0.8, w, w * 1.6);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.material.opacity = 0.4 * (1 - k);
  }, -8.2);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, GHOSTS]} frustumCulled={false} visible={false} renderOrder={4}>
      <capsuleGeometry args={[0.3, 0.9, 3, 8]} />
      <meshBasicMaterial color="#ffd9a0" transparent depthWrite={false} />
    </instancedMesh>
  );
}

export function SkillEffects() {
  return (
    <>
      <Marks count={14} shader={circle} list={circles} place={placeCircle} />
      <Marks count={6} shader={lane} list={lanes} place={placeLane} />
      <Marks count={14} shader={ring} list={blasts} place={placeBlast} order={3} />
      <Marks count={2} shader={circle} list={fallen} place={placeFallen} order={3} />
      <Marks count={1} shader={wind} list={winds} place={placeWind} order={4} />
      <Marks count={1} shader={zoneRing} list={van} place={placeVan} order={1} />
      <Marks count={8} shader={chevron} list={arrows} place={placeArrow} order={3} />
      <Marks count={16} shader={hazard?.kind === 'mud' ? mud : cover} list={hazards} place={placeHazard} order={1} />
      <Marks count={1} shader={zoneRing} list={jobs} place={placeJob} order={1} />
      <JobThing />
      {hazard?.kind === 'fire' && <Crates />}
      <Zapper d={lead} />
      <BossMarks />
      <Arcs />
      <Thrown />
      {dads.map((d) => <DashTrail key={d.kind} d={d} />)}
    </>
  );
}
