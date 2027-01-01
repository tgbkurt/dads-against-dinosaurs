// On a new level the game pauses and one of up to three little film posters is picked (click or 1-2-3).
// At some levels the cards are roles, which cannot be steered. The others can: reroll (R), lock one for later, banish one for the whole run.
import { useEffect, useState } from 'react';
import { banish, cardText, choose, chooser, lock, progress, reroll, TIERS, tierOf, UPGRADES } from '../game/progress.js';
import { OVERTIME, overtimeOffered, startOvertime } from '../game/combat.js';
import { coop, lead } from '../game/dads.js';
import { game } from '../game/state.js';
import { WAVES } from '../game/waves.js';
import { Icon } from './hud/Icon.jsx';

/** The evolution this card brings closer, the one with the fewest levels still missing; `ready`: this card completes it. */
function leadsTo(id, { kind, build }) {
  const missing = (evo) => Object.entries(evo.needs).reduce((sum, [q, level]) => sum + Math.max(0, level - (build.owned[q] ?? 0)), 0);
  const evo = Object.entries(UPGRADES)
    .filter(([key, u]) => u.evolution && u.needs?.[id] > (build.owned[id] ?? 0) && (!u.dad || u.dad === kind) && !build.banished.includes(key))
    .map(([, u]) => u).sort((a, b) => missing(a) - missing(b))[0];
  return evo && { name: evo.name, ready: missing(evo) === 1 };
}

// What a card does to the dad's numbers, as they are now and as they would be: [value in stats, words, how it reads].
const tidy = (n) => `${Math.round(n * 10) / 10}`;
const share = (n) => `${Math.round(n * 100)}%`;
const NUMBERS = [
  ['damage', 'Damage', (n) => `${Math.round(n)}`], ['interval', 'Shots a second', (n) => tidy(1 / n)], ['range', 'Range', (n) => `${tidy(n)} m`],
  ['angle', 'Cone', (n) => `${Math.round(n * 2)}°`], ['targets', 'Dinos a shot', tidy], ['speed', 'Run speed', share], ['maxHp', 'Max health', tidy],
  ['regen', 'Healing', (n) => `${tidy(n)}/s`], ['regenDelay', 'Delay', (n) => `${tidy(n)} s`], ['magnet', 'Cap reach', (n) => `${tidy(n)} m`],
  ['sandals', 'Tongs', tidy], ['armor', 'Damage taken', share], ['caps', 'Cap value', share], ['luck', 'Triple hits', share],
  ['burst', 'Burst damage', share], ['leech', 'Health per knockout', tidy],
];
function changes(u, stats, tier) {
  if (u.evolution || u.subclass) return [];
  const after = { ...stats };
  u.apply(after, { hp: 0, down: true }, TIERS[tier][u.gear ? 'gear' : 'k'], tier); // on copies: nothing happens to the dad
  return NUMBERS.filter(([key, , read]) => read(after[key]) !== read(stats[key])).map(([key, words, read]) => ({ words, from: read(stats[key]), to: read(after[key]) }));
}

export function LevelUp() {
  const [choices, setChoices] = useState(null);
  const [, redraw] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setChoices(progress.choices), 50);
    const key = (e) => {
      if (game.menu || e.repeat) return; // the settings or the map lie on top; a held key takes one card only
      const n = /^(?:Digit|Numpad)([123])$/.exec(e.code)?.[1];
      const id = n && progress.choices?.[n - 1];
      if (id && choose(id)) setChoices(null);
      if (e.code === 'KeyR' && reroll()) setChoices(progress.choices);
      if (/^(?:Digit|Numpad)4$/.test(e.code) && startOvertime()) setChoices(null);
    };
    window.addEventListener('keydown', key);
    return () => { clearInterval(timer); window.removeEventListener('keydown', key); };
  }, []);
  if (!choices) return null;
  const steer = (done) => { if (done) { setChoices(progress.choices); redraw((n) => n + 1); } };
  const roles = !!UPGRADES[choices[0]].subclass, flagUp = !!UPGRADES[choices[0]].reward, fixed = roles || flagUp;
  const d = chooser(), { build } = d; // in co-op the second player has his own turn, with his own numbers
  const extra = flagUp && overtimeOffered(); // one more surge instead, for two rewards
  const { pick, picks, golden } = progress;
  const turn = coop.on && !flagUp ? `Player ${d === lead ? 1 : 2} · ${d.name}` : null;
  return (
    <div className={`levelup${roles ? ' roles' : flagUp ? ' reward' : ''}${turn ? (d === lead ? ' one' : ' two') : ''}${extra ? ' offer' : ''}${flagUp && picks > 1 ? ' twice' : ''}`}>
      {flagUp && <svg className="won" viewBox="0 0 28 30" aria-hidden="true"><path d="M4 2h3v26H4zM8 4c6-3 10 3 18 0v14c-8 3-12-3-18 0z" /></svg>}
      <h2 className="gold-text">{turn ?? (roles ? 'Choose your role' : flagUp ? (picks > 1 ? 'Overtime won!' : 'Flag up!') : `Level ${progress.level}`)}</h2>
      <div className="sub">{roles ? `${turn ? 'Choose your role. ' : ''}Level ${progress.level}: your role stays for the whole run` : flagUp ? (picks > 1 ? `Pick ${pick} of ${picks}` : 'The kids are safe. Pick your reward') : turn ? `Level ${progress.level}: pick one` : 'Now showing: pick one'}</div>
      <div className="cards">
        {choices.map((id, i) => {
          const u = UPGRADES[id], gold = id === golden, prize = flagUp && !gold, n = build.owned[id] ?? 0, locked = build.locked === id, next = leadsTo(id, d), tier = tierOf(id), numbers = changes(u, d.stats, tier);
          return (
            <div className={`slot${locked ? ' locked' : ''}`} key={id}>
              <button type="button" className={`poster${roles ? ' role' : gold ? ' prize golden' : flagUp ? ' prize' : u.evolution ? ' evolution' : u.gear ? ' gear' : ''}${tier ? ` tier${tier}` : ''}`} onClick={() => { if (choose(id)) setChoices(null); }}>
                <small>{roles ? 'Role' : gold ? 'Golden evolution' : prize ? 'Reward' : n > 0 ? `Level ${n} to ${n + 1}` : u.evolution ? 'Evolution' : u.gear ? 'New weapon' : 'Upgrade'}{tier > 0 && <i className="tier"> · {TIERS[tier].name}</i>}</small>
                <span className="art"><Icon name={prize ? id : u.icon ?? id} /></span>
                {next && <em>{next.ready ? 'Unlocks' : 'Leads to'} {next.name}</em>}
                <b>{u.name}</b>
                {cardText(id, tier, n)}
                {numbers.length > 0 && <span className="change">{numbers.map((c) => <span key={c.words}>{c.words} {c.from} → <strong>{c.to}</strong></span>)}</span>}
                <kbd>{i + 1}</kbd>
              </button>
              {!fixed && <div className="tools">
                <button type="button" className={locked ? 'on' : ''} aria-pressed={locked} onClick={() => steer(lock(id))}><Icon name="lock" />{locked ? 'Locked' : 'Lock'}</button>
                <button type="button" disabled={build.banishes < 1 || choices.length < 2} onClick={() => steer(banish(id))}>Banish · {build.banishes}</button>
              </div>}
            </div>
          );
        })}
      </div>
      {extra && (
        <div className="extra">
          <button type="button" className="ribbon overtime" onClick={() => { if (startOvertime()) setChoices(null); }}>Overtime<kbd>4</kbd></button>
          <p><b>No card now: one more surge that hits twice as hard, then pick two.</b> Hold the ring for {OVERTIME.seconds} seconds. A dad down, or {OVERTIME.leave} seconds out of the ring, and you get nothing. The flag stays up.{coop.on && <i> Player 1 decides.</i>}</p>
        </div>
      )}
      {!fixed && <button type="button" className="ribbon reroll" disabled={build.rerolls < 1} onClick={() => steer(reroll())}>Reroll · {build.rerolls}<kbd>R</kbd></button>}
      {!fixed && <p className="help">A locked card stays until you take it. A banished one is gone for this run.{!WAVES && ' Every raised flag adds a reroll.'}</p>}
    </div>
  );
}
