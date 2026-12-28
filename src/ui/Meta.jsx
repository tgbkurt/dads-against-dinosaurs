// What stays between runs: The Garage (permanent upgrades for Dad Points) and the goals that unlock cards.
// Both open from the dad select screen and from the end screen. The numbers and rules are in game/meta.js.
import { useEffect, useRef, useState } from 'react';
import { BRANCHES, buy, canBuy, goalProgress, GOALS, level, meta, price, reached, refund, TREE } from '../game/meta.js';
import { UPGRADES } from '../game/progress.js';
import { play } from '../audio/engine.js';
import { Icon } from './hud/Icon.jsx';

const Pips = ({ n, max }) => <span className="pips">{Array.from({ length: max }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;

function Upgrade({ id, onBuy }) {
  const u = TREE[id], n = level(id), cost = price(id);
  const missing = Object.entries(u.needs ?? {}).filter(([q, want]) => level(q) < want);
  const state = cost === null ? 'full' : missing.length ? 'shut' : canBuy(id) ? 'open' : 'poor';
  return (
    <button type="button" className={`item ${state}`} disabled={state !== 'open'} onClick={() => onBuy(id)}
      aria-label={`${u.name}, level ${n} of ${u.max}. ${u.text}. ${cost === null ? 'Full' : `${cost} points`}`}>
      <span className="art"><Icon name={id} /></span>
      <span className="what">
        <b>{u.name}</b>
        {missing.length ? `Needs ${missing.map(([q, want]) => `${TREE[q].name} ${want}`).join(' and ')}` : u.text}
        <Pips n={n} max={u.max} />
      </span>
      <span className="price">{cost === null ? 'Full' : cost}</span>
    </button>
  );
}

function Garage() {
  const [, redraw] = useState(0);
  const change = (done) => { if (done !== false) { play('ui_select'); redraw((n) => n + 1); } };
  return (
    <>
      <h2 className="gold-text">The Garage</h2>
      <p className="purse" aria-live="polite"><b>{meta.points}</b> Dad Points to spend. What you buy here counts from your next run.</p>
      <div className="branches">
        {Object.entries(BRANCHES).map(([branch, title]) => (
          <section key={branch}>
            <h3>{title}</h3>
            {Object.keys(TREE).filter((id) => TREE[id].branch === branch).map((id) => <Upgrade key={id} id={id} onBuy={(q) => change(buy(q))} />)}
          </section>
        ))}
      </div>
      <button type="button" className="undo" disabled={!Object.keys(meta.tree).length} onClick={() => change(refund())}>Take everything back for full points</button>
    </>
  );
}

function Goals() {
  return (
    <>
      <h2 className="gold-text">Goals</h2>
      <p className="purse">Every goal adds a new card to your level-ups, for good.</p>
      <div className="goals">
        {Object.entries(GOALS).map(([id, g]) => {
          const card = UPGRADES[g.unlocks], n = goalProgress(id), done = reached(id);
          return (
            <div key={id} className={`item ${done ? 'full' : ''}`}>
              <span className="art"><Icon name={g.unlocks} /></span>
              <span className="what">
                <b>{g.name}</b>
                {g.text}
                <span className="bar" role="img" aria-label={`${n} of ${g.count}`}><i style={{ width: `${(n / g.count) * 100}%` }} /></span>
                <em>{done ? 'Unlocked' : 'Unlocks'} {card.name}: {card.text}</em>
              </span>
              <span className="price">{meta.fresh.includes(id) ? 'New' : done ? 'Done' : `${n}/${g.count}`}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}

/** The two buttons and the screen they open. `open` is 'garage', 'goals' or null and is kept by the screen around it. */
export function MetaButtons({ open, setOpen }) {
  const screen = useRef();
  useEffect(() => {
    if (!open) return undefined;
    screen.current.focus(); // so that Tab goes on from here, and the page starts at the top
    const key = (e) => { if (e.code === 'Escape') { e.stopImmediatePropagation(); setOpen(null); } };
    window.addEventListener('keydown', key, true); // before the settings screen gets it
    return () => window.removeEventListener('keydown', key, true);
  }, [open, setOpen]);
  const ready = Object.keys(TREE).some(canBuy);
  return (
    <>
      <nav className="metalinks">
        <button type="button" className={ready ? 'ready' : ''} onClick={() => setOpen('garage')}><Icon name="garage" />The Garage<b>{meta.points}</b></button>
        <button type="button" onClick={() => setOpen('goals')}><Icon name="goals" />Goals<b>{meta.done.length}/{Object.keys(GOALS).length}</b></button>
      </nav>
      {open && (
        <div className="meta" ref={screen} tabIndex={-1} role="dialog" aria-modal="true" aria-label={open === 'garage' ? 'The Garage' : 'Goals'}>
          {open === 'garage' ? <Garage /> : <Goals />}
          <button type="button" className="ribbon" onClick={() => setOpen(null)}>Back</button>
        </div>
      )}
    </>
  );
}

/** For the end screen: the points this run brought and the cards it unlocked. */
export function Earned() {
  if (!meta.earned) return null;
  return (
    <div className="earned">
      <p><b>+{meta.earned.total}</b> Dad Points</p>
      {meta.earned.lines.length > 0 && <small>{meta.earned.lines.map(([text, points]) => <span key={text}>{text} <b>{points}</b></span>)}</small>}
      {meta.fresh.map((id) => <p key={id} className="fresh"><Icon name={GOALS[id].unlocks} />{GOALS[id].name}: {UPGRADES[GOALS[id].unlocks].name} unlocked</p>)}
    </div>
  );
}
