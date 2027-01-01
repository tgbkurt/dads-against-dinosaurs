// What the player triggers himself: the dash and one ability per dad. Numbers to tune are at the top.
import { game } from './state.js';
import { take } from './input.js';
import { coop, dads, lead } from './dads.js';
import { around, chill, combat, DINOS, enemies, hit, stun } from './combat.js';

// safe: seconds without damage, a little longer than the dash itself
export const DASH = { speed: 26, time: 0.17, safe: 0.3, cooldown: 2.2 };

export const ABILITIES = {
  hank: { id: 'blower', name: 'Leaf Blower', text: 'Blows everything in front of you away', cooldown: 9, range: 8, angle: 0.85, damage: 14, push: 34, stun: 1.1 },
  jerry: { id: 'cooler', name: 'Ice Cooler', text: 'Throws a cooler that bursts and chills a whole pack', cooldown: 10, range: 12, radius: 3.6, damage: 45, chill: 3.5, flight: 0.45 },
};
for (const d of dads) d.ability = ABILITIES[d.kind];
export const { ability } = lead; // of the dad the player picked, like `skills`; the partner has his own (dads.js)
lead.input.take = take; // his dash and ability come from the keys

const fresh = () => ({
  dashAt: -10, dashLeft: 0, dashX: 0, dashZ: 0, nextDash: 0, safeUntil: -10,
  abilityAt: -10, abilityAngle: 0, nextAbility: 0,
  cooler: null, // in the air: {x0, z0, x, z, at, land}
});
export const skills = Object.assign(lead.skills, fresh());

export function resetSkills() {
  for (const d of dads) Object.assign(d.skills, fresh());
}

export const untouchable = ({ skills }) => game.time < skills.safeUntil;

/** Starts a dash if the player asked for one: where he walks, or where he looks when standing. */
export function updateDash({ skills, stats, input, self, body: { heading } }) {
  if (self.down || combat.dead || combat.won || game.time < skills.nextDash || !input.take('dash')) return;
  const direction = input.move, walking = direction.lengthSq() > 0;
  skills.dashX = walking ? direction.x : Math.sin(heading);
  skills.dashZ = walking ? direction.z : Math.cos(heading);
  skills.dashAt = game.time;
  skills.dashLeft = DASH.time;
  skills.safeUntil = game.time + DASH.safe;
  skills.nextDash = game.time + DASH.cooldown * stats.dash;
}

function blow({ skills, stats, ability, self: { target }, input, body }, px, pz) {
  const angle = target && input.angle === null ? Math.atan2(target.x - px, target.z - pz) : body.heading;
  const ahead = (x, z) => Math.cos(Math.atan2(x - px, z - pz) - angle) > Math.cos(ability.angle);
  skills.abilityAngle = angle;
  around(px, pz, ability.range, (e) => {
    if (!ahead(e.x, e.z) && Math.hypot(e.x - px, e.z - pz) > 1.6) return;
    stun(e, ability.stun);
    hit(e, ability.damage * stats.power, ability.push);
  });
  combat.globs = combat.globs.filter((g) => Math.hypot(g.x - px, g.z - pz) > ability.range || !ahead(g.x, g.z)); // paint in the air is blown away too
}

// Thrown at the spot within reach where it catches the most dinosaurs.
function throwCooler(d, px, pz) {
  const { skills, ability, body: { heading } } = d;
  const computer = d !== lead && !coop.on; // the second dad does not start a waiting group
  let best = 0;
  let x = px + Math.sin(heading) * 6, z = pz + Math.cos(heading) * 6;
  for (const e of enemies) {
    if (!e.active || e.state === 'die' || (computer && e.state === 'wait') || Math.hypot(e.x - px, e.z - pz) > ability.range) continue;
    let n = DINOS[e.type].boss ? 6 : 0;
    around(e.x, e.z, ability.radius, () => { n++; });
    if (n > best) { best = n; x = e.x; z = e.z; }
  }
  skills.cooler = { x0: px, z0: pz, x, z, at: game.time, land: game.time + ability.flight };
}

// The coach runs right through them: each dinosaur is hit once per dash.
export const TACKLE = { radius: 1.8, damage: 22, push: 3, stun: 1 };
function tackle({ skills }, px, pz) {
  around(px, pz, TACKLE.radius, (e) => {
    if (e.tackledAt === skills.dashAt) return;
    e.tackledAt = skills.dashAt;
    stun(e, TACKLE.stun);
    hit(e, TACKLE.damage, TACKLE.push);
  });
}

export function updateAbility(d) {
  const { skills, stats, ability, input, body: { position: { x: px, z: pz } } } = d;
  if (stats.tackle && skills.dashLeft > 0) tackle(d, px, pz);
  const { cooler } = skills;
  if (cooler && game.time >= cooler.land) {
    skills.cooler = null;
    combat.blasts.push({ x: cooler.x, z: cooler.z, r: ability.radius, at: game.time, kind: 'ice' });
    around(cooler.x, cooler.z, ability.radius, (e) => {
      hit(e, ability.damage * stats.power, 1);
      chill(e, ability.chill);
    });
  }
  if (combat.won || d.self.down || game.time < skills.nextAbility || !input.take('ability')) return;
  skills.abilityAt = game.time;
  skills.nextAbility = game.time + ability.cooldown * stats.haste;
  if (ability.id === 'blower') blow(d, px, pz);
  else throwCooler(d, px, pz);
}
