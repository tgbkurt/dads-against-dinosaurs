// On a new level the game pauses and one of up to three little film posters is picked (click or 1-2-3).
// The cards can be steered: reroll (R), lock one for later, banish one for the whole run.
import { useEffect, useState } from 'react';
import { banish, choose, lock, progress, reroll, UPGRADES } from '../game/progress.js';
import { DAD } from '../config.js';
import { Icon } from './hud/Icon.jsx';

/** The evolution this card brings closer: the one with the fewest levels still missing. */
function leadsTo(id) {
  const missing = (evo) => Object.entries(evo.needs).reduce((sum, [q, level]) => sum + Math.max(0, level - (progress.owned[q] ?? 0)), 0);
  return Object.entries(UPGRADES)
    .filter(([key, u]) => u.evolution && u.needs?.[id] > (progress.owned[id] ?? 0) && (!u.dad || u.dad === DAD) && !progress.banished.includes(key))
    .map(([, u]) => u).sort((a, b) => missing(a) - missing(b))[0]?.name;
}

export function LevelUp() {
  const [choices, setChoices] = useState(null);
  const [, redraw] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setChoices(progress.choices), 50);
    const key = (e) => {
      const n = /^(?:Digit|Numpad)([123])$/.exec(e.code)?.[1];
      const id = n && progress.choices?.[n - 1];
      if (id && choose(id)) setChoices(null);
      if (e.code === 'KeyR' && !e.repeat && reroll()) setChoices(progress.choices);
    };
    window.addEventListener('keydown', key);
    return () => { clearInterval(timer); window.removeEventListener('keydown', key); };
  }, []);
  if (!choices) return null;
  const steer = (done) => { if (done) { setChoices(progress.choices); redraw((n) => n + 1); } };
  return (
    <div className="levelup">
      <h2 className="gold-text">Level {progress.level}</h2>
      <div className="sub">Now showing: pick one</div>
      <div className="cards">
        {choices.map((id, i) => {
          const u = UPGRADES[id], n = progress.owned[id] ?? 0, locked = progress.locked === id, next = leadsTo(id);
          return (
            <div className={`slot${locked ? ' locked' : ''}`} key={id}>
              <button type="button" className={`poster${u.evolution ? ' evolution' : u.gear ? ' gear' : ''}`} onClick={() => { if (choose(id)) setChoices(null); }}>
                <small>{n > 0 ? `Level ${n} to ${n + 1}` : u.evolution ? 'Evolution' : u.gear ? 'New weapon' : 'Upgrade'}</small>
                <span className="art"><Icon name={id} /></span>
                {next && <em>Leads to {next}</em>}
                <b>{u.name}</b>
                {n > 0 && u.more ? u.more : u.text}
                <kbd>{i + 1}</kbd>
              </button>
              <div className="tools">
                <button type="button" className={locked ? 'on' : ''} aria-pressed={locked} onClick={() => steer(lock(id))}><Icon name="lock" />{locked ? 'Locked' : 'Lock'}</button>
                <button type="button" disabled={progress.banishes < 1 || choices.length < 2} onClick={() => steer(banish(id))}>Banish · {progress.banishes}</button>
              </div>
            </div>
          );
        })}
      </div>
      <button type="button" className="ribbon reroll" disabled={progress.rerolls < 1} onClick={() => steer(reroll())}>Reroll · {progress.rerolls}<kbd>R</kbd></button>
      <p className="help">A locked card stays until you take it. A banished one is gone for this run. Every raised flag adds a reroll.</p>
    </div>
  );
}
