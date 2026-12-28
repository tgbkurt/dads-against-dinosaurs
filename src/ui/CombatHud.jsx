// Fight HUD: the dad, extra weapons, flags, boss, announcements, radio, minimap and the end screens.
import { useEffect, useRef, useState } from 'react';
import { game } from '../game/state.js';
import { DAD_NAME } from '../config.js';
import { combat, contested, DINOS } from '../game/combat.js';
import { FLAG_SECONDS } from '../game/flags.js';
import { MAP } from '../level/maps/index.js';
import { changeDadLink } from './DadSelect.jsx';
import { progress, stats, UPGRADES, xpNeed } from '../game/progress.js';
import { EdgeArrows } from './hud/EdgeArrows.jsx';
import { Icon } from './hud/Icon.jsx';
import { MiniMap } from './hud/MiniMap.jsx';
import { createRadio } from './hud/radio.js';
import { face, JOB } from './hud/faces.js';

const percent = (value, max) => `${Math.max(0, Math.min(100, (value / max) * 100))}%`;
const FLAG = 'M4 2h3v26H4zM8 4c6-3 10 3 18 0v14c-8 3-12-3-18 0z';

/** The flag the player should care about: the one he stands in, otherwise the next one on the route. */
function currentZone() {
  const { x, z } = game.player.position;
  const open = MAP.zones.filter((q) => !game.flags[q.id].raised && !game.flags[q.id].locked);
  return open.find((q) => Math.hypot(x - q.x, z - q.z) < q.r) ?? open[0] ?? null;
}

function Goal({ zone, inside, stuck, boss }) {
  const next = MAP.zones.indexOf(zone);
  let task = 'Get to the flag';
  if (boss) task = `Beat ${DINOS[boss.type].boss} to raise the last flag`;
  else if (inside) task = stuck ? 'Clear the circle, the flag has stopped' : 'Stay in the circle';
  return (
    <div className="hud goal">
      <div className="flags" role="img" aria-label={`${MAP.zones.filter((z) => game.flags[z.id].raised).length} of ${MAP.zones.length} flags`}>
        {MAP.zones.map((z, i) => <svg key={z.id} viewBox="0 0 28 30" className={game.flags[z.id].raised ? 'up' : i === next ? 'now' : ''}><path d={FLAG} /></svg>)}
      </div>
      <b>{zone?.name ?? MAP.name}</b>
      {zone && task}
    </div>
  );
}

// A weapon's reload is read from the moment its next use is set, so the numbers stay in combat.js.
function useReload(next) {
  const last = useRef({ next: 0, total: 1 });
  if (last.current.next !== next) last.current = { next, total: Math.max(0.1, next - game.time) };
  return Math.max(0, Math.min(1, 1 - (next - game.time) / last.current.total));
}

function Weapons() {
  const ready = { sandals: 1, grill: useReload(combat.nextGrill), joke: useReload(combat.nextJoke) };
  const owned = Object.keys(UPGRADES).filter((id) => UPGRADES[id].gear && progress.owned[id]);
  return (
    <div className="hud gears">
      {owned.map((id) => (
        <div key={id} role="img" aria-label={`${UPGRADES[id].name}, level ${progress.owned[id]}`}>
          <span style={{ '--ready': `${(ready[id] ?? 1) * 100}%` }}><Icon name={id} /></span>
          <p className="pips">{Array.from({ length: UPGRADES[id].max }, (_, i) => <i key={i} className={i < progress.owned[id] ? 'on' : ''} />)}</p>
        </div>
      ))}
    </div>
  );
}

function Banner() {
  if (game.time >= combat.messageUntil || !combat.message) return null;
  const [main, detail] = combat.message.split(/: |! (?=\S)/); // "Wave incoming: Market", "Safe zone! Rest here to heal."
  const good = /safe/i.test(main);
  return <div key={combat.message} className={`banner${good ? ' good' : ''}`}>{good ? 'Street asleep' : main}{detail && <small>{detail}</small>}</div>;
}

const clock = () => `${Math.floor(game.time / 60)}:${String(Math.floor(game.time % 60)).padStart(2, '0')}`;

function End() {
  const { won } = combat;
  const [time] = useState(clock); // the game's clock keeps running behind this screen
  return (
    <div className="end">
      <img src={face(DAD_NAME)} alt="" />
      <h2 className="gold-text">{won ? 'Milk acquired' : 'Five more minutes'}</h2>
      <p>{won ? `${MAP.name} is asleep. Nobody will ever know.` : '“Dad. Get up.”'}</p>
      <div className="score">
        <span><b>{combat.kills}</b>dinos</span>
        <span><b>{progress.level}</b>level</span>
        <span><b>{time}</b>minutes</span>
        <span><b>{MAP.zones.filter((z) => game.flags[z.id].raised).length}/{MAP.zones.length}</b>flags</span>
      </div>
      <button type="button" className="ribbon" autoFocus onClick={() => window.location.reload()}>{won ? 'Play again' : 'Try again'}</button>
      <a href={changeDadLink()}>Change dad</a>
    </div>
  );
}

export function CombatHud() {
  const [, tick] = useState(0);
  const radio = useRef(null);
  const line = useRef(null);
  radio.current ??= createRadio();
  useEffect(() => {
    const timer = setInterval(() => { line.current = radio.current(); tick((n) => n + 1); }, 100);
    return () => clearInterval(timer);
  }, []);

  if (combat.dead || combat.won) return <End />;

  const boss = combat.boss?.active && combat.boss.state !== 'die' ? combat.boss : null;
  const zone = currentZone();
  const flag = zone && game.flags[zone.id];
  const inside = zone && Math.hypot(game.player.position.x - zone.x, game.player.position.z - zone.z) < zone.r;
  const stuck = inside && contested(zone);
  const hp = percent(combat.hp, stats.maxHp), xp = percent(progress.xp, xpNeed(progress.level));
  const talk = line.current;
  return (
    <>
      {game.time - combat.hurtAt < 0.25 && <div className="hurt" />}
      <EdgeArrows target={zone} />
      <Goal zone={zone} inside={inside} stuck={stuck} boss={boss} />
      <MiniMap raised={MAP.zones.filter((z) => game.flags[z.id].raised).map((z) => z.id).join(' ')} onOpen={() => window.dispatchEvent(new Event('dad:map'))} />

      <div className="hud top">
        {boss ? (
          <div className="boss">
            <img src={face(DINOS[boss.type].boss)} alt="" />
            <div className="name"><b className="gold-text">{DINOS[boss.type].boss}</b><span>{JOB[boss.type]}</span></div>
            <div className="bar" role="img" aria-label="Boss health"><u style={{ width: percent(boss.hp, DINOS[boss.type].hp) }} /><i style={{ width: percent(boss.hp, DINOS[boss.type].hp) }} /></div>
          </div>
        ) : (
          <>
            <Banner />
            {flag?.progress > 0 && (
              <div className={`raise${stuck ? ' stuck' : ''}`}>
                <div className="bar" role="img" aria-label="Flag progress"><i style={{ width: percent(flag.progress, FLAG_SECONDS) }} /></div>
              </div>
            )}
          </>
        )}
      </div>

      <div className={`hud health${combat.hp < stats.maxHp * 0.3 ? ' low' : ''}`}>
        <img className="face" src={face(DAD_NAME)} alt="" />
        <div className="name"><b className="gold-text">{DAD_NAME}</b><span>LEVEL {progress.level}</span></div>
        <div className="bar hp"><u style={{ width: hp }} /><i style={{ width: hp }} /></div>
        <div className="value">{Math.ceil(combat.hp)} HP</div>
        <div className="caps">
          <svg className="cap" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="#ffc53d" strokeWidth="3" strokeDasharray="2.2 1.4" /><circle cx="10" cy="10" r="7.4" fill="#ffc53d" /><circle cx="10" cy="10" r="4.4" fill="none" stroke="#2a0d05" strokeWidth="1.2" /></svg>
          <div className="bar"><i style={{ width: xp }} /></div>
          {progress.xp} / {xpNeed(progress.level)}
        </div>
      </div>
      <Weapons />

      {combat.joke && game.time - combat.jokeAt < 2.8 && <div className="hud joke"><span>“{combat.joke}”</span></div>}
      {talk && (
        <div className="hud radio" key={talk.text}>
          {face(talk.who) ? <img src={face(talk.who)} alt="" /> : <Icon name="radio" />}
          <p><small>{['Alex', 'Murat', 'Pops'].includes(talk.who) ? `${talk.who} on the radio` : talk.who}</small>{talk.text}</p>
        </div>
      )}
    </>
  );
}
