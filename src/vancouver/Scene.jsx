import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  GUIDEWAY_Y, buildingsGeometry, cobbles, groundGeometry, guidewayGeometry, hash, mountainGeometry, shoelace,
} from './geometry.js';

const flat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const white = new THREE.MeshLambertMaterial({ flatShading: true });
const dummy = new THREE.Object3D();
const tint = new THREE.Color();

function Merged({ geometry, cast = true, receive = true }) {
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={flat} castShadow={cast} receiveShadow={receive} />;
}

function Instances({ items, geometry, material = white, place, cast = true, receive = false }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((item, i) => {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      const colour = place(item, dummy, i);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (colour) mesh.setColorAt(i, tint.set(colour));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, place]);
  if (!items.length) return null;
  return <instancedMesh key={items.length} ref={ref} args={[geometry, material, items.length]} castShadow={cast} receiveShadow={receive} />;
}

// ---------- trees: [x, z, height, seed] ----------
const trunkGeo = new THREE.CylinderGeometry(0.07, 0.1, 0.45, 5).translate(0, 0.22, 0);
const crownGeo = new THREE.IcosahedronGeometry(0.38, 0).scale(1, 1.05, 1).translate(0, 0.66, 0);
const coneGeo = new THREE.ConeGeometry(0.3, 0.95, 6).translate(0, 0.73, 0);
const LEAVES = ['#7fbf7a', '#98c96f', '#6cae7d', '#aed083', '#5f9f72', '#c8cf7a'];
const PINES = ['#4f8f6c', '#3f7f68', '#5c9b6f'];
const placeTrunk = ([x, z, h], o) => { o.position.set(x, 0, z); o.scale.setScalar(h); return '#a98467'; };
const placeCrown = ([x, z, h, s], o) => { o.position.set(x, 0, z); o.scale.setScalar(h * 1.08); o.rotation.y = s; return LEAVES[s % LEAVES.length]; };
const placePine = ([x, z, h, s], o) => { o.position.set(x, 0, z); o.scale.setScalar(h * 1.15); o.rotation.y = s; return PINES[s % PINES.length]; };

function Trees({ trees }) {
  const [leafy, pines] = useMemo(() => [trees.filter((t) => t[3] % 4 !== 0), trees.filter((t) => t[3] % 4 === 0)], [trees]);
  return (
    <>
      <Instances items={trees} geometry={trunkGeo} place={placeTrunk} />
      <Instances items={leafy} geometry={crownGeo} place={placeCrown} />
      <Instances items={pines} geometry={coneGeo} place={placePine} />
    </>
  );
}

// ---------- lamps ----------
const poleGeo = new THREE.CylinderGeometry(0.12, 0.18, 6, 5).translate(0, 3, 0);
const globeGeo = new THREE.IcosahedronGeometry(0.55, 1).translate(0, 6.4, 0);
const glow = new THREE.MeshLambertMaterial({ color: '#fff0b8', emissive: '#ffd873', emissiveIntensity: 0.55 });
const dark = new THREE.MeshLambertMaterial({ color: '#3d4448' });
const placeLamp = ([x, z], o) => { o.position.set(x, 0, z); };
const Lamps = ({ lamps }) => (
  <>
    <Instances items={lamps} geometry={poleGeo} material={dark} place={placeLamp} />
    <Instances items={lamps} geometry={globeGeo} material={glow} place={placeLamp} cast={false} />
  </>
);

const stoneGeo = new THREE.BoxGeometry(1.45, 0.12, 1.45);
const placeStone = (c, o) => { o.position.set(c.x, 0.56, c.z); o.rotation.y = -c.angle; return c.colour; };

// ---------- water ----------
const waterMaterial = new THREE.ShaderMaterial({
  fog: true,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 } }]),
  vertexShader: /* glsl */ `
    #include <fog_pars_vertex>
    varying vec2 vPos;
    void main() {
      vPos = (modelMatrix * vec4(position, 1.0)).xz;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */ `
    #include <fog_pars_fragment>
    uniform float time;
    varying vec2 vPos;
    void main() {
      float a = sin(vPos.x * 0.11 + time * 0.9 + sin(vPos.y * 0.07 + time * 0.4) * 1.6);
      float b = sin(vPos.y * 0.19 - time * 0.7 + sin(vPos.x * 0.05) * 2.0);
      vec3 colour = mix(vec3(0.155, 0.43, 0.60), vec3(0.24, 0.55, 0.70), 0.5 + 0.35 * a * b);
      colour += vec3(0.22) * smoothstep(0.86, 1.0, a * b);
      gl_FragColor = vec4(colour, 1.0);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});

function Water({ areas }) {
  const geometry = useMemo(() => {
    const pos = [];
    for (const a of areas.filter((q) => q.kind === 'water')) {
      const ring = a.p.map(([x, z]) => new THREE.Vector2(x, z));
      // a positive shoelace in x/z faces down, so flip those triangles
      const flip = shoelace(a.p) > 0;
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape([...ring], [])) {
        for (const v of flip ? [i, k, j] : [i, j, k]) pos.push(a.p[v][0], 0.36, a.p[v][1]);
      }
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  }, [areas]);
  useFrame((state) => { waterMaterial.uniforms.time.value = state.clock.elapsedTime; });
  return <mesh geometry={geometry} material={waterMaterial} material-side={THREE.DoubleSide} />;
}

// ---------- ducks ----------
const bodyGeo = new THREE.IcosahedronGeometry(1, 0).scale(1.7, 0.8, 1);
const headGeo = new THREE.IcosahedronGeometry(0.65, 0);
const billGeo = new THREE.ConeGeometry(0.28, 0.8, 4).rotateZ(-Math.PI / 2);
const duckWhite = new THREE.MeshLambertMaterial({ color: '#fffaf0' });
const duckGreen = new THREE.MeshLambertMaterial({ color: '#2f7d5b' });
const duckOrange = new THREE.MeshLambertMaterial({ color: '#f29c38' });

function Ducks({ home }) {
  const group = useRef();
  const ducks = useMemo(() => Array.from({ length: 9 }, (_, i) => ({
    x: home[0] + (hash(i + 40) - 0.5) * 50, z: home[1] + (hash(i + 60) - 0.5) * 110,
    r: 4 + hash(i + 80) * 8, speed: (hash(i + 90) < 0.5 ? -1 : 1) * (0.12 + hash(i) * 0.15), phase: hash(i + 7) * 6.28,
  })), [home]);
  useFrame((state) => {
    group.current.children.forEach((duck, i) => {
      const d = ducks[i];
      const a = d.phase + state.clock.elapsedTime * d.speed;
      duck.position.set(d.x + Math.cos(a) * d.r, 0.85 + Math.sin(a * 7) * 0.08, d.z + Math.sin(a) * d.r);
      duck.rotation.y = -a - (Math.sign(d.speed) * Math.PI) / 2;
    });
  });
  return (
    <group ref={group}>
      {ducks.map((_, i) => (
        <group key={i} scale={1.8}>
          <mesh geometry={bodyGeo} material={duckWhite} />
          <mesh geometry={headGeo} material={i % 3 ? duckWhite : duckGreen} position={[1.3, 0.9, 0]} />
          <mesh geometry={billGeo} material={duckOrange} position={[2.1, 0.85, 0]} />
        </group>
      ))}
    </group>
  );
}

// ---------- SkyTrain ----------
const carGeo = new THREE.BoxGeometry(11.5, 2.6, 2.7);
const stripeGeo = new THREE.BoxGeometry(11.6, 0.8, 2.78);
const carMaterial = new THREE.MeshLambertMaterial({ color: '#f3f6f8' });
const stripeMaterial = new THREE.MeshLambertMaterial({ color: '#2a5f9e' });

function Train({ rails }) {
  const group = useRef();
  // Join the guideway pieces of one track, starting from the longest piece.
  const track = useMemo(() => {
    const parts = rails.filter((r) => r.kind === 'skytrain').map((r) => r.p);
    if (!parts.length) return null;
    const length = (p) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
    let line = parts.sort((a, b) => length(b) - length(a)).shift();
    const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 3;
    for (let found = true; found;) {
      found = false;
      parts.forEach((p, i) => {
        if (found) return;
        if (near(line.at(-1), p[0])) line = [...line, ...p.slice(1)];
        else if (near(p.at(-1), line[0])) line = [...p.slice(0, -1), ...line];
        else return;
        parts.splice(i, 1);
        found = true;
      });
    }
    const at = [0];
    for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    return { line, at, total: at.at(-1) };
  }, [rails]);
  useFrame((state) => {
    if (!track) return;
    const { line, at, total } = track;
    const head = (state.clock.elapsedTime * 16 + total * 0.6) % (total + 60);
    group.current.children.forEach((car, n) => {
      const s = head - n * 12.2;
      car.visible = s > 0 && s < total;
      if (!car.visible) return;
      let i = 1;
      while (at[i] < s) i++;
      const t = (s - at[i - 1]) / (at[i] - at[i - 1] || 1);
      const [ax, az] = line[i - 1], [bx, bz] = line[i];
      car.position.set(ax + (bx - ax) * t, GUIDEWAY_Y + 1.6, az + (bz - az) * t);
      car.rotation.y = -Math.atan2(bz - az, bx - ax);
    });
  });
  if (!track) return null;
  return (
    <group ref={group}>
      {[0, 1, 2, 3].map((n) => (
        <group key={n}>
          <mesh geometry={carGeo} material={carMaterial} />
          <mesh geometry={stripeGeo} material={stripeMaterial} />
        </group>
      ))}
    </group>
  );
}

// ---------- landmarks ----------
const puffGeo = new THREE.IcosahedronGeometry(0.5, 1);
function Steam({ position, scale }) {
  const group = useRef();
  useFrame((state) => {
    group.current.children.forEach((puff, i) => {
      const t = (state.clock.elapsedTime * 0.35 + i / 5) % 1;
      puff.position.set(Math.sin(i * 2.4 + t * 3) * 0.3 + t * 0.9, 5.4 + t * 3.6, 0);
      puff.scale.setScalar(0.35 + t * 1.1);
      puff.material.opacity = 0.85 * (1 - t);
    });
  });
  return (
    <group ref={group} position={position} scale={scale}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} geometry={puffGeo}>
          <meshLambertMaterial color="#ffffff" transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Landmark({ item }) {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}models/${item.file}`);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    gl.shadowMap.needsUpdate = true;
  }, [scene, gl]);
  return (
    <>
      <primitive object={scene} position={[item.x, 0, item.z]} scale={item.scale} />
      {item.id === 'steam-clock' && <Steam position={[item.x, 0, item.z]} scale={item.scale} />}
    </>
  );
}

function Labels({ data, onFocus }) {
  const labels = [
    ...data.landmarks.map((l) => ({ name: l.name, x: l.x, z: l.z, y: l.labelY, span: l.span, landmark: true })),
    ...data.labels,
  ];
  return labels.map((l) => (
    <Html key={l.name} position={[l.x, l.y, l.z]} center zIndexRange={[5, 0]}>
      <button type="button" className={l.landmark ? 'label landmark' : 'label'} onClick={() => onFocus(l)}>{l.name}</button>
    </Html>
  ));
}

export function Scene({ data, labels, onFocus }) {
  const gl = useThree((s) => s.gl);
  const built = useMemo(() => ({
    ground: groundGeometry(data),
    buildings: buildingsGeometry(data.buildings),
    guideway: guidewayGeometry(data.rails, data.bounds),
    mountains: mountainGeometry(data.bounds),
    stones: cobbles(data.roads),
  }), [data]);
  const lake = useMemo(() => (data.id === 'trout-lake' ? [data.labels[0].x, data.labels[0].z] : null), [data]);
  // Nothing big moves, so the shadow map is drawn once per scene.
  useEffect(() => { gl.shadowMap.needsUpdate = true; }, [gl, built]);
  return (
    <>
      <Merged geometry={built.ground} cast={false} />
      <Merged geometry={built.buildings} />
      <Merged geometry={built.guideway} />
      <Merged geometry={built.mountains} cast={false} receive={false} />
      <Water areas={data.areas} />
      <Trees trees={data.trees} />
      <Lamps lamps={data.lamps} />
      <Instances items={built.stones} geometry={stoneGeo} place={placeStone} cast={false} receive />
      <Train rails={data.rails} />
      {lake && <Ducks home={lake} />}
      {data.landmarks.map((l) => <Landmark key={l.id} item={l} />)}
      {labels && <Labels data={data} onFocus={onFocus} />}
    </>
  );
}
