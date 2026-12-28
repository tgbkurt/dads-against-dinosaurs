// Simple visuals of the rescue maps (flat colours, box buildings) and the flag mechanic.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { game } from '../game/state.js';
import { FLAG_SECONDS, updateFlags } from '../game/flags.js';
import { addOccluder } from '../game/occluders.js';
import { Batch } from '../level/geometry.js';
import { withCutaway } from './materials.js';
import { Tag } from './Tag.jsx';
import { PROPS, propUrl } from '../level/maps/props.js';
import { USE } from '../gfx/look.js';
import { kindOf, wetGround } from '../gfx/ground.js';
import { grime } from '../gfx/grime.js';

const groundMaterial = (color, roughness, shape) => wetGround(new THREE.MeshStandardMaterial({ color, roughness }), kindOf(color), shape);
const pathMaterial = wetGround(new THREE.MeshStandardMaterial({ color: '#8d8578', vertexColors: true, roughness: 0.82 }), kindOf('#cdbb95'), 'strip');

const solid = grime(withCutaway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, flatShading: true })));
const floor = new THREE.MeshStandardMaterial({ roughness: 0.9 });
const waterMaterial = new THREE.MeshStandardMaterial({ color: '#2f6f99', roughness: 0.18, metalness: 0.2 });
const disc = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2);
const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

function paint(geometry, color) {
  const c = new THREE.Color(color);
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return g;
}

// Metres from the middle of the path and its half width, for the worn edge.
function side(geometry, half, at) {
  const p = geometry.attributes.position;
  geometry.setAttribute('aSide', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [at(p.getX(i), p.getY(i)), half]).flat(), 2));
  return geometry;
}

function shapeGeometry({ type, x, y, z, args, color }) {
  let g;
  if (type === 'cone') g = new THREE.ConeGeometry(args[0], args[1], args[2]).translate(0, args[1] / 2, 0);
  else if (type === 'cylinder') g = new THREE.CylinderGeometry(args[0], args[1], args[2], 24).translate(0, args[2] / 2, 0);
  else g = new THREE.SphereGeometry(args[0], 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1);
  return paint(g.translate(x, y, z), color);
}

function Static({ map }) {
  const geometry = useMemo(() => {
    const batch = new Batch();
    for (const b of map.boxes) {
      batch.box(b.x, b.y, b.z, b.w, b.h, b.d, b.color);
      // thin roof cap so the boxes read as separate buildings
      if (b.h > 2.6) batch.box(b.x, b.y + b.h, b.z, b.w + 0.3, 0.25, b.d + 0.3, `#${new THREE.Color(b.color).multiplyScalar(0.7).getHexString()}`);
    }
    const parts = map.shapes.map(shapeGeometry);
    if (map.boxes.length) {
      const boxes = batch.toGeometry().toNonIndexed();
      boxes.deleteAttribute('uv');
      parts.unshift(boxes);
    }
    for (const t of map.trees) {
      if (t.model) continue; // drawn as a ready-made model
      parts.push(paint(new THREE.CylinderGeometry(0.14 * t.size, 0.24 * t.size, 2.2 * t.size, 6).translate(t.x, 1.1 * t.size, t.z), '#5a3d29'));
      parts.push(paint(new THREE.IcosahedronGeometry(1.5 * t.size, 0).translate(t.x, 3.1 * t.size, t.z), t.hue < 0.5 ? '#3f7a45' : '#5d8c3e'));
    }
    return parts.length ? mergeGeometries(parts) : null; // a map made only of models has nothing to merge
  }, [map]);
  useEffect(() => {
    const remove = map.boxes.map((b) => addOccluder({ x: b.x, z: b.z, w: b.w, d: b.d, y0: b.y, y1: b.y + b.h }));
    // tree crowns, also those drawn by one model for the whole map
    for (const t of map.trees) remove.push(addOccluder({ x: t.x, z: t.z, w: 2.8 * t.size, d: 2.8 * t.size, y0: 1.5 * t.size, y1: 4.6 * t.size }));
    return () => remove.forEach((f) => f());
  }, [map]);
  return geometry && (
    <mesh geometry={geometry} material={solid} castShadow receiveShadow />
  );
}

function Floor({ map }) {
  const [base, flats] = useMemo(() => {
    const byColor = {};
    return [groundMaterial(map.ground, 0.95), map.flats.map((f) => (byColor[f.color + !f.rx] ??= groundMaterial(f.color, 0.9, f.rx ? 'disc' : 'plane')))];
  }, [map]);
  return (
    <>
      <mesh geometry={plane} position-y={-0.01} scale={[320, 1, 320]} receiveShadow layers={1} material={base} />
      {map.flats.map((f, i) => (
        <mesh key={i} geometry={f.rx ? disc : plane} position={[f.x, 0.008 + i * 0.0012, f.z]} scale={f.rx ? [f.rx, 1, f.rz] : [f.w, 1, f.d]} receiveShadow layers={1} material={flats[i]} />
      ))}
      {!USE.sea && map.waters.map((w, i) => (
        <mesh key={i} geometry={w.rx ? disc : plane} material={waterMaterial} position={[w.x, 0.2, w.z]} scale={w.rx ? [w.rx, 1, w.rz] : [w.w, 1, w.d]} receiveShadow />
      ))}
    </>
  );
}

// Path strips. Gangs and raids live in game/combat.js.
function Routes({ map }) {
  const geometry = useMemo(() => {
    const parts = [];
    for (const { points, width, color } of map.paths) {
      for (let i = 1; i < points.length; i++) {
        const [ax, az] = points[i - 1], [bx, bz] = points[i];
        const length = Math.hypot(bx - ax, bz - az);
        parts.push(paint(side(new THREE.PlaneGeometry(length, width), width / 2, (_, y) => y).rotateX(-Math.PI / 2).rotateY(-Math.atan2(bz - az, bx - ax)).translate((ax + bx) / 2, 0.24 + i * 0.0004, (az + bz) / 2), color));
        parts.push(paint(side(new THREE.CircleGeometry(width / 2, 16), width / 2, Math.hypot).rotateX(-Math.PI / 2).translate(bx, 0.235, bz), color));
      }
    }
    return parts.length ? mergeGeometries(parts) : null;
  }, [map]);
  return geometry && <mesh geometry={geometry} material={pathMaterial} receiveShadow layers={1} />;
}

// Ready-made models: geometry is shared, every placement gets its own copy.
const prepared = new WeakSet();

export function Prop({ name, x, y = 0, z, rot = 0, scale = 1, cx, cz, w, d }) {
  const { scene } = useGLTF(propUrl(PROPS[name].file));
  const copy = useMemo(() => {
    if (!prepared.has(scene)) {
      scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        for (const material of [o.material].flat()) {
          withCutaway(material);
          if (!/Glow|Glass/.test(material.name)) grime(material, /_GRM_/.test(PROPS[name].file) ? 0.25 : 1);
          if (/DK_Glow/.test(material.name)) material.emissiveIntensity = 2.6; // make the bulbs glow (bloom)
          // night: warm light leaks from house, shop and building windows
          if (/WindowGlass|CurtainGlass|GlassClear/.test(material.name)) {
            material.emissive.set('#ffae52');
            material.emissiveIntensity = 0.75;
          }
        }
      });
      prepared.add(scene);
    }
    return scene.clone(true);
  }, [scene]);
  // what stands on the map can hide the dad (flags have no footprint and are skipped)
  useEffect(() => (w ? addOccluder({ x: cx, z: cz, w, d, y0: y, y1: y + new THREE.Box3().setFromObject(scene).max.y * scale }) : undefined), [scene, cx, cz, w, d, y, scale]);
  return <primitive object={copy} position={[x, y, z]} rotation-y={rot} scale={scale} />;
}

const RING = { tight: '#ff6a4d', plaza: '#ffd04a' };

function Flag({ zone }) {
  const cloth = useRef();
  const fill = useRef();
  const ring = useRef();
  const pole = useRef();
  const planted = useRef();
  useFrame(() => {
    const s = game.flags[zone.id];
    const k = s.progress / FLAG_SECONDS;
    pole.current.visible = !s.raised;
    planted.current.visible = s.raised; // once planted, the D.A.D. flag
    cloth.current.position.y = 1.2 + k * 4.2;
    cloth.current.rotation.y = Math.sin(game.time * 3 + zone.x) * 0.25;
    cloth.current.children[0].material.color.set(s.locked ? '#3f4248' : '#b8b2a4');
    fill.current.scale.setScalar(Math.max(k, 0.001) * zone.r);
    ring.current.material.color.set(s.raised ? '#4fd673' : s.locked ? '#70737a' : RING[zone.kind]);
  });
  return (
    <group position={[zone.x, 0.12, zone.z]}>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.03}>
        <ringGeometry args={[zone.r - 0.35, zone.r, 56]} />
        <meshBasicMaterial />
      </mesh>
      <mesh ref={fill} geometry={disc} position-y={0.02}>
        <meshBasicMaterial color="#4fd673" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <group ref={pole}>
        <Prop name="flagPole" x={0} z={0} />
        <group ref={cloth}>
          <mesh position={[0.95, 0, 0]} castShadow><boxGeometry args={[1.8, 1.1, 0.06]} /><meshBasicMaterial /></mesh>
        </group>
      </group>
      <group ref={planted} visible={false}>
        <Prop name="flag" x={0} z={0} scale={1.9} />
      </group>
    </group>
  );
}

function FlagAt({ zone }) {
  return (
    <>
      <Flag zone={zone} />
      <Tag text={zone.final ? `★ ${zone.name}` : zone.name} position={[zone.x, 7.4, zone.z]} background={RING[zone.kind]} color="#10141c" />
    </>
  );
}

export function MapLevel({ map }) {
  useFrame((_, delta) => updateFlags(map, Math.min(delta, 0.1)), -7);
  return (
    <>
      <Floor map={map} />
      <Static map={map} />
      <Routes map={map} />
      {map.props.map((p, i) => <Prop key={i} {...p} />)}
      {map.zones.map((z) => <FlagAt key={z.id} zone={z} />)}
      {map.landmarks.map((l) => <Tag key={l.name} text={l.name} position={[l.x, l.y, l.z]} />)}
    </>
  );
}
