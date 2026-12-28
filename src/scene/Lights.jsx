import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { game } from '../game/state.js';
import { lamps, props } from '../level/layout.js';
import { QUALITY } from '../config.js';

const POOL = QUALITY.low ? 3 : 8;
const LAMP_POWER = 105;
const SUN = new THREE.Vector3(-16, 30, 9);
const SHADOW_RANGE = 30;
const police = props.find((p) => p.type === 'car_police');

export function Lights() {
  const pool = useRef([]);
  const moon = useRef();
  const siren = useRef();
  const target = useMemo(() => new THREE.Object3D(), []);
  const order = useMemo(() => lamps.map((l) => ({ ...l, d: 0 })), []);

  useFrame(() => {
    const f = game.cameraFocus;
    // However many lamps the map has, only the nearest few give real light.
    // Power fades with the distance of the next lamp, so switching never pops.
    for (const l of order) l.d = Math.hypot(l.x - f.x, l.z - f.z);
    order.sort((p, q) => p.d - q.d);
    const cutoff = order[POOL].d;
    for (let i = 0; i < POOL; i++) {
      const light = pool.current[i];
      light.position.set(order[i].x, 4.1, order[i].z);
      light.intensity = LAMP_POWER * THREE.MathUtils.smoothstep(cutoff - order[i].d, 0, 6);
    }

    const step = (SHADOW_RANGE * 2) / 2048 * 8; // keeps shadow edges from shimmering
    target.position.set(Math.round(f.x / step) * step, 0, Math.round(f.z / step) * step);
    moon.current.position.copy(target.position).add(SUN);

    const t = game.time * 2.2;
    siren.current.color.set(t % 1 < 0.5 ? '#ff2a1a' : '#2b5bff');
    siren.current.intensity = 130 * Math.pow(Math.abs(Math.sin(t * Math.PI * 2)), 0.6);
  }, -6);

  return (
    <>
      <hemisphereLight args={['#6f8fc4', '#2a2420', 0.75]} />
      <directionalLight ref={moon} target={target} color="#8fb0e8" intensity={1.15} castShadow
        shadow-mapSize={QUALITY.low ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.04}>
        <orthographicCamera attach="shadow-camera" args={[-SHADOW_RANGE, SHADOW_RANGE, SHADOW_RANGE, -SHADOW_RANGE, 1, 80]} />
      </directionalLight>
      <primitive object={target} />
      {Array.from({ length: POOL }, (_, i) => (
        <pointLight key={i} ref={(l) => { pool.current[i] = l; }} color="#ffb066" distance={17} decay={1.7} intensity={0} />
      ))}
      <pointLight ref={siren} position={[police.x, 2.6, police.z]} distance={16} decay={1.8} />
    </>
  );
}
