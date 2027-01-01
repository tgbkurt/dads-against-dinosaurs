// The wave mode's screens: the wave counter and countdown, the barricades' health side by side, and the repair hint.
// Only reads game/waves.js.
import { players } from '../../game/dads.js';
import { game } from '../../game/state.js';
import { barricades, gapTo, SIEGE, waves } from '../../game/waves.js';
import { MAP } from '../../level/maps/index.js';

const streetOf = (side) => MAP.entrances[side].name;

/** Top left, where the flag goal is on the other maps. */
export function WaveGoal() {
  const resting = waves.state === 'rest';
  const n = Math.min(waves.of, resting ? waves.n + 1 : waves.n);
  const left = Math.max(0, Math.ceil(waves.at - game.time));
  return (
    <div className="hud goal wavegoal">
      <div className="pipsrow" aria-hidden="true">{Array.from({ length: waves.of }, (_, i) => <i key={i} className={i < (resting ? waves.n : waves.n - 1) ? 'up' : i === n - 1 ? 'now' : ''} />)}</div>
      <b>Wave {n} of {waves.of}</b>
      {resting ? <span className="count" role="timer">Starts in <strong>{left} s</strong></span> : <span>Hold the barricades</span>}
      <ul className="holds">
        {Object.keys(MAP.entrances).map((side) => (
          <li key={side} className={waves.sides.includes(side) ? 'coming' : ''}>
            <span>{streetOf(side)}</span>
            {barricades.filter((q) => q.side === side).map((q, i) => (
              <i key={i} className={q.state} role="img" aria-label={`${streetOf(side)} barricade ${i + 1}: ${q.state}`}><u style={{ width: `${(100 * q.hp) / SIEGE.hp}%` }} /></i>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Under the banner: the section being repaired, or how to repair. */
export function RepairNote() {
  const up = players().filter((d) => !d.self.down);
  const beside = barricades.filter((q) => q.hp < SIEGE.hp && up.some((d) => gapTo(q, d.body.position.x, d.body.position.z) < SIEGE.near));
  if (waves.state !== 'rest') return beside.length ? <div className="raise">Repairs wait for the next break</div> : null;
  const work = beside.sort((a, b) => b.repair - a.repair)[0];
  if (work?.repair > 0) {
    return (
      <div className="raise">
        <div className="bar" role="img" aria-label="Repair"><i style={{ width: `${100 * work.repair}%` }} /></div>
        {work.repair >= 1 ? 'Step off it to finish' : `${work.state === 'wrecked' ? 'Rebuilding' : 'Repairing'} ${streetOf(work.side)}`}
      </div>
    );
  }
  return barricades.some((q) => q.hp < SIEGE.hp) ? <div className="raise">Stand beside a damaged barricade to repair it</div> : null;
}
