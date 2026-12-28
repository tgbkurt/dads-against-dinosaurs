import { useMemo } from 'react';
import { Clone, Environment, Instance, Instances, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { blocks, buildings, CURB, lamps, lawns, props, roads, ROAD_HALF, trees } from '../level/layout.js';
import { buildBuilding } from '../level/buildings.js';
import { Batch } from '../level/geometry.js';
import { signTexture } from '../level/textures.js';
import { seeded } from '../level/random.js';
import { materials, withCutaway } from './materials.js';
import { MAP } from '../level/maps/index.js';
import { NEEDS_DAD } from '../ui/DadSelect.jsx';
import { NO_MIRROR_LAYER } from './uniforms.js';

const KIT = '/assets/kaykit-city/';
const KIT_SCALE = 4.75; // KayKit units -> metres
const kitTypes = [...new Set(props.map((p) => p.type)), 'watertower'].filter((t) => t !== 'barrier' && t !== 'steamclock');
if (!MAP && !NEEDS_DAD) kitTypes.forEach((t) => useGLTF.preload(`${KIT}${t}.gltf`, false));

export function Level() {
  return (
    <>
      <Ground />
      <Markings />
      {buildings.map((b, i) => <Building key={i} data={b} />)}
      <Props />
      <StreetLamps />
      <Trees />
      <Environment resolution={64} frames={1} environmentIntensity={0.35}>
        <color attach="background" args={['#0a121e']} />
        <Lightformer form="rect" intensity={1.6} color="#7fa2d8" position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[14, 14, 1]} />
        <Lightformer form="rect" intensity={3} color="#ff9d4d" position={[-8, 1.5, 3]} rotation-y={Math.PI / 2} scale={[8, 1.5, 1]} />
        <Lightformer form="rect" intensity={2} color="#ff9d4d" position={[4, 1.5, -8]} scale={[8, 1.5, 1]} />
      </Environment>
    </>
  );
}

function Ground() {
  const sidewalks = useMemo(() => {
    const slab = new Batch();
    const curb = new Batch();
    for (const b of blocks) {
      slab.box(b.x, 0, b.z, b.w, CURB, b.d, '#fff', ['py']);
      curb.box(b.x, 0, b.z, b.w, CURB, b.d, '#8f8d86', ['px', 'nx', 'pz', 'nz']);
    }
    return { slab: slab.toGeometry(), curb: curb.toGeometry() };
  }, []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} material={materials.road} receiveShadow layers={NO_MIRROR_LAYER}>
        <planeGeometry args={[180, 180]} />
      </mesh>
      <mesh geometry={sidewalks.slab} material={materials.sidewalk} receiveShadow layers={NO_MIRROR_LAYER} />
      <mesh geometry={sidewalks.curb} receiveShadow layers={NO_MIRROR_LAYER}><meshStandardMaterial vertexColors roughness={0.5} /></mesh>
      {lawns.map((l) => (
        <mesh key={l.x} rotation-x={-Math.PI / 2} position={[l.x, CURB + 0.015, l.z]} receiveShadow layers={NO_MIRROR_LAYER}>
          <circleGeometry args={[l.w / 2, 48]} onUpdate={scaleLawnUv} />
          <meshStandardMaterial color="#2c4a27" map={materials.road.map} normalMap={materials.road.normalMap} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

// Circle UVs arrive as 0..1; repeat the grass texture at its real scale.
function scaleLawnUv(g) {
  if (g.userData.scaled) return;
  g.userData.scaled = true;
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 9, uv.getY(i) * 9);
  uv.needsUpdate = true;
}

function Markings() {
  const geometry = useMemo(() => {
    const b = new Batch(3);
    const rect = (x, z, w, d, tint) => b.box(x, 0, z, w, 0.012, d, tint, ['py']);
    const atCrossing = (t) => roads.some((r) => Math.abs(t - r) < ROAD_HALF + 5);
    for (const r of roads) {
      for (let t = -78; t <= 78; t += 4) {
        if (atCrossing(t)) continue;
        rect(r, t, 0.14, 2.2, '#c79a35');
        rect(t, r, 2.2, 0.14, '#c79a35');
      }
      for (const q of roads) {
        for (const s of [-1, 1]) { // crosswalks
          for (let k = -4; k <= 4; k += 1.15) {
            rect(r + k, q + s * (ROAD_HALF + 2), 0.55, 2.6, '#b9bcb8');
            rect(q + s * (ROAD_HALF + 2), r + k, 2.6, 0.55, '#b9bcb8');
          }
        }
      }
    }
    return b.toGeometry();
  }, []);
  return (
    <mesh geometry={geometry} receiveShadow layers={NO_MIRROR_LAYER}>
      <meshStandardMaterial vertexColors map={materials.road.map} normalMap={materials.road.normalMap} roughness={0.38} transparent opacity={0.72} depthWrite={false} />
    </mesh>
  );
}

function Building({ data }) {
  const parts = useMemo(() => Object.entries(buildBuilding(data))
    .filter(([, batch]) => !batch.empty)
    .map(([name, batch]) => [name, batch.toGeometry()]), [data]);
  return (
    <group>
      {parts.map(([name, geometry]) => (
        <mesh key={name} geometry={geometry} material={materials[name]}
          castShadow={name === 'brick' || name === 'trim' || name === 'roof'} receiveShadow={name !== 'lit'} />
      ))}
      {data.sign && <Sign data={data} />}
      {data.watertower && <Kit type="watertower" position={[data.x - 2, CURB + data.h - 0.75, data.z - 1]} scale={KIT_SCALE * 1.2} />}
    </group>
  );
}

function Sign({ data }) {
  const material = useMemo(() => withCutaway(new THREE.MeshBasicMaterial({
    map: signTexture(data.sign),
    color: new THREE.Color(['#ff5a36', '#46e0c8', '#ffc14a', '#ff5fa8'][data.seed % 4]).multiplyScalar(2.6),
  })), [data]);
  const width = Math.min(data.w - 1, 7);
  return (
    <mesh position={[data.x, CURB + 4.55, data.z + data.d / 2 + 0.3]} material={material}>
      <boxGeometry args={[width, width * 0.156, 0.12]} />
    </mesh>
  );
}

function Kit({ type, ...rest }) {
  const { scene } = useGLTF(`${KIT}${type}.gltf`, false);
  const prepared = useMemo(() => {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const car = type.startsWith('car_');
      o.material.roughness = car ? 0.22 : 0.55;
      o.material.metalness = car ? 0.25 : 0;
    });
    return scene;
  }, [scene, type]);
  return <Clone object={prepared} castShadow receiveShadow scale={KIT_SCALE} {...rest} />;
}

function Props() {
  return props.map((p, i) => {
    const at = { position: [p.x, p.y, p.z], 'rotation-y': p.rot };
    if (p.type === 'barrier') return <Barrier key={i} {...at} />;
    if (p.type === 'steamclock') return <SteamClock key={i} {...at} />;
    const lift = p.type.startsWith('car_') ? 0.07 * KIT_SCALE : 0; // the wheels start below 0
    return <Kit key={i} type={p.type} position={[p.x, p.y + lift, p.z]} rotation-y={p.rot} />;
  });
}

const barrierGeometry = (() => {
  const s = new THREE.Shape();
  [[-0.35, 0], [0.35, 0], [0.32, 0.2], [0.13, 0.45], [0.1, 1], [-0.1, 1], [-0.13, 0.45], [-0.32, 0.2]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }).translate(0, 0, -1.5).rotateY(Math.PI / 2);
})();
const barrierMaterial = new THREE.MeshStandardMaterial({ color: '#b3ada0', roughness: 0.6 });

function Barrier(p) {
  return (
    <group {...p}>
      <mesh geometry={barrierGeometry} material={barrierMaterial} castShadow receiveShadow />
      <mesh position={[0, 0.72, 0]}><boxGeometry args={[2.5, 0.16, 0.27]} /><meshStandardMaterial color="#e06a1c" roughness={0.4} /></mesh>
      <mesh position={[0, 1.08, 0]}><sphereGeometry args={[0.1, 10, 8]} /><meshBasicMaterial color={[4, 1.6, 0.2]} /></mesh>
    </group>
  );
}

// A nod to Gastown's steam clock.
function SteamClock(p) {
  const bronze = <meshStandardMaterial color="#6e4f2a" roughness={0.35} metalness={0.7} />;
  return (
    <group {...p}>
      <mesh position-y={0.25} castShadow><boxGeometry args={[1.1, 0.5, 1.1]} />{bronze}</mesh>
      <mesh position-y={1.4} castShadow><boxGeometry args={[0.72, 1.9, 0.72]} />{bronze}</mesh>
      <mesh position-y={2.85} castShadow><boxGeometry args={[1.12, 1.1, 1.12]} />{bronze}</mesh>
      <mesh position-y={3.75} rotation-y={Math.PI / 4} castShadow><coneGeometry args={[0.85, 0.75, 4]} />{bronze}</mesh>
      {[0, 1].map((i) => (
        <group key={i} position-y={2.85} rotation-y={(i * Math.PI) / 2}>
          <mesh position-z={0.565}><circleGeometry args={[0.42, 28]} /><meshBasicMaterial color={[1.9, 1.55, 1]} /></mesh>
          <mesh position={[0, 0.12, 0.575]}><planeGeometry args={[0.05, 0.28]} /><meshBasicMaterial color="#120c06" /></mesh>
          <mesh position={[0.1, 0, 0.575]}><planeGeometry args={[0.22, 0.05]} /><meshBasicMaterial color="#120c06" /></mesh>
        </group>
      ))}
    </group>
  );
}

// Gastown's five-globe street lamps.
function StreetLamps() {
  const { post, globes, halo, haloMaterial } = useMemo(() => {
    const cyl = (r0, r1, h, x, y, z) => new THREE.CylinderGeometry(r0, r1, h, 8).translate(x, y, z);
    const arms = [[0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]];
    const parts = [cyl(0.2, 0.28, 0.5, 0, 0.25, 0), cyl(0.07, 0.11, 3.6, 0, 2.2, 0), cyl(0.13, 0.13, 0.12, 0, 3.4, 0)];
    arms.forEach(([x, z]) => {
      parts.push(cyl(0.035, 0.035, 0.55, 0, 0, 0).rotateZ(Math.PI / 2).rotateY(z ? Math.PI / 2 : 0).translate(x / 2, 3.45, z / 2));
      parts.push(cyl(0.06, 0.04, 0.16, x, 3.5, z));
    });
    const globe = (r, x, y, z) => new THREE.SphereGeometry(r, 12, 10).translate(x, y, z);
    const cone = new THREE.ConeGeometry(4.2, 4.4, 28, 1, true).translate(0, 2.0, 0);
    return {
      post: mergeGeometries(parts),
      globes: mergeGeometries([globe(0.23, 0, 4.2, 0), ...arms.map(([x, z]) => globe(0.18, x, 3.75, z))]),
      halo: cone,
      // Light cone visible in the rain
      haloMaterial: new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying float vY; varying float vF; void main() { vY = position.y; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'varying float vY; varying float vF; void main() { float a = pow(clamp(vY / 4.2, 0.0, 1.0), 1.7) * vF * vF; gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * a * 0.2, 1.0); }',
      }),
    };
  }, []);
  const each = lamps.map((l, i) => <Instance key={i} position={[l.x, CURB, l.z]} />);
  return (
    <>
      <Instances geometry={post} limit={lamps.length} castShadow frustumCulled={false}><meshStandardMaterial color="#1d2a26" roughness={0.35} metalness={0.6} />{each}</Instances>
      <Instances geometry={globes} limit={lamps.length} frustumCulled={false}><meshBasicMaterial color={[3.4, 1.9, 0.8]} />{each}</Instances>
      <Instances geometry={halo} material={haloMaterial} limit={lamps.length} frustumCulled={false} layers={NO_MIRROR_LAYER}>{each}</Instances>
    </>
  );
}

function Trees() {
  const material = useMemo(() => withCutaway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, flatShading: true })), []);
  const geometry = useMemo(() => {
    const rng = seeded(77);
    const parts = [];
    const paint = (g, color) => {
      const c = new THREE.Color(color);
      const n = g.attributes.position.count;
      const plain = g.index ? g.toNonIndexed() : g;
      const count = plain.attributes.position.count || n;
      plain.setAttribute('color', new THREE.Float32BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
      parts.push(plain);
    };
    for (const t of trees) {
      paint(new THREE.CylinderGeometry(0.16 * t.size, 0.3 * t.size, 3.2 * t.size, 7).translate(t.x, 1.6 * t.size, t.z), '#3a2a1e');
      const palette = t.hue < 0.5 ? ['#a8461f', '#c4622a', '#8a3218'] : ['#4d6a2c', '#3c5a2a', '#66782f'];
      for (let i = 0; i < 9; i++) {
        const an = (i / 9) * Math.PI * 2 + rng(), r = i === 0 ? 0 : (0.8 + rng() * 0.7) * t.size;
        const blob = new THREE.IcosahedronGeometry((0.85 + rng() * 0.45) * t.size, 1);
        blob.scale(1, 0.8, 1).translate(t.x + Math.cos(an) * r, (3.6 + rng() * 1.3) * t.size, t.z + Math.sin(an) * r);
        paint(blob, palette[i % 3]);
      }
    }
    return mergeGeometries(parts);
  }, []);
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
}
