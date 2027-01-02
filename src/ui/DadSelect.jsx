// The home page: who plays, which dad and where. Nothing starts until Play (or Enter, or Start on a controller);
// then the choices go into the address (?dad=, ?map=, ?partner=0, ?players=2) and the game opens.
import { useEffect, useState } from 'react';
import { GUNS } from '../game/progress.js';
import { controls } from '../game/input.js';
import { MAPS } from '../level/maps/index.js';
import { MetaButtons } from './Meta.jsx';
import { Settings } from './Settings.jsx';
import { BIG_ID, BIG_TROUT_LAKE_OPEN, lastChoices, rememberChoices, startRun, WAVE_ID, WAVE_MODE_OPEN, whoOf } from './menu.js';

// `file` is the dad's name in the game's code; the pictures are square, transparent and show the whole figure.
const DADS = [
  { id: 'alex', name: 'Alex', file: 'hank', text: 'Wide, short blasts. Best against a crowd.' },
  { id: 'murat', name: 'Murat', file: 'jerry', text: 'Narrow, long shots that go through a whole line of dinos.' },
];
const WHO = [
  { id: 'one', name: 'One dad', sub: 'You alone' },
  { id: 'two', name: 'Two dads', sub: 'One plays himself' },
  { id: 'players', name: 'Two players', sub: 'Second controller' },
];
// who sleeps on the last flag of each map (GUARDS in game/combat.js)
const BOSS = { 'trout-lake': 'Gary', kitsilano: 'Linda', chinatown: 'Kevin', downtown: 'Ms. Rex', gastown: 'Doug', granville: 'Spino', stanley: 'Theri', [BIG_ID]: 'Gary' };

const params = () => new URLSearchParams(window.location.search);
const forced = params().has('select');
// Automated tests skip the screen; ?select opens it anyway.
export const NEEDS_DAD = forced || (!params().has('dad') && !navigator.webdriver);

// a game that is being played: the home page opens with the same choices next time
if (!NEEDS_DAD && params().has('dad')) rememberChoices({ dad: lastChoices().dad, who: whoOf(params()), map: params().get('map') ?? 'trout-lake' });

// the flag maps in their order, then the test map with the same painted picture, shown closer
const flagMaps = () => [
  ...MAPS.filter((m) => !m.unlisted).map((m) => ({ id: m.id, name: m.name, picture: m.id })),
  ...(BIG_TROUT_LAKE_OPEN ? [{ id: BIG_ID, name: 'Trout Lake, big', picture: 'trout-lake', test: true }] : []),
];

function opening() {
  const { dad, who, map } = lastChoices();
  const known = flagMaps().some((m) => m.id === map) || (WAVE_MODE_OPEN && map === WAVE_ID);
  return { dad, who, map: known ? map : 'trout-lake' };
}

export function DadSelect() {
  const [open, setOpen] = useState(null); // The Garage or the goals, on top of this screen
  const [settings, setSettings] = useState(false);
  const [choice, setChoice] = useState(opening);
  const [flagMap, setFlagMap] = useState(() => (choice.map === WAVE_ID ? 'trout-lake' : choice.map)); // kept while the other tab is up
  const [pad, setPad] = useState(controls.device === 'pad');
  const { dad, who, map } = choice;
  const set = (more) => setChoice((c) => ({ ...c, ...more }));
  const maps = flagMaps();
  const wave = map === WAVE_ID;
  const where = wave ? 'Art Gallery' : maps.find((m) => m.id === map).name;
  const pickMap = (id) => { setFlagMap(id); set({ map: id }); };
  const play = () => startRun(choice);

  useEffect(() => {
    const timer = setInterval(() => setPad(controls.device === 'pad'), 200);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (open) return undefined; // The Garage and the goals take care of their own keys
    const key = (e) => {
      if (settings) { if (e.code === 'Escape') setSettings(false); return; }
      const i = ['Digit1', 'Digit2'].indexOf(e.code);
      if (i >= 0) set({ dad: DADS[i].id });
      // on a button, Enter presses that button; anywhere else it plays
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat && !e.target.closest?.('button, a, input')) play();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, settings, choice]);

  // a click leaves the keyboard's focus alone, so that Enter still plays after choosing with the mouse
  const choose = (chosen, onPick) => ({ type: 'button', 'aria-pressed': chosen, onClick: onPick, onMouseDown: (e) => e.preventDefault() });

  return (
    <main className="select home">
      <header className="home-head">
        <div className="logo"><b>D.A.D</b><span>DADS AGAINST DINOSAURS</span></div>
        <div className="home-actions">
          <MetaButtons open={open} setOpen={setOpen} />
          <nav className="metalinks"><button type="button" onClick={() => setSettings(true)}>Settings</button></nav>
        </div>
      </header>

      <div className="home-body">
        <section className="home-left">
          <h2>Who plays</h2>
          <div className="whos" role="group" aria-label="Who plays">
            {WHO.map((w) => <button {...choose(who === w.id, () => set({ who: w.id }))} className={`who${who === w.id ? ' on' : ''}`} key={w.id}><b>{w.name}</b><small>{w.sub}</small></button>)}
          </div>
          <h2>Your dad</h2>
          <div className="dads">
            {DADS.map((d, i) => (
              <button {...choose(dad === d.id, () => set({ dad: d.id }))} className={`dadcard${dad === d.id ? ' on' : ''}`} data-pad-first={dad === d.id || undefined} key={d.id}>
                <span className="view"><img src={`/assets/ui/posters/${d.id}.webp`} alt="" /></span>
                <b>{d.name}</b>
                <span className="gun"><strong>{GUNS[d.file].name}</strong>{d.text}</span>
                <kbd>{i + 1}</kbd>
              </button>
            ))}
          </div>
        </section>

        <section className="home-right">
          <div className="tabs" role="group" aria-label="Mode">
            <button {...choose(!wave, () => set({ map: flagMap }))} className={`tab${wave ? '' : ' on'}`} data-tab>Flag maps</button>
            {WAVE_MODE_OPEN && <button {...choose(wave, () => set({ map: WAVE_ID }))} className={`tab${wave ? ' on' : ''}`} data-tab>Survive the wave</button>}
          </div>
          {wave ? (
            <button {...choose(true, () => set({ map: WAVE_ID }))} className="wavecard on">
              <span className="pic"><img src="/assets/ui/maps/art-gallery-card.webp" alt="" /></span>
              <b>Vancouver Art Gallery</b>
              <span>Ten waves come up three streets. Hold the barricades, repair them between waves.</span>
            </button>
          ) : (
            <div className="maps">
              {maps.map((m, i) => (
                <button {...choose(map === m.id, () => pickMap(m.id))} className={`mapcard${map === m.id ? ' on' : ''}${m.test ? ' test' : ''}`} key={m.id}>
                  <span className="pic"><img src={`/assets/ui/maps/${m.picture}.webp`} alt="" />{m.test && <i className="tag">Test</i>}</span>
                  <b>{i + 1}. {m.name}</b>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <footer className="home-bar">
        <p>
          <b>{DADS.find((d) => d.id === dad).name} · {WHO.find((w) => w.id === who).name} · {where}</b>
          <span>{wave ? 'Survive all ten waves.' : `Raise the flags, beat ${BOSS[map]}, get back to the minivan.`}</span>
        </p>
        {pad && <ul className="pads"><li><kbd>D-pad</kbd>Choose</li><li><kbd>A</kbd>Pick</li><li><kbd>LB RB</kbd>Mode</li><li><kbd>Menu</kbd>Play</li></ul>}
        <button type="button" className="play" data-play onClick={play}>Play</button>
      </footer>

      {settings && <Settings home onClose={() => setSettings(false)} />}
    </main>
  );
}
