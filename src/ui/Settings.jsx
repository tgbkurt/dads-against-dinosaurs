// Settings screen: volumes, effect opacity, graphics, aim, the controls. The game waits while it is open (see MapHud.jsx).
import { useState } from 'react';
import { setSetting, settings } from '../game/settings.js';
import { controls } from '../game/input.js';
import { coop } from '../game/dads.js';
import { play } from '../audio/engine.js';
import { levelName, LEVELS } from '../gfx/quality.js';
import { mainMenuLink } from './menu.js';

const PAD = [['Left stick', 'Move'], ['Right stick', 'Aim'], ['A / LB', 'Dash'], ['X / RB', 'Special'], ['Start', 'Settings'], ['View', 'Map']];
const query = new URLSearchParams(window.location.search);
const pinned = LEVELS.includes(query.get('level') ?? query.get('fx')); // the address decides for this visit (quality.js)
const GRAPHICS = [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];
const label = (value) => GRAPHICS.find(([v]) => v === value)[1];
const mouse = window.matchMedia('(any-pointer: fine)').matches; // aiming by hand needs one
const KEYS = [['WASD / arrows', 'Move'], ['Space / Shift', 'Dash'], ['E / Q', 'Special'], ['T', 'Switch aim'], ['M', 'Map'], ['Esc', 'Settings']];

function Slider({ name, label, min = 0, onSet, onDone }) {
  const percent = Math.round(settings[name] * 100);
  return (
    <>
      <label htmlFor={`set-${name}`}>{label} <b>{percent ? `${percent}%` : 'Off'}</b></label>
      <input id={`set-${name}`} type="range" min={min} max="100" step="10" value={percent} style={{ '--fill': `${((percent - min) / (100 - min)) * 100}%` }}
        aria-valuetext={percent ? `${percent}%` : 'Off'} onChange={(e) => onSet(name, e.target.value / 100)} onPointerUp={onDone} onKeyUp={onDone}
        onKeyDown={(e) => { if (e.key.startsWith('Arrow')) e.stopPropagation(); } /* the game would take the arrow keys */} />
    </>
  );
}

// `home`: opened over the home page, where there is no game to go back to and no map.
export function Settings({ onClose, onMap, home }) {
  const [, redraw] = useState(0); // also redrawn ten times a second by MapHud, so the T key shows here at once
  const set = (name, value) => { setSetting(name, value); redraw((n) => n + 1); };
  const pad = controls.device === 'pad';
  return (
    <div className="settings" role="dialog" aria-label="Settings">
      <h2 className="gold-text">Settings</h2>
      <div className="rows">
        <Slider name="music" label="Music" onSet={set} />
        <Slider name="sounds" label="Sounds" onSet={set} onDone={() => play('ui_select')} /* the game is silent here, so let them hear it */ />
        <Slider name="effects" label="Effect opacity" min={20} onSet={set} />
        <p>Fades your own shots, fire and blasts. Dinosaur warnings always stay fully visible.</p>
        <span>Graphics</span>
        <div className="tools" role="group" aria-label="Graphics">
          {GRAPHICS.map(([value, name]) => (
            <button type="button" key={value} className={settings.graphics === value ? 'on' : ''} aria-pressed={settings.graphics === value} onClick={() => set('graphics', value)}>{name}</button>
          ))}
        </div>
        <p>
          {pinned ? `The address fixes this visit at ${label(levelName())}.` : settings.graphics === 'auto' ? `Auto is using ${label(levelName())} now.` : ''}
          {' '}Lamp lights and some shadows change after a reload.
        </p>
        {(mouse || pad) && (
          <>
            <span>Aim</span>
            <div className="tools" role="group" aria-label="Aim">
              {[[true, pad ? 'By hand' : 'Mouse'], [false, 'Automatic']].map(([value, name]) => (
                <button type="button" key={name} className={settings.manualAim === value ? 'on' : ''} aria-pressed={settings.manualAim === value} onClick={() => set('manualAim', value)}>{name}</button>
              ))}
            </div>
            <p>{settings.manualAim ? 'You point the gun.' : 'Your dad points the gun himself.'} He fires by himself at dinosaurs inside his range and cone, the light patch on the ground.</p>
          </>
        )}
        {(mouse || pad) && <dl>{(pad ? PAD : KEYS).map(([key, name]) => <div key={key}><dt>{key}</dt><dd>{name}</dd></div>)}</dl>}
        {coop.on && <p className="two">Two players: player 2 can hold Y to leave.</p>}
      </div>
      <button type="button" className="ribbon" onClick={onClose}>{home ? 'Back' : 'Back to the game'}</button>
      {!home && <div className="links">{onMap && <button type="button" onClick={onMap}>Map</button>}<a href={mainMenuLink()}>Main menu</a></div>}
    </div>
  );
}
