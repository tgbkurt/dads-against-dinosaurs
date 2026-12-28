// Start screen: choose a dad, the choice goes into the address (?dad=) and the game opens.
import { useEffect, useState } from 'react';
import { GUNS } from '../game/progress.js';
import { MetaButtons } from './Meta.jsx';

// `file` is the dad's name in the game's code; the pictures are square, transparent and show the whole figure.
const DADS = [
  { id: 'alex', name: 'Alex', file: 'hank', text: 'Wide, short blasts. Best against a crowd.' },
  { id: 'murat', name: 'Murat', file: 'jerry', text: 'Narrow, long shots that go through a whole line of dinos.' },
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
  const [open, setOpen] = useState(null); // The Garage or the goals, on top of this screen
  useEffect(() => {
    if (open) return undefined;
    const key = (e) => { const i = ['Digit1', 'Digit2'].indexOf(e.code); if (i >= 0) start(DADS[i].id); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);
  return (
    <main className="select">
      <div className="logo"><b>D.A.D</b><span>DADS AGAINST DINOSAURS</span></div>
      <h1 className="gold-text">Choose your dad</h1>
      <p className="both">The other one comes along and fights beside you.</p>
      <div className="dads">
        {DADS.map((d, i) => (
          <button type="button" className="poster" key={d.id} onClick={() => start(d.id)}>
            <span className="view"><img src={`/assets/ui/posters/${d.id}.webp`} alt="" /></span>
            <b>{d.name}</b>
            <span className="gun"><Fan gun={GUNS[d.file]} /><span><strong>{GUNS[d.file].name}</strong>{d.text}</span></span>
            <kbd>{i + 1}</kbd>
          </button>
        ))}
      </div>
      <MetaButtons open={open} setOpen={setOpen} />
    </main>
  );
}
