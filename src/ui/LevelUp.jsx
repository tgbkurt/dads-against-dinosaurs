// On a new level the game pauses and one of three little film posters is picked (click or 1-2-3).
import { useEffect, useState } from 'react';
import { choose, progress, UPGRADES } from '../game/progress.js';
import { Icon } from './hud/Icon.jsx';

export function LevelUp() {
  const [choices, setChoices] = useState(null);
  useEffect(() => {
    const timer = setInterval(() => setChoices(progress.choices), 50);
    const key = (e) => {
      const n = /^(?:Digit|Numpad)([123])$/.exec(e.code)?.[1];
      const id = n && progress.choices?.[n - 1];
      if (id && choose(id)) setChoices(null);
    };
    window.addEventListener('keydown', key);
    return () => { clearInterval(timer); window.removeEventListener('keydown', key); };
  }, []);
  if (!choices) return null;
  return (
    <div className="levelup">
      <h2 className="gold-text">Level {progress.level}</h2>
      <div>Now showing: pick one</div>
      <div className="cards">
        {choices.map((id, i) => {
          const u = UPGRADES[id], n = progress.owned[id] ?? 0;
          return (
            <button type="button" key={id} className={`poster${u.gear ? ' gear' : ''}`} onClick={() => { if (choose(id)) setChoices(null); }}>
              <small>{n > 0 ? `Level ${n} to ${n + 1}` : u.gear ? 'New weapon' : 'Upgrade'}</small>
              <span className="art"><Icon name={id} /></span>
              <b>{u.name}</b>
              {n > 0 && u.more ? u.more : u.text}
              <kbd>{i + 1}</kbd>
            </button>
          );
        })}
      </div>
    </div>
  );
}
