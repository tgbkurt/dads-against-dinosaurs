// Draws the barricades and the crates in dead ends, and takes a barricade out of the physics when it opens.
import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { addWall } from '../game/physics.js';
import { gates, openness, rewards } from '../game/gates.js';
import { COMBAT } from '../game/combat.js';
import { game } from '../game/state.js';
import { Prop } from './MapLevel.jsx';
import { Barricades } from './Barricades.jsx';
import { barricades } from '../game/waves.js';
import { painted, preload, useBaked } from './models.js';

preload('DAD_PRP_SupplyStash');
const garage = painted(0.3, 0.2, 0.55);

function Gate({ gate }) {
  const ref = useRef();
  const wall = useRef(null);
  useEffect(() => {
    if (!gate.open) wall.current = addWall({ x: gate.x, y: 1.5, z: gate.z, hx: gate.w / 2, hy: 1.5, hz: gate.d / 2 });
    return () => { wall.current?.(); wall.current = null; };
  }, [gate]);
  useFrame(() => {
    if (gate.open && wall.current) { wall.current(); wall.current = null; }
    const k = openness(gate), ease = k * k * (3 - 2 * k), shake = k > 0 && k < 1 ? Math.sin(game.time * 60) * 0.03 : 0;
    ref.current.position.set(gate.slide[0] * ease + shake, 0, gate.slide[1] * ease);
  }, -8.3);
  return (
    <group ref={ref}>
      {gate.models.map((m, i) => <Prop key={i} moves name={m.name} x={m.x} z={m.z} rot={((m.rot ?? 0) * Math.PI) / 180} scale={m.scale} />)}
    </group>
  );
}

function Reward({ reward }) {
  const ref = useRef(), beam = useRef();
  const stash = useBaked('DAD_PRP_SupplyStash');
  useFrame(() => {
    ref.current.visible = !reward.taken;
    beam.current.material.opacity = (reward.guarded ? 0.06 : 0.14) + 0.04 * Math.sin(game.time * 4);
  }, -8.3);
  return (
    <group ref={ref} position={[reward.x, 0.3, reward.z]}>
      <mesh geometry={stash} material={garage} rotation-y={0.6} castShadow />
      <mesh ref={beam} position-y={5} renderOrder={4}>
        <cylinderGeometry args={[0.35, 0.6, 10, 16, 1, true]} />
        <meshBasicMaterial color={[1.4, 0.9, 0.2]} transparent depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
}

export function Gates() {
  return (
    <>
      {gates.map((g) => <Gate key={g.id} gate={g} />)}
      <Barricades sections={barricades} />
      {COMBAT && rewards.map((r) => <Reward key={r.id} reward={r} />)}
    </>
  );
}
