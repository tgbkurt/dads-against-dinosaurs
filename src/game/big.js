// A map with `big: true` has heavy dinosaurs: larger, tougher, fewer, and they leap at the dads.
// Everywhere else `BIG` is null and nothing here applies.
import { MAP } from '../level/maps/index.js';

export const BIG = MAP?.big || MAP?.id === 'trout-lake-big' ? {
  fewer: 0.65, // share of the usual number of compys and raptors
  hp: { alone: 1.15, two: 1.55 }, // two dads shoot twice as much and were finding it easy
  boss: { hp: { alone: 1, two: 1.3 }, size: 1.3 },
  damage: 1,
  perFlag: 0.45, // harder hits per raised flag (PRESSURE): four flags here, and three elsewhere
  clear: 0.85, // metres their middle keeps from walls where there is room (0.4 elsewhere)
  lunging: 2, // at most this many crouch or fly at the same moment
  // size multiplies the model; radius and range are in metres; xp makes up for there being fewer
  kinds: {
    compy: { size: 1.5, radius: 0.55, range: 1.15, xp: 2 },
    raptor: { size: 1.55, radius: 0.85, range: 1.95, xp: 4 },
    pachy: { size: 1.5, radius: 1.0, range: 2.0 },
    dilo: { size: 1.5, radius: 0.85 },
    bomber: { size: 1.4, radius: 0.8, range: 2.1 },
    caller: { size: 1.4, radius: 1.1 },
  },
  // from/to: how far away it starts; wind: seconds of crouching (the red lane); then it flies for `time` at `speed`
  lunge: {
    compy: { from: 1.8, to: 4.2, wind: 0.55, time: 0.3, speed: 13, damage: 3, width: 0.5, wait: 6 },
    raptor: { from: 2.6, to: 6.5, wind: 0.65, time: 0.42, speed: 15, damage: 8, width: 0.75, wait: 5 },
  },
} : null;

/** Makes the table of dinosaurs heavy. Call once, before anything multiplies their health for two dads. */
export function enlarge(dinos, two) {
  if (!BIG) return;
  const who = two ? 'two' : 'alone';
  BIG.tough = BIG.hp[who];
  for (const [type, spec] of Object.entries(dinos)) {
    const kind = spec.boss ? null : BIG.kinds[type];
    spec.base = spec.radius; // how much work it is to draw does not grow with the size
    spec.hp = Math.round(spec.hp * (spec.boss ? BIG.boss.hp[who] : BIG.tough));
    spec.damage *= BIG.damage;
    if (spec.boss) {
      spec.scale *= BIG.boss.size;
      spec.radius *= BIG.boss.size;
      spec.range += spec.radius - spec.base;
    } else if (kind) {
      const { size, ...rest } = kind;
      spec.scale *= size;
      Object.assign(spec, rest);
      spec.lunge = BIG.lunge[type];
    }
  }
}
