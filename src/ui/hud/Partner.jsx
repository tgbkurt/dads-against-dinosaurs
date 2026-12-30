// The second dad: his small panel above the player's own, and the call for help when one of the two is down.
import { useRef } from 'react';
import { coop, dads } from '../../game/dads.js';
import { game } from '../../game/state.js';
import { UPGRADES } from '../../game/progress.js';
import { DASH } from '../../game/skills.js';
import { face } from './faces.js';
import { Icon } from './Icon.jsx';

const NOTICE = 3; // seconds his newest card is shown
const width = (part) => `${Math.max(0, Math.min(1, part)) * 100}%`;

// The second player's dash and special, filling up again like player one's buttons.
function Reload({ icon, tag, next, wait }) {
  const left = next - game.time;
  return (
    <span className={left <= 0 ? 'ready' : ''} style={{ '--ready': width(1 - left / wait) }}>
      <Icon name={icon} /><kbd>{tag}</kbd>
    </span>
  );
}

export function Partner() {
  const seen = useRef({ cards: 0, until: 0 });
  const dad = dads[1];
  if (!dad) return null;
  const { self, stats, build } = dad;
  const cards = Object.values(build.owned).reduce((a, b) => a + b, 0);
  if (cards !== seen.current.cards) seen.current = { cards, until: cards > seen.current.cards ? game.time + NOTICE : 0 };
  const card = game.time < seen.current.until && UPGRADES[build.last];
  const health = self.hp / stats.maxHp;
  return (
    <div className={`hud partner${coop.on ? ' two' : ''}${self.down ? ' down' : health < 0.3 ? ' low' : ''}`}>
      <img src={face(dad.name)} alt="" />
      <div className="name">{coop.on && <em>P2</em>}<b>{dad.name}</b>{UPGRADES[build.subclass] && <i>{UPGRADES[build.subclass].name}</i>}</div>
      <div className="bar hp" role="img" aria-label={self.down ? `${dad.name} is down` : `${dad.name}: ${Math.ceil(self.hp)} health`}><i style={{ width: width(self.down ? self.revive : health) }} /></div>
      {self.down ? <div className="card">Down</div> : coop.on ? (
        <div className="reloads">
          <Reload icon="dash" tag="A" next={dad.skills.nextDash} wait={DASH.cooldown * stats.dash} />
          <Reload icon={dad.ability.id} tag="X" next={dad.skills.nextAbility} wait={dad.ability.cooldown * stats.haste} />
        </div>
      ) : card && <div className="card"><Icon name={build.last} />{card.name}</div>}
    </div>
  );
}

/** In the middle of the screen: who is down, what to do, and how far the help has got. */
export function DownCall() {
  const [lead, partner] = dads;
  const dad = [partner, lead].find((d) => d?.self.down);
  if (!dad || !partner) return null;
  const { revive } = dad.self;
  let text = revive > 0 ? `Helping ${dad.name} up` : `${dad.name} is down! Stand next to him`;
  // two players: "you" could be either of them, so the names say it
  if (dad === lead && !coop.on) text = revive > 0 ? `${partner.name} is helping you up` : `You are down! ${partner.name} is on his way`;
  return (
    <div className="call" role="status">
      <b>{text}</b>
      <div className="bar"><i style={{ width: width(revive) }} /></div>
    </div>
  );
}
