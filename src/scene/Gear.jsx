// Draws the target and range marks, pickups and extra weapons. The logic lives in game/combat.js and game/progress.js.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { game } from '../game/state.js';
import { combat, DINOS, REACH } from '../game/combat.js';
import { coop, dads, partner } from '../game/dads.js';
import { settings } from '../game/settings.js';
import { MAX_PICKUPS, pickups } from '../game/progress.js';

const square = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

// Two marks on the ground: brackets around the dinosaur being shot at, and a faint fan for
// the gun's range and cone: dinosaurs inside it get shot. When the dad aims by himself, a circle shows his range too.
const mark = (fragment) => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { size: { value: 1 }, on: { value: 0 }, cone: { value: 0.5 }, circle: { value: 0 }, tint: { value: new THREE.Color(1.0, 0.86, 0.6) } },
  vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float size, on, cone, circle; uniform vec3 tint; varying vec2 p; void main() { float r = length(p); ${fragment} }`,
});
const targetMaterial = mark(`
  float band = smoothstep(0.16, 0.08, abs(1.0 - r - 0.16 / size) * size);
  float gap = smoothstep(0.25, 0.4, abs(sin(atan(p.x, p.y) * 2.0)));
  gl_FragColor = vec4(vec3(2.6, 0.75, 0.18), band * gap * on);`);
const reachMaterial = mark(`
  if (r > 1.0) discard;
  float off = abs(atan(p.x, p.y)), side = (off - cone) * r * size; // metres past the edge of the cone
  float inside = smoothstep(0.06, -0.06, side), near = smoothstep(0.8, 2.2, r * size); // open around his feet
  float rim = smoothstep(0.14, 0.0, (1.0 - r) * size), edge = smoothstep(0.12, 0.0, abs(side));
  float a = rim * mix(0.16 * circle, 0.5, inside) + near * (edge * 0.42 * (1.0 - r * 0.4) + inside * (0.08 + 0.09 * r));
  gl_FragColor = vec4(tint, on * min(a, 0.55));`);

// The colour of each player's cone and of the ring under his feet in co-op: he has to find himself in a crowd.
const PLAYER_COLOURS = [new THREE.Color(1.0, 0.86, 0.6), new THREE.Color(0.78, 0.55, 1.0)];

function Aim({ d, n }) {
  const target = useRef(), reach = useRef(), ring = useRef();
  const [targetMark, reachMark] = useMemo(() => {
    const own = [targetMaterial.clone(), reachMaterial.clone()];
    own[1].uniforms.tint.value.copy(PLAYER_COLOURS[n]);
    return own;
  }, [n]);
  useFrame((_, dt) => {
    const { self, stats, body, input } = d;
    const shown = n === 0 || coop.on; // the computer's dad shows no marks
    const e = self.target, over = self.down || combat.won;
    target.current.visible = shown && !!e && !over;
    if (target.current.visible) {
      const snap = Math.max(0, 1 - (game.time - self.targetAt) / 0.16); // closes in on a new target
      const size = DINOS[e.type].radius * 1.35 + 0.4 + snap * 0.9 + n * 0.25; // a little wider, so both show on one dinosaur
      target.current.position.set(e.x, 0.33, e.z);
      target.current.rotation.y = game.time * (n ? -1.6 : 1.6);
      target.current.scale.setScalar(size);
      targetMark.uniforms.size.value = size;
      targetMark.uniforms.on.value = 1 - snap * 0.5;
    }
    const { position, heading } = body;
    reach.current.visible = shown && !over;
    reach.current.position.set(position.x, 0.3, position.z);
    reach.current.scale.set(stats.range, 1, stats.range);
    reach.current.rotation.y = heading; // the sheet's z axis is his aim
    reachMark.uniforms.size.value = stats.range;
    reachMark.uniforms.cone.value = (stats.angle * Math.PI) / 180;
    reachMark.uniforms.circle.value = input.angle === null ? 1 : 0;
    reachMark.uniforms.on.value += ((e ? 1 : 0.6) - reachMark.uniforms.on.value) * Math.min(1, dt * 6);
    ring.current.visible = coop.on && !self.down;
    ring.current.position.set(position.x, 0.36, position.z);
  }, -8.2);
  return (
    <>
      <mesh ref={target} geometry={square} material={targetMark} frustumCulled={false} renderOrder={3} visible={false} />
      <mesh ref={reach} geometry={square} material={reachMark} frustumCulled={false} renderOrder={2} />
      <mesh ref={ring} rotation-x={-Math.PI / 2} renderOrder={3} visible={false}>
        <ringGeometry args={[0.62, 0.8, 32]} />
        <meshBasicMaterial color={PLAYER_COLOURS[n]} transparent opacity={0.9} depthWrite={false} />
      </mesh>
    </>
  );
}

const dummy = new THREE.Object3D();
function fill(mesh, list, place) {
  list.forEach((p, i) => { place(p, i); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
  mesh.count = list.length;
  mesh.instanceMatrix.needsUpdate = true;
}

function placePickup(p) {
  // it hops out of the dinosaur, lies there bobbing, and arcs over once the dad is near
  const age = game.time - p.born, hop = Math.sin(Math.min(1, age / 0.35) * Math.PI) * 0.8;
  const arc = p.pull ? Math.sin(Math.min(1, (p.pull - 1) / 10) * Math.PI) * 0.9 : 0;
  dummy.position.set(p.x, 0.5 + Math.sin(game.time * 4 + p.x * 3) * 0.08 + hop + arc, p.z);
  dummy.rotation.set(0, game.time * 2.5 + p.z, 0);
  const size = p.kind !== 'cap' ? 1 : p.value >= 8 ? 1.7 : p.value >= 3 ? 1.3 : 1;
  dummy.scale.setScalar(size * Math.min(1, (game.time - p.born) * 5));
}

function Pickups() {
  const caps = useRef();
  const food = useRef();
  const [cap, sandwich] = useMemo(() => [
    new THREE.CylinderGeometry(0.2, 0.25, 0.09, 12).rotateX(Math.PI / 2),
    new THREE.CylinderGeometry(0.4, 0.4, 0.3, 3),
  ], []);
  useFrame(() => {
    fill(caps.current, pickups.filter((p) => p.kind === 'cap'), placePickup);
    fill(food.current, pickups.filter((p) => p.kind === 'sandwich'), placePickup);
  }, -8.2);
  return (
    <>
      <instancedMesh ref={caps} args={[cap, undefined, MAX_PICKUPS]} frustumCulled={false}>
        <meshStandardMaterial color="#ffb81f" emissive="#ff9500" emissiveIntensity={0.9} metalness={0.3} roughness={0.35} />
      </instancedMesh>
      <instancedMesh ref={food} args={[sandwich, undefined, MAX_PICKUPS]} frustumCulled={false}>
        <meshStandardMaterial color="#7be08a" emissive="#2fae4a" emissiveIntensity={0.8} />
      </instancedMesh>
    </>
  );
}

function Sandals({ d }) {
  const ref = useRef();
  const geometry = useMemo(() => new THREE.CapsuleGeometry(0.2, 0.42, 4, 10).rotateX(Math.PI / 2).scale(1, 0.35, 1), []);
  useFrame(() => fill(ref.current, d.self.sandals, (s, i) => {
    dummy.position.set(s.x, 0.9, s.z);
    dummy.rotation.set(0, game.time * 14 + i, 0.3);
    dummy.scale.setScalar(1.25);
  }), -8.2);
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, 8]} frustumCulled={false} castShadow>
      <meshStandardMaterial color="#38b6d8" roughness={0.6} />
    </instancedMesh>
  );
}

// Barbecue blast (orange) and joke wave (white): an expanding, fading ring.
function Burst({ d: { self, body }, since, radius, seconds, color, opacity }) {
  const ref = useRef();
  const ring = useMemo(() => new THREE.RingGeometry(0.55, 1, 48).rotateX(-Math.PI / 2), []);
  useFrame(() => {
    const k = (game.time - self[since]) / seconds;
    ref.current.visible = self[since] > 0 && k < 1;
    if (!ref.current.visible) return;
    ref.current.position.set(body.position.x, 0.4, body.position.z);
    ref.current.scale.setScalar(self[radius] * (1 - (1 - k) ** 3));
    ref.current.material.opacity = opacity * (1 - k) * settings.effects;
  }, -8.2);
  return (
    <mesh ref={ref} geometry={ring} visible={false} renderOrder={3}>
      <meshBasicMaterial color={color} transparent depthWrite={false} />
    </mesh>
  );
}

// Red circle that fills before a boss hit: it strikes when full, stepping out saves you.
function BossWarning() {
  const ref = useRef();
  const [disc, edge] = useMemo(() => [
    new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
    new THREE.RingGeometry(0.95, 1, 48).rotateX(-Math.PI / 2),
  ], []);
  useFrame(() => {
    const { boss } = combat;
    ref.current.visible = !!boss?.active && boss.state === 'attack' && !boss.struck;
    if (!ref.current.visible) return;
    const spec = DINOS[boss.type];
    ref.current.position.set(boss.x, 0.32, boss.z);
    ref.current.scale.setScalar(spec.range + REACH);
    ref.current.children[0].scale.setScalar(Math.max(0.01, Math.min(1, boss.t / spec.hit)));
  }, -8.2);
  return (
    <group ref={ref} visible={false}>
      <mesh geometry={disc} renderOrder={2}><meshBasicMaterial color="#ff2a18" transparent opacity={0.38} depthWrite={false} /></mesh>
      <mesh geometry={edge} renderOrder={3}><meshBasicMaterial color="#ff5a3c" transparent opacity={0.95} depthWrite={false} /></mesh>
    </group>
  );
}

export function Gear() {
  return (
    <>
      <Aim d={dads[0]} n={0} />
      {partner && <Aim d={partner} n={1} />}
      <Pickups />
      <BossWarning />
      {dads.map((d) => (
        <group key={d.kind}>
          <Sandals d={d} />
          <Burst d={d} since="grillAt" radius="grillRadius" seconds={0.5} color={[3, 0.9, 0.15]} opacity={0.9} />
          <Burst d={d} since="jokeAt" radius="jokeRadius" seconds={0.8} color="#ffffff" opacity={0.6} />
        </group>
      ))}
    </>
  );
}
