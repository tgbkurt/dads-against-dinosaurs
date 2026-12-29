// The loading screen, and what happens when a file doesn't arrive. App.jsx puts Guard and Arrived inside the
// canvas around the map, and Loading on top of the page until the first pictures of the map are drawn.
// index.html shows the same screen, without the numbers, while this code itself is still on its way.
import { Component, useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useProgress, useTexture } from '@react-three/drei';
import { DefaultLoadingManager } from 'three';
import { MAP } from '../level/maps/index.js';
import { PROPS } from '../level/maps/props.js';

const TRIES = 3; // for one file, before the game goes on without it
const SPARE = 3; // this many files may be missing; more means that the connection is gone
const NEEDED = /\/assets\/(dads|dinos)\//; // no game without these
const FRAMES = 3; // drawn behind the screen: the first ones are slow
const FADE = 500; // ms, as in hud.css
const TIP = 6000; // ms

// Stand-ins for a missing file: a model with nothing in it, and a picture of one clear pixel.
const NO_MODEL = `data:application/json,${encodeURIComponent('{"asset":{"version":"2.0"},"scene":0,"scenes":[{}]}')}`;
const NO_PICTURE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const isModel = (url) => /\.gl(b|tf)$/.test(url);

const tries = new Map(), missing = new Set();
DefaultLoadingManager.setURLModifier((url) => (missing.has(url) ? (isModel(url) ? NO_MODEL : NO_PICTURE) : url));

/** Asks for the file again, or goes on without it. Returns the seconds to wait first, or null if the game can't go on. */
function again(error) {
  const url = /Could not load (\S+):/.exec(error?.message)?.[1];
  if (!url || missing.has(url)) return null;
  const n = (tries.get(url) ?? 0) + 1;
  tries.set(url, n);
  if (n >= TRIES) {
    if (NEEDED.test(url) || missing.size >= SPARE) return null;
    missing.add(url);
    console.warn(`Playing without ${url}`);
  }
  (isModel(url) ? useGLTF : useTexture).clear(url);
  return n >= TRIES ? 0 : n;
}

export class Guard extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error) {
    const wait = again(error);
    if (wait === null) this.props.onFail();
    else this.timer = setTimeout(() => this.setState({ failed: false }), wait * 1000);
  }

  componentWillUnmount() { clearTimeout(this.timer); }

  render() { return this.state.failed ? null : this.props.children; }
}

/** Stands last inside Suspense, so it only runs once everything else is there. */
export function Arrived({ onArrive }) {
  const frames = useRef(0);
  useFrame(() => { if (++frames.current === FRAMES) onArrive(); });
  return null;
}

const touch = window.matchMedia('(pointer: coarse)').matches;
const TIPS = [
  'We told everyone we’re getting milk.',
  'Red marks on the ground mean move. Bad knees are no excuse.',
  'The minivan is parked. Nobody remembers where the keys are.',
  'A dad is down? Stand next to him. It helps.',
  'Somebody touched the thermostat. We’ll deal with that later.',
  `Dash: ${touch ? 'tap the button' : 'press Space'}. Works on raptors and small talk.`,
  'Rest in a street with a raised flag. The kids there are asleep.',
  'This is not a nap. We are resting our eyes.',
  `Lost? ${touch ? 'Tap the small map' : 'Press M'}. Asking for directions is not an option.`,
  'Crates are worth the walk. Whoever guards them disagrees.',
];

// The files are only known one after another, so the bar starts with the number the map will need at least.
const EXPECTED = MAP ? new Set(MAP.props.map((p) => PROPS[p.name].file)).size + 10 : 20;

export function Loading({ arrived, failed }) {
  const { loaded, total } = useProgress();
  const [gone, setGone] = useState(false);
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));
  const most = useRef(0); // the bar never goes back
  most.current = Math.max(most.current, Math.min(0.99, loaded / Math.max(total, EXPECTED)));
  const part = arrived ? 1 : most.current, last = loaded === total && loaded >= EXPECTED;
  useEffect(() => {
    if (!arrived) return undefined;
    const timer = setTimeout(() => setGone(true), FADE);
    return () => clearTimeout(timer);
  }, [arrived]);
  useEffect(() => {
    const timer = setInterval(() => setTip((n) => (n + 1) % TIPS.length), TIP);
    return () => clearInterval(timer);
  }, []);
  if (gone) return null;
  return (
    <main className={`loading${arrived ? ' gone' : ''}`}>
      <div className="logo"><b>D.A.D</b><span>DADS AGAINST DINOSAURS</span></div>
      {failed ? (
        <>
          <h1 className="gold-text">Flat tire</h1>
          <p className="tip" role="alert">Part of the game didn’t arrive. Check your connection and try again.</p>
          <button type="button" className="ribbon" autoFocus onClick={() => window.location.reload()}>Try again</button>
        </>
      ) : (
        <>
          <h1 className="gold-text">{MAP?.name ?? 'Gastown'}</h1>
          <div className="bar" role="progressbar" aria-label="Loading" aria-valuenow={Math.round(part * 100)}><i style={{ width: `${part * 100}%` }} /></div>
          <small>{last ? 'Waking the dinosaurs' : 'Driving there'} · {Math.round(part * 100)}%</small>
          <p className="tip" key={tip}>{TIPS[tip]}</p>
          {/* starts over with every file: it only shows up when nothing has arrived for a while */}
          <a className="late" key={`late ${loaded}`} href="">Taking too long? Start again</a>
        </>
      )}
      <img className="alex" src="/assets/ui/faces/alex.webp" alt="" />
      <img className="murat" src="/assets/ui/faces/murat.webp" alt="" />
    </main>
  );
}
