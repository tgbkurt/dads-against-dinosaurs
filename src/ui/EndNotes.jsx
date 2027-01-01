// What the end screen says about the run: how close it was, what hurt most, the time against the best one,
// and the next thing to get in The Garage. It only reads the game's state.
import { combat, DINOS, enemies } from '../game/combat.js';
import { coop, lead, players } from '../game/dads.js';
import { flagSeconds } from '../game/flags.js';
import { nextUpgrade } from '../game/meta.js';
import { game } from '../game/state.js';
import { hazard } from '../game/world.js';
import { MAP } from '../level/maps/index.js';
import { WAVES, waves } from '../game/waves.js';

const clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** After a loss: one line, the first that fits. */
function close() {
  const { boss } = combat;
  if (boss?.active && boss.hp > 0 && boss.state !== 'die') {
    const { boss: name, hp: most } = DINOS[boss.type];
    return `${name} had ${Math.max(1, Math.ceil((100 * boss.hp) / most))}% health left`;
  }
  if (WAVES) {
    const n = enemies.filter((e) => e.active && e.state !== 'die').length + waves.queue.length;
    return waves.state === 'fight' && n ? `Wave ${waves.n} had ${n} ${n === 1 ? 'dino' : 'dinos'} still to go` : `You reached wave ${Math.max(1, waves.n)} of ${waves.of}`;
  }
  const left = MAP.zones.filter((z) => !game.flags[z.id].raised);
  if (!left.length) return 'The minivan was waiting';
  const most = (z) => game.flags[z.id].best ?? game.flags[z.id].progress; // the furthest the flag got
  const [zone] = left.filter((z) => most(z) > 0).sort((a, b) => most(b) - most(a));
  if (!zone) return left.length === 1 ? 'One flag was still to go' : `${left.length} flags were still to go`;
  const seconds = Math.max(1, Math.ceil(flagSeconds(zone) - most(zone)));
  return `${zone.name} needed ${seconds} more ${seconds === 1 ? 'second' : 'seconds'}`;
}

const HURTERS = { compy: 'Compys', raptor: 'Raptors', pachy: 'The salesman', dilo: 'Spitters', bomber: 'Coffee bombers', caller: 'Callers' };
const nameOf = (type) => (type === 'hazard' ? hazard?.name : HURTERS[type] ?? DINOS[type]?.boss);
/** The one or two things that took most of this dad's health. */
const hurtMost = (d) => Object.entries(d.self.hurtBy).sort((a, b) => b[1] - a[1]).map(([type]) => nameOf(type)).filter(Boolean).slice(0, 2).join(' and ');

/** The next thing to get in The Garage. */
function garage() {
  const next = nextUpgrade();
  if (!next) return null;
  return next.missing ? <><b>{next.missing}</b> more Dad Points for <b>{next.name}</b></> : <>You can afford <b>{next.name}</b></>;
}

/** `record` (wins only): this run's time and the best before it (null for the first), in seconds. */
function against({ time, best, behind, isNew }) {
  if (isNew) return <>New best: <b>{clockOf(time)}</b></>;
  return behind < 1 ? <>You matched your best, <b>{clockOf(best)}</b></> : <><b>{behind} s</b> behind your best, {clockOf(best)}</>;
}

export function HowClose() {
  return combat.won ? null : <p className="close">{close()}</p>;
}

export function EndNotes({ record }) {
  const who = (coop.on ? players() : [lead]).map((d) => [d, hurtMost(d)]).filter(([, what]) => what);
  const next = garage();
  return (
    <div className="notes">
      {combat.won && record && <p className="record">{against(record)}</p>}
      {who.map(([d, what]) => <p key={d.name}>{coop.on ? `${d.name} was hurt most by` : 'Hurt you most:'} <b>{what}</b></p>)}
      {next && <p>{next}</p>}
    </div>
  );
}
