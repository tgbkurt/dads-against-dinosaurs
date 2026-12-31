// Simple visuals of the rescue maps (flat colours, box buildings) and the flag mechanic.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { game } from '../game/state.js';
import { updateFlags } from '../game/flags.js';
import { addOccluder } from '../game/occluders.js';
import { Batch } from '../level/geometry.js';
import { withCutaway } from './materials.js';
import { Tag } from './Tag.jsx';
import { Flag } from './Flag.jsx';
import { PROPS, propUrl } from '../level/maps/props.js';
import { USE } from '../gfx/look.js';
import { kindOf, wetGround } from '../gfx/ground.js';
import { grime } from '../gfx/grime.js';
import { edgeOf, GROW } from '../gfx/edges.js';
import { ribbon } from '../gfx/ribbon.js';

const groundMaterial = (color, roughness, shape) => wetGround(new THREE.MeshStandardMaterial({ color, roughness }), kindOf(color), shape, edgeOf(color));
// soft pieces are drawn larger, the shader cuts them along an uneven line
const sizeOf = (f) => {
  const more = edgeOf(f.color) === 'soft' ? GROW : 0;
  return f.rx ? [f.rx + more, 1, f.rz + more] : [f.w + more * 2, 1, f.d + more * 2];
};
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
        <mesh key={i} geometry={f.rx ? disc : plane} position={[f.x, 0.008 + i * 0.0012, f.z]} scale={sizeOf(f)} receiveShadow layers={1} material={flats[i]} />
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
      if (USE.edges) {
        if (width) parts.push(...ribbon(points, width).map((g) => paint(g, color)));
        continue;
      }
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

// Ready-made models: geometry and materials are shared by all placements.
const prepared = new WeakSet();

// shadows, see-through hole, dirt and night lights, once per model file
function prepare(scene, file) {
  if (prepared.has(scene)) return scene;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    for (const material of [o.material].flat()) {
      withCutaway(material);
      if (!/Glow|Glass/.test(material.name)) grime(material, /_GRM_/.test(file) ? 0.25 : 1);
      if (/DK_Glow/.test(material.name)) material.emissiveIntensity = 2.6; // make the bulbs glow (bloom)
      // night: warm light leaks from house, shop and building windows
      if (/WindowGlass|CurtainGlass|GlassClear/.test(material.name)) {
        material.emissive.set('#ffae52');
        material.emissiveIntensity = 0.75;
      }
    }
  });
  scene.updateMatrixWorld(true);
  prepared.add(scene);
  return scene;
}

// what stands on the map can hide the dad (flags have no footprint and are skipped)
const hides = (scene, { cx, cz, w, d, y = 0, scale = 1 }) => addOccluder({ x: cx, z: cz, w, d, y0: y, y1: y + new THREE.Box3().setFromObject(scene).max.y * scale });

// A copy of a model whose `Paint` material has another colour; geometry is shared.
function painted(scene, paint) {
  if (!paint) return scene;
  const copy = scene.clone(true);
  copy.traverse((o) => {
    if (!o.isMesh || o.material.name !== 'Paint') return;
    const source = o.material;
    o.material = source.clone();
    o.material.color.set(paint);
    // the cut-away and rain patches are not copied by clone()
    o.material.onBeforeCompile = source.onBeforeCompile;
    o.material.customProgramCacheKey = source.customProgramCacheKey;
  });
  copy.updateMatrixWorld(true);
  return copy;
}

// A copy of a model with the part named `name` turned about its own middle to face the camera (yaw 45),
// leaning back a little, and glowing less so that its colour stays.
function faced(scene, name) {
  if (!name) return scene;
  const copy = scene.clone(true);
  const part = copy.getObjectByName(name);
  part?.traverse((o) => {
    if (!o.isMesh) return;
    const middle = new THREE.Box3().setFromBufferAttribute(o.geometry.attributes.position).getCenter(new THREE.Vector3());
    o.geometry = o.geometry.clone().translate(-middle.x, -middle.y, -middle.z).rotateX(-0.45).rotateY(Math.PI / 4).translate(middle.x, middle.y, middle.z);
    const source = o.material;
    o.material = source.clone();
    o.material.emissiveIntensity = source.emissiveIntensity * 0.45;
    o.material.onBeforeCompile = source.onBeforeCompile;
    o.material.customProgramCacheKey = source.customProgramCacheKey;
  });
  copy.updateMatrixWorld(true);
  return copy;
}

// What never moves: all placements of a model part in one square of the map are one draw call.
const SQUARE = 32;
const BATCH = !new URLSearchParams(window.location.search).has('nobatch'); // ?nobatch: one by one, to compare

function Scenery({ props }) {
  const names = useMemo(() => [...new Set(props.map((p) => p.name))], [props]);
  const models = useGLTF(useMemo(() => names.map((n) => propUrl(PROPS[n].file)), [names]));
  const [group, scenes] = useMemo(() => {
    const group = new THREE.Group(), scenes = {}, place = new THREE.Object3D(), m = new THREE.Matrix4();
    names.forEach((name, i) => {
      const scene = scenes[name] = faced(painted(prepare(models[i].scene, PROPS[name].file), PROPS[name].paint), PROPS[name].face);
      const squares = Map.groupBy(props.filter((p) => p.name === name), (p) => `${Math.floor(p.x / SQUARE)},${Math.floor(p.z / SQUARE)}`);
      scene.traverse((part) => {
        if (!part.isMesh) return;
        for (const list of squares.values()) {
          const mesh = new THREE.InstancedMesh(part.geometry, part.material, list.length);
          list.forEach(({ x, y = 0, z, rot = 0, scale = 1 }, n) => {
            place.position.set(x, y, z);
            place.rotation.y = rot;
            place.scale.setScalar(scale);
            place.updateMatrix();
            mesh.setMatrixAt(n, m.multiplyMatrices(place.matrix, part.matrixWorld));
          });
          mesh.castShadow = mesh.receiveShadow = true;
          mesh.matrixAutoUpdate = false;
          mesh.computeBoundingSphere();
          group.add(mesh);
        }
      });
    });
    return [group, scenes];
  }, [props, names, models]);
  useEffect(() => () => group.children.forEach((mesh) => mesh.dispose()), [group]);
  useEffect(() => {
    const remove = props.filter((p) => p.w).map((p) => hides(scenes[p.name], p));
    return () => remove.forEach((f) => f());
  }, [props, scenes]);
  return <primitive object={group} />;
}

const nothing = () => {};

/** One model on the map. moves: it stands in a group that moves (barricades); all others are frozen in place. */
export function Prop({ name, x, y = 0, z, rot = 0, scale = 1, cx, cz, w, d, moves = false }) {
  const { scene } = useGLTF(propUrl(PROPS[name].file));
  const copy = useMemo(() => prepare(scene, PROPS[name].file).clone(true), [scene, name]);
  // three.js works out the place of every object again in every frame; what stands still needs it only once
  useLayoutEffect(() => {
    if (moves) return undefined;
    copy.updateWorldMatrix(true, true);
    copy.updateMatrixWorld = nothing;
    return () => { delete copy.updateMatrixWorld; };
  }, [copy, moves, x, y, z, rot, scale]);
  useEffect(() => (w ? hides(scene, { cx, cz, w, d, y, scale }) : undefined), [scene, cx, cz, w, d, y, scale]);
  return <primitive object={copy} position={[x, y, z]} rotation-y={rot} scale={scale} />;
}

function FlagAt({ zone }) {
  return (
    <>
      <Flag zone={zone} />
      <Prop moves name="flagPole" x={zone.x} y={0.12} z={zone.z} />
      <Tag text={zone.final ? `★ ${zone.name}` : zone.name} position={[zone.x, 7.4, zone.z]} background="rgba(22, 11, 8, 0.85)" color="#ffc53d" />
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
      {BATCH ? <Scenery props={map.props} /> : map.props.map((p, i) => <Prop key={i} {...p} />)}
      {map.zones.map((z) => <FlagAt key={z.id} zone={z} />)}
      {map.landmarks.map((l) => <Tag key={l.name} text={l.name} position={[l.x, l.y, l.z]} />)}
    </>
  );
}
