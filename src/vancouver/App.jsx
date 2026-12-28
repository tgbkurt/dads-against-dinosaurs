import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, OrthographicCamera } from '@react-three/drei';
import * as THREE from 'three';
import { Scene } from './Scene.jsx';

const TABS = [
  { id: 'trout-lake', name: 'Trout Lake' },
  { id: 'gastown', name: 'Gastown' },
  { id: 'downtown', name: 'Downtown', soon: 'Phase 2' },
  { id: 'kitsilano', name: 'Kitsilano', soon: 'Phase 3' },
];

// Opening view: looking roughly north so the mountains sit behind the board.
const POLAR = { 'trout-lake': THREE.MathUtils.degToRad(48), gastown: THREE.MathUtils.degToRad(38) };
const AZIMUTH = THREE.MathUtils.degToRad(-18);
const DISTANCE = 2000;
const PORTRAIT_WIDTH = { 'trout-lake': 540, gastown: 580 }; // metres across on a phone

function homeView(data, width, height) {
  const { minX, maxX, minZ, maxZ } = data.bounds;
  const w = maxX - minX, d = maxZ - minZ;
  const c = Math.cos(AZIMUTH), s = Math.abs(Math.sin(AZIMUTH));
  const across = w * c + d * s;
  const tall = (w * s + d * c) * Math.cos(POLAR[data.id]) + w * 0.36;
  if (width < height) {
    return { zoom: width / PORTRAIT_WIDTH[data.id], target: [data.id === 'trout-lake' ? -60 : 0, 0, -50] };
  }
  return { zoom: Math.min(width / (across * 1.02), height / (tall * 0.98)), target: [(minX + maxX) / 2, 0, (minZ + maxZ) / 2 - d * 0.14] };
}

function Rig({ data, focus, resetKey }) {
  const controls = useRef();
  const flight = useRef(null);
  const { camera, size } = useThree();
  const portrait = size.width < size.height;

  useEffect(() => {
    const view = homeView(data, size.width, size.height);
    const target = new THREE.Vector3(...view.target);
    camera.position.setFromSphericalCoords(DISTANCE, POLAR[data.id], AZIMUTH).add(target);
    camera.zoom = view.zoom;
    camera.updateProjectionMatrix();
    controls.current.target.copy(target);
    controls.current.update();
    flight.current = null;
  }, [data, camera, portrait, resetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!focus) return;
    flight.current = { target: new THREE.Vector3(focus.x, 0, focus.z), zoom: Math.min(size.width, size.height) / (focus.span ?? 330) };
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dt) => {
    const f = flight.current;
    if (!f) return;
    const k = 1 - Math.exp(-dt * 6);
    const step = f.target.clone().sub(controls.current.target).multiplyScalar(k);
    controls.current.target.add(step);
    camera.position.add(step);
    camera.zoom += (f.zoom - camera.zoom) * k;
    camera.updateProjectionMatrix();
    controls.current.update();
    if (step.length() < 0.05 && Math.abs(f.zoom - camera.zoom) < 0.005) flight.current = null;
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      screenSpacePanning={false}
      minZoom={0.25}
      maxZoom={14}
      minPolarAngle={0.15}
      maxPolarAngle={THREE.MathUtils.degToRad(68)}
      zoomToCursor
      onStart={() => { flight.current = null; }}
    />
  );
}

function Daylight({ data }) {
  const light = useRef();
  const { minX, maxX, minZ, maxZ } = data.bounds;
  const r = Math.hypot(maxX - minX, maxZ - minZ) / 2 + 20;
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const cam = light.current.shadow.camera;
    Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: 100, far: 1900 });
    cam.updateProjectionMatrix();
    gl.shadowMap.needsUpdate = true;
  }, [r, gl]);
  return (
    <>
      <hemisphereLight args={['#f2f8ff', '#d6c3a4', 1.85]} />
      <directionalLight ref={light} position={[-260, 720, 560]} intensity={1.85} color="#fff1da" castShadow
        shadow-mapSize={[4096, 4096]} shadow-bias={-0.0004} shadow-normalBias={0.6} />
    </>
  );
}

// Frame rate and draw statistics, read by the screenshot script and shown with ?stats.
function Meter({ onSample }) {
  const acc = useRef({ frames: 0, since: performance.now() });
  useFrame(({ gl }) => {
    const a = acc.current;
    a.frames++;
    const now = performance.now();
    if (now - a.since < 1000) return;
    const sample = { fps: Math.round((a.frames * 1000) / (now - a.since)), calls: gl.info.render.calls, triangles: gl.info.render.triangles };
    window.__diorama = { ...window.__diorama, ...sample };
    onSample(sample);
    a.frames = 0;
    a.since = now;
  });
  return null;
}

export function App() {
  const fromHash = () => TABS.find((t) => !t.soon && `#${t.id}` === window.location.hash)?.id ?? 'trout-lake';
  const [hood, setHood] = useState(fromHash);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [labels, setLabels] = useState(true);
  const [focus, setFocus] = useState(null);
  const [resetKey, setResetKey] = useState(0);
  const [stats, setStats] = useState(null);
  const showStats = new URLSearchParams(window.location.search).has('stats');

  useEffect(() => {
    const onHash = () => setHood(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    let live = true;
    setData(null);
    setFocus(null);
    setError(null);
    window.__diorama = {};
    fetch(`${import.meta.env.BASE_URL}data/${hood}.json`)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((d) => { if (live) { setData(d); window.__diorama = { hood: d.id }; } })
      .catch((e) => { if (live) setError(String(e)); });
    return () => { live = false; };
  }, [hood]);

  return (
    <>
      <Canvas shadows="percentage" dpr={[1, 2]} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => { gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; gl.toneMapping = THREE.NoToneMapping; }}>
        <OrthographicCamera makeDefault near={1} far={6000} position={[0, DISTANCE, DISTANCE]} />
        <fog attach="fog" args={['#dbe9f2', DISTANCE + 250, DISTANCE + 2100]} />
        {data && (
          <Suspense fallback={null}>
            <Daylight data={data} />
            <Scene key={data.id} data={data} labels={labels} onFocus={(l) => setFocus({ ...l })} />
            <Rig data={data} focus={focus} resetKey={resetKey} />
          </Suspense>
        )}
        <Meter onSample={setStats} />
      </Canvas>

      <header>
        <nav>
          {TABS.map((t) => (
            <button key={t.id} type="button" className={t.id === hood ? 'tab active' : 'tab'} disabled={!!t.soon}
              title={t.soon} onClick={() => { window.location.hash = t.id; }}>
              {t.name}
            </button>
          ))}
        </nav>
        <div className="tools">
          <button type="button" className={labels ? 'tool active' : 'tool'} aria-pressed={labels} onClick={() => setLabels(!labels)}>Labels</button>
          <button type="button" className="tool" onClick={() => { setFocus(null); setResetKey(resetKey + 1); }}>Reset view</button>
        </div>
      </header>

      {!data && <p className="loading">{error ? `Could not load the map data (${error}). Run: npm run data` : 'Loading…'}</p>}
      {showStats && stats && <p className="stats">{stats.fps} fps · {stats.calls} draws · {Math.round(stats.triangles / 1000)}k tris</p>}

      <footer>
        <span>Drag to rotate · right-drag or two fingers to pan · scroll or pinch to zoom</span>
        <span>
          Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> ·
          Buildings: <a href="https://overturemaps.org" target="_blank" rel="noreferrer">Overture Maps Foundation</a> ·
          Street trees: <a href="https://opendata.vancouver.ca" target="_blank" rel="noreferrer">City of Vancouver</a> Open Data
        </span>
      </footer>
    </>
  );
}
