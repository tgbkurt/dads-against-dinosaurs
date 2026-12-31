// Overtime's clock: a ring that fills while the flag's circle is held, with what is at stake.
import { OVERTIME } from '../../game/combat.js';

export function OvertimeClock({ run, inside }) {
  const share = run.share ?? 1, out = !inside && run.away > 0;
  const state = out ? `Get back! ${Math.max(1, Math.ceil(OVERTIME.leave - run.away))} s` : share === 0 ? 'Blocked: clear the circle' : share < 1 ? 'Slowed' : 'Stay in the circle';
  return (
    <div className={`overclock${out ? ' out' : share === 0 ? ' stuck' : share < 1 ? ' slowed' : ''}`} role="timer" aria-label="Overtime">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="40" />
        <circle className="done" cx="50" cy="50" r="40" pathLength="100" strokeDasharray={`${(100 * run.progress) / run.seconds} 100`} transform="rotate(-90 50 50)" />
        <text x="50" y="52">{Math.ceil(run.seconds - run.progress)}</text>
      </svg>
      <div>
        <b className="gold-text">Overtime</b>
        <span>Two rewards on the line</span>
        <em>{state}</em>
      </div>
    </div>
  );
}
