// Fight HUD: the dad, extra weapons, flags, boss, announcements, radio, minimap and the end screens.
import { useEffect, useRef, useState } from 'react';
import { game } from '../game/state.js';
import { DAD_NAME } from '../config.js';
import { combat, contested, DINOS, VOTE, ZAPPER, OVERTIME } from '../game/combat.js';
import { coop, dads, distanceTo, players } from '../game/dads.js';
import { padStatus } from '../game/pad.js';
import { rewards } from '../game/gates.js';
import { flagSeconds } from '../game/flags.js';
import { MAP } from '../level/maps/index.js';
import { Earned, MetaButtons } from './Meta.jsx';
import { EndNotes, HowClose } from './EndNotes.jsx';
import { OvertimeClock } from './hud/Overtime.jsx';
import { RepairNote, WaveGoal } from './hud/Waves.jsx';
import { WAVES, waves } from '../game/waves.js';
import { mainMenuLink } from './menu.js';
import { progress, stats, UPGRADES, xpNeed } from '../game/progress.js';
import { BOSSES } from '../game/bosses.js';
import { controls, press } from '../game/input.js';
import { ability, DASH, skills } from '../game/skills.js';
import { current } from '../game/dialogue/say.js';
import { settings } from '../game/settings.js';
import { world } from '../game/world.js';
import { Bubble, coversMark, newestJoke } from './hud/Bubble.jsx';
import { EdgeArrows } from './hud/EdgeArrows.jsx';
import { Icon } from './hud/Icon.jsx';
import { MarkHint } from './hud/MarkHint.jsx';
import { DownCall, Partner } from './hud/Partner.jsx';
import { MiniMap } from './hud/MiniMap.jsx';
import { createRadio } from './hud/radio.js';
import { face, JOB } from './hud/faces.js';

const percent = (value, max) => `${Math.max(0, Math.min(100, (value / max) * 100))}%`;
const FLAG = 'M4 2h3v26H4zM8 4c6-3 10 3 18 0v14c-8 3-12-3-18 0z';

/** The flag the player should care about: the one he stands in, otherwise the next one on the route. */
// Is one of the dads a person plays (both in co-op) standing within `r` of the spot?
const playerAt = ({ x, z, r }, by = r) => players().some((d) => !d.self.down && distanceTo(d, x, z) < by);

function currentZone() {
  const open = MAP.zones.filter((q) => !game.flags[q.id].raised && !game.flags[q.id].locked);
  return open.find((q) => playerAt(q)) ?? open[0] ?? null;
}

function Goal({ zone, van, job, inside, stuck, slowed, boss, over }) {
  const next = MAP.zones.indexOf(zone);
  let task = 'Get to the flag';
  if (over) task = inside ? 'Overtime: stay in the circle' : 'Overtime: get back to the circle';
  else if (boss) task = `Beat ${DINOS[boss.type].boss} to raise the last flag`;
  else if (van) task = inside ? 'Stay by the door' : 'Run for it! Everyone is awake';
  else if (inside) task = stuck ? 'Clear the circle, the flag has stopped' : slowed ? 'Slowed: a dino or two in the circle' : 'Stay in the circle';
  return (
    <div className="hud goal">
      <div className="flags" role="img" aria-label={`${MAP.zones.filter((z) => game.flags[z.id].raised).length} of ${MAP.zones.length} flags`}>
        {MAP.zones.map((z, i) => <svg key={z.id} viewBox="0 0 28 30" className={game.flags[z.id].raised ? 'up' : i === next ? 'now' : ''}><path d={FLAG} /></svg>)}
      </div>
      <b>{(zone ?? van)?.name ?? MAP.name}</b>
      {(zone || van) && task}
      {job && <div className="job"><small>Side job{job.elite ? '' : ` · ${Math.max(0, Math.ceil(job.until - game.time))} s`}</small>{job.task}</div>}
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

const touch = window.matchMedia('(pointer: coarse)').matches;

// Dash and the dad's ability: shows the key and the reload; a tap or click works too.
function Skill({ action, icon, name, tag, next, wait }) {
  const left = next - game.time;
  return (
    <button type="button" tabIndex={-1} className={left <= 0 ? 'ready' : ''} aria-label={name} title={name} style={{ '--ready': `${Math.max(0, Math.min(1, 1 - left / wait)) * 100}%` }}
      onPointerDown={(e) => { e.stopPropagation(); press(action); }} onMouseDown={(e) => e.preventDefault() /* keeps the focus, and so the keys, in the game */}>
      <span><Icon name={icon} /></span>
      <kbd>{tag}</kbd>
    </button>
  );
}

function Skills() {
  const pad = controls.device === 'pad';
  return (
    <div className={`hud skills${touch ? ' touch' : ''}`}>
      <Skill action="dash" icon="dash" name="Dash" tag={pad ? 'A' : touch ? 'Dash' : 'Space'} next={skills.nextDash} wait={DASH.cooldown * stats.dash} />
      <Skill action="ability" icon={ability.id} name={`${ability.name}: ${ability.text}`} tag={pad ? 'X' : touch ? ability.name.split(' ').pop() : 'E'} next={skills.nextAbility} wait={ability.cooldown * stats.haste} />
    </div>
  );
}

const CUT = /call cut off/i;
// what is said while a boss is up; other news waits, the boss bar has the room then
const WITH_BOSS = /call cut off|getting angry|is furious|spread out|stand together|barricade on|is here/i;
// a boss's two orders for the dads, to be acted on at once (game/bosses.js)
const ORDERS = { 'Spread out!': ['apart', 'Your circle only hurts the other dad'], 'Stand together!': ['together', 'Both get in one circle and share the hit'] };

function Banner() {
  if (game.time >= combat.messageUntil || !combat.message || /is down!|are down!/.test(combat.message) && !/barricade/i.test(combat.message)) return null; // DownCall says that
  const order = ORDERS[combat.message];
  if (order) return <div key={combat.message} role="alert" className={`banner order ${order[0]}`}>{combat.message}<small>{order[1]}</small></div>;
  if (/^Overtime/.test(combat.message)) return <Overtime />;
  // a street's name makes this one too long for one line
  const down = /^A barricade on (.+) is down!$/.exec(combat.message);
  const [main, detail] = down ? ['Barricade down!', down[1]] : combat.message.split(/: |! (?=\S)/); // "Wave incoming: Market", "Safe zone! Rest here to heal."
  const safe = /safe/i.test(main), win = CUT.test(main), good = safe || win || /done|found/i.test(main);
  return <div key={combat.message} className={`banner${win ? ' good win' : good ? ' good' : /^(Surge|Wave|Barricade down)/.test(main) ? ' surge' : ''}`}>{safe ? 'Street asleep' : main}{win ? <small>No help for them</small> : detail && <small>{detail}</small>}</div>;
}

// Overtime's start, win and loss, with what each means.
function Overtime() {
  const result = combat.overtimeResult;
  const [main, more] = combat.message.split(/! |\. /);
  const detail = !result ? `Hold the ring ${OVERTIME.seconds} s to pick two rewards` : result.won ? more : `${result.why === 'down' ? 'A dad went down' : 'You left the ring'}. No reward, the flag stays up`;
  return <div key={combat.message} role="alert" className={`banner overtime-news${result?.won ? ' good win' : result ? ' lost' : ' surge'}`}>{main}<small>{detail}</small></div>;
}

// How long the Porch Bug Zapper still runs.
function Zapper() {
  const left = combat.zapUntil - game.time;
  if (left <= 0) return null;
  return (
    <div className="zap" role="timer" aria-label="Porch Bug Zapper">
      <Icon name="zapper" />
      <div className="bar"><i style={{ width: percent(left, ZAPPER.seconds) }} /></div>
      <b>{Math.ceil(left)} s</b>
    </div>
  );
}

// The boss's name, his job and his health. While he takes more damage the job makes way for a call to shoot, and
// during Kevin's vote a line on the bar shows how far he has to be shot down to lose it.
function Boss({ boss }) {
  const { boss: name, hp: most } = DINOS[boss.type], voting = boss.state === 'vote', dazed = boss.stun > 0;
  const roar = boss.state === 'roar', opened = boss.mark === 'open'; // between two phases; after a big move
  const phases = BOSSES[boss.type]?.phases ?? [];
  const hp = percent(boss.hp, most);
  return (
    <div className={`boss${roar ? ' roar' : voting || dazed || opened ? ' open' : ''}`}>
      <img src={face(name)} alt="" />
      <div className="name"><b className="gold-text">{name}</b><span>{roar ? 'No damage now' : voting ? 'Vote him down!' : opened ? 'Open! Double damage' : dazed ? 'Dazed! Shoot!' : JOB[boss.type]}</span></div>
      <div className="bar" role="img" aria-label="Boss health"><u style={{ width: hp }} /><i style={{ width: hp }} />{phases.map((share) => <s key={share} className={boss.hp <= most * share + 0.5 ? 'passed' : ''} style={{ left: percent(share, 1) }} />)}{voting && <em style={{ left: percent(boss.voteHp - most * VOTE.deny, most) }} />}</div>
    </div>
  );
}

// Says it when the aim changes, because T is easily pressed by accident.
function AimNote() {
  const last = useRef({ manual: settings.manualAim, until: 0 });
  if (last.current.manual !== settings.manualAim) last.current = { manual: settings.manualAim, until: game.time + 2.5 };
  if (game.time >= last.current.until) return null;
  return <div className="hud aim">{settings.manualAim ? `You aim with the ${controls.device === 'pad' ? 'right stick' : 'mouse'}` : 'Your dad aims by himself'}{controls.device !== 'pad' && <kbd>T</kbd>}</div>;
}

// "Two players" was chosen on the start screen (?players=2): player two is asked for until someone joins.
const WANTS_TWO = new URLSearchParams(window.location.search).get('players') === '2';

// With a second gamepad at hand: how player 2 gets in (and, while Y is held, how far it has got).
function Join() {
  const { count, one, joining } = padStatus;
  if (!dads[1]) return null;
  const onlyOnesOwn = count === 1 && one !== null && controls.device === 'pad'; // player one's pad cannot join
  if (WANTS_TWO && !coop.on) { // shown even before the browser has noticed a pad
    return (
      <div className="hud join wanted" role="status">
        <b>Player 2</b>
        <span>Hold <kbd>Y</kbd> on {onlyOnesOwn ? 'a second' : 'your'} controller to join</span>
        {joining > 0 && <div className="bar"><i style={{ width: percent(joining, 1) }} /></div>}
      </div>
    );
  }
  if (!count) return null;
  if (coop.on ? !joining : onlyOnesOwn) return null;
  return (
    <div className="hud join" role="status">
      <span>{coop.on ? 'Player 2: keep holding Y to leave' : <>Player 2: hold <kbd>Y</kbd> to join</>}</span>
      {joining > 0 && <div className="bar"><i style={{ width: percent(joining, 1) }} /></div>}
    </div>
  );
}

const clock = () => {
  const at = combat.endedAt ?? game.time;
  return `${Math.floor(at / 60)}:${String(Math.floor(at % 60)).padStart(2, '0')}`;
};

const AGAIN_WAIT = 800; // ms

/** The wave map has no map list behind its end screen, so the way back is here. */
function flagMapsLink() {
  const p = new URLSearchParams(window.location.search);
  p.set('map', 'trout-lake');
  p.delete('at');
  return `?${p}`;
}

function End() {
  const { won } = combat;
  const [open, setOpen] = useState(null); // The Garage or the goals, on top of this screen
  const time = clock();
  // Space is also the dash, and it is being hammered at the moment of death: "Try again" takes the focus and keys
  // only after a moment, so that this screen is not skipped unseen.
  const again = useRef(null), opened = useRef(performance.now());
  useEffect(() => {
    const timer = setTimeout(() => again.current?.focus(), AGAIN_WAIT);
    return () => clearTimeout(timer);
  }, []);
  const reload = (e) => { if (e.detail || performance.now() - opened.current > AGAIN_WAIT) window.location.reload(); }; // detail 0: not a mouse click
  return (
    <div className="end">
      <img src={face(DAD_NAME)} alt="" />
      <h2 className="gold-text">{won ? (WAVES ? 'Gallery held' : 'Milk acquired') : 'Five more minutes'}</h2>
      <p>{won ? (WAVES ? 'Ten waves, and not one scratch on the art. Nobody will ever know.' : 'In the minivan, milk and all. Nobody will ever know.') : '“Dad. Get up.”'}</p>
      <HowClose />
      <div className="score">
        <span><b>{combat.kills}</b>dinos</span>
        <span><b>{progress.level}</b>level</span>
        <span><b>{time}</b>minutes</span>
        {WAVES
          ? <span><b>{won ? waves.of : waves.state === 'fight' ? waves.n - 1 : waves.n}/{waves.of}</b>waves</span>
          : <span><b>{MAP.zones.filter((z) => game.flags[z.id].raised).length}/{MAP.zones.length}</b>flags</span>}
      </div>
      <EndNotes record={combat.record} />
      <Earned />
      <button type="button" className="ribbon" ref={again} onClick={reload} onKeyDown={(e) => { if (e.repeat) e.preventDefault(); }}>{won ? 'Play again' : 'Try again'}</button>
      <MetaButtons open={open} setOpen={setOpen} />
      <a href={mainMenuLink()}>Main menu</a>
      {WAVES && <a href={flagMapsLink()}>Back to the flag maps</a>}
    </div>
  );
}

export function CombatHud() {
  const [, tick] = useState(0);
  const radio = useRef(null);
  const line = useRef(null);
  const lost = useRef(null); // the text of a bubble that has no place on the screen
  radio.current ??= createRadio();
  useEffect(() => {
    const timer = setInterval(() => { line.current = radio.current(); tick((n) => n + 1); }, 100);
    return () => clearInterval(timer);
  }, []);

  if (combat.dead || combat.won) return <End />;

  const boss = combat.boss?.active && combat.boss.state !== 'die' ? combat.boss : null;
  const over = combat.overtime; // a raised flag being fought for once more
  const zone = over ? MAP.zones.find((q) => q.id === over.zone) : currentZone();
  const flag = zone && game.flags[zone.id];
  const { job } = world; // optional, away from the route
  const van = zone ? null : combat.escape; // all flags are up: back to the minivan
  const target = zone ?? van;
  const inside = target && playerAt(target);
  const stuck = zone && inside && (over ? over.share === 0 : contested(zone));
  const slowed = zone && inside && !stuck && (over ? over.share < 1 : combat.slowed === zone.id); // one or two small ones in the circle
  const stash = rewards.find((r) => !r.taken && playerAt(r, 3));
  const filled = over ? 0 : van ? van.progress : (flag ? flag.progress / flagSeconds(zone) : 0);
  const hp = percent(combat.hp, stats.maxHp), xp = percent(progress.xp, xpNeed(progress.level));
  const spoken = current() ?? newestJoke();
  const talk = current('radio') ?? (spoken && lost.current === spoken.text && !spoken.joke ? { who: spoken.speaker, text: spoken.text } : line.current);
  return (
    <>
      {game.time - combat.hurtAt < 0.25 && <div className="hurt" />}
      <EdgeArrows target={target} job={job} partner={dads[1]} />
      {WAVES ? <WaveGoal /> : <Goal zone={zone} van={van} job={job} inside={inside} stuck={stuck} slowed={slowed} boss={boss} over={over} />}
      <MiniMap raised={MAP.zones.filter((z) => game.flags[z.id].raised).map((z) => z.id).join(' ')} van={van} job={job} partner={dads[1]} onOpen={() => window.dispatchEvent(new Event('dad:map'))} tag={controls.device === 'pad' ? 'View' : 'M'} />

      <button type="button" className="hud cog" aria-label="Settings" title="Settings (Esc)" onClick={(e) => { e.currentTarget.blur(); window.dispatchEvent(new Event('dad:settings')); }}><Icon name="cog" /></button>
      <AimNote />
      <Join />

      <div className="hud top">
        {boss ? (
          <>
            <Boss boss={boss} />
            {WITH_BOSS.test(combat.message) && <Banner />}
          </>
        ) : (
          <>
            <Banner />
            {over && <OvertimeClock run={over} inside={inside} />}
            {job?.progress > 0 && (
              <div className="raise job"><div className="bar" role="img" aria-label="Side job progress"><i style={{ width: percent(job.progress, 1) }} /></div>{job.name}</div>
            )}
            {stash?.guarded && <div className="raise">Beat the guards to open the stash</div>}
            {stash?.progress > 0 && (
              <div className="raise"><div className="bar" role="img" aria-label="Opening the stash"><i style={{ width: percent(stash.progress, 1) }} /></div>Opening the stash</div>
            )}
            {filled > 0 && (
              <div className={`raise${stuck ? ' stuck' : slowed ? ' slowed' : ''}`}>
                <div className="bar" role="img" aria-label={van ? 'Getting in' : 'Flag progress'}>
                  <i style={{ width: percent(filled, 1) }} />
                  {!van && [1, 2].map((n) => <em key={n} className={filled >= n / 3 ? 'held' : ''} style={{ left: percent(n, 3) }} />) /* it never drains below a third it has reached */}
                </div>
                {van ? 'Getting in' : stuck ? <b>Blocked</b> : slowed && <b>Slowed</b>}
              </div>
            )}
          </>
        )}
        {WAVES && <RepairNote />}
        <Zapper />
        <MarkHint />
        <DownCall />
      </div>

      <Partner />
      <div className={`hud health${combat.hp < stats.maxHp * 0.3 ? ' low' : ''}${dads[0].self.down ? ' down' : ''}`}>
        <img className="face" src={face(DAD_NAME)} alt="" />
        <div className="name"><b className="gold-text">{DAD_NAME}</b><span>{UPGRADES[progress.subclass] && <i>{UPGRADES[progress.subclass].name}</i>}LEVEL {progress.level}</span></div>
        <div className="bar hp"><u style={{ width: hp }} /><i style={{ width: hp }} /></div>
        <div className="value">{Math.ceil(combat.hp)} HP</div>
        <div className={`caps${progress.banked > 0 ? ' saved' : ''}`}>
          <svg className="cap" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="#ffc53d" strokeWidth="3" strokeDasharray="2.2 1.4" /><circle cx="10" cy="10" r="7.4" fill="#ffc53d" /><circle cx="10" cy="10" r="4.4" fill="none" stroke="#2a0d05" strokeWidth="1.2" /></svg>
          <div className="bar"><i style={{ width: xp }} /></div>
          {progress.xp} / {xpNeed(progress.level)}
          {progress.banked > 0 && <em className="banked" title="Upgrades saved for the next calm moment">+{progress.banked} saved</em>}
        </div>
      </div>
      <Weapons />
      <Skills />

      {spoken && <Bubble key={`bubble ${spoken.text}`} line={spoken} onLost={(yes) => { lost.current = yes ? spoken.text : null; }} />}
      {talk && (
        <div className="hud radio" key={`radio ${talk.text}`} ref={(el) => el?.classList.toggle('clear', coversMark(el))}>
          {face(talk.who) ? <img src={face(talk.who)} alt="" /> : <Icon name="radio" />}
          <p><small>{(dads[1] ? ['Pops'] : ['Alex', 'Murat', 'Pops']).includes(talk.who) ? `${talk.who} on the radio` : talk.who}</small>{talk.text}</p>
        </div>
      )}
    </>
  );
}
