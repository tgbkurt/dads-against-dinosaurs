// Start screen: choose a dad, the choice goes into the address (?dad=) and the game opens.
import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { GUNS } from '../game/progress.js';

// `art`: a square, transparent full-body picture, for example '/assets/ui/posters/alex.webp'. Without one the 3D model is shown.
const DADS = [
  { id: 'alex', name: 'Alex', file: 'hank', art: null, text: 'Wide, short blasts. Best against a crowd.' },
  { id: 'murat', name: 'Murat', file: 'jerry', art: null, text: 'Narrow, long shots that go through a whole line of dinos.' },
];

const params = () => new URLSearchParams(window.location.search);
const forced = params().has('select');
// Automated tests skip the screen; ?select opens it anyway.
export const NEEDS_DAD = forced || (!params().has('dad') && !navigator.webdriver);

/** The address that leads back to the select screen. */
export function changeDadLink() {
  const p = params();
  p.delete('dad');
  p.delete('at');
  return `?${p}`;
}

function start(id) {
  const p = params();
  p.delete('select');
  p.set('dad', id);
  if (!p.has('map')) p.set('map', 'trout-lake');
  window.location.search = p;
}

function Model({ file, active }) {
  const root = useRef();
  const { scene, animations } = useGLTF(`/assets/dads/${file}.glb`, false);
  const { actions } = useAnimations(animations, root);
  useEffect(() => {
    const clip = actions[active ? 'Shoot' : 'Idle'];
    clip.reset().fadeIn(0.2).play();
    return () => { clip.fadeOut(0.2); };
  }, [actions, active]);
  useFrame(({ clock }) => { root.current.rotation.y = 0.35 + Math.sin(clock.elapsedTime * 0.6) * 0.25; });
  return <group ref={root}><primitive object={scene} /></group>;
}

// Small top view of where a shot lands (same scale for both dads): a wide cone or a long lane.
function Fan({ gun }) {
  const r = gun.range * 5;
  let shape;
  if (gun.line) {
    const w = Math.max(3, gun.width * 5);
    shape = `M${-w} 0V${-r}H${w}V0Z`;
  } else {
    const a = (gun.angle * Math.PI) / 180, x = Math.sin(a) * r, y = Math.cos(a) * r;
    shape = `M0 0L${-x} ${-y}A${r} ${r} 0 0 1 ${x} ${-y}Z`;
  }
  return (
    <svg viewBox="-40 -78 80 84" aria-hidden="true">
      <path d={shape} fill="#f0621b" />
      <circle r="4" fill="#160b08" />
    </svg>
  );
}

export function DadSelect() {
  const [active, setActive] = useState(null);
  useEffect(() => {
    const key = (e) => { const i = ['Digit1', 'Digit2'].indexOf(e.code); if (i >= 0) start(DADS[i].id); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <main className="select">
      <div className="logo"><b>D.A.D</b><span>DADS AGAINST DINOSAURS</span></div>
      <h1 className="gold-text">Choose your dad</h1>
      <div className="dads">
        {DADS.map((d, i) => (
          <button type="button" className="poster" key={d.id} onClick={() => start(d.id)}
            onPointerEnter={() => setActive(d.id)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(d.id)} onBlur={() => setActive(null)}>
            <span className="view">
              {d.art ? <img src={d.art} alt="" /> : <Canvas dpr={[1, 2]} camera={{ fov: 23, position: [0, 1.5, 5] }} onCreated={({ camera }) => camera.lookAt(0, 0.95, 0)}>
                <hemisphereLight args={['#cfe0ff', '#4a3a28', 1.6]} />
                <directionalLight position={[2.5, 4, 4]} intensity={3} color="#ffe2b0" />
                <directionalLight position={[-3, 3, -3]} intensity={2.5} color="#ff8a3d" />
                <Suspense fallback={null}><Model file={d.file} active={active === d.id} /></Suspense>
              </Canvas>}
            </span>
            <b>{d.name}</b>
            <span className="gun"><Fan gun={GUNS[d.file]} /><span><strong>{GUNS[d.file].name}</strong>{d.text}</span></span>
            <kbd>{i + 1}</kbd>
          </button>
        ))}
      </div>
    </main>
  );
}
