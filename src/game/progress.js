// The dad's power: gun values, level, upgrades and the caps he picks up.
// Most numbers to tune are here; those of the dinosaurs are in combat.js.
import { DAD } from '../config.js';
import { game } from './state.js';
import { applyTree, unlocked } from './meta.js';
import { dads, lead, partner } from './dads.js';

// Every gun aims by itself. angle: degrees to each side of the target that a shot also covers;
// width: metres to each side of a piercing shot (line); targets: how many dinosaurs one shot can hit.
// Alex sprays wide and short, Murat shoots far and pierces those in line.
export const GUNS = {
  hank: { name: 'Double-Barrel', angle: 32, range: 10, interval: 0.46, damage: 16, targets: 4, push: 0.6, line: false },
  jerry: { name: 'Blast-Pump', width: 0.4, range: 14, interval: 0.36, damage: 18, targets: 3, push: 0.35, line: true },
};

export const stats = lead.stats; // of the dad the player picked; the partner has his own (dads.js)
// rerolls and banishes: how many are left in this run (every raised flag adds a reroll).
// banished: cards that never come again; locked: a card that stays until it is taken.
// subclass: the role picked at level SUBCLASS_LEVEL, one per run.
const START = { rerolls: 2, banishes: 2 };
export const SUBCLASS_LEVEL = 5;
export const progress = Object.assign(lead.build, { level: 1, xp: 0, owned: {}, choices: null, ...START, banished: [], locked: null, subclass: null, last: null });
export const xpNeed = (level) => 5 + level * 5;

// Each upgrade can be taken at most `max` times. `gear` marks extra weapons that work by themselves.
export const UPGRADES = {
  shells: { name: 'Bigger Shells', text: '+25% damage', max: 5, apply: (s) => { s.damage *= 1.25; } },
  hands: { name: 'Quick Hands', text: 'Shoot 15% faster', max: 5, apply: (s) => { s.interval *= 0.87; } },
  barrel: { name: 'Long Barrel', text: '+15% range', max: 3, apply: (s) => { s.range *= 1.15; } },
  vision: { name: 'Eyes in the Back', text: '+25% wider shots', max: 4, apply: (s) => { if (s.line) s.width *= 1.25; else s.angle = Math.min(170, s.angle * 1.25); } },
  birds: { name: 'Two Birds', text: 'Each shot hits one more dino', max: 4, apply: (s) => { s.targets += 1; } },
  sneakers: { name: 'White Sneakers', text: 'Run 8% faster', max: 3, apply: (s) => { s.speed *= 1.08; } },
  dadbod: { name: 'Dad Bod', text: '+25 max health, heals 25 now', max: 4, apply: (s) => { s.maxHp += 25; } },
  coffee: { name: 'Second Coffee', text: 'Recover health faster and sooner', max: 3, apply: (s) => { s.regen += 3; s.regenDelay -= 0.7; } },
  grabber: { name: 'Grabber Tool', text: 'Collect bottle caps from further away', max: 3, apply: (s) => { s.magnet *= 1.5; } },
  sandals: { name: 'Flying Sandals', text: 'Sandals circle you and smack dinos', more: '+1 sandal, harder smack', gear: true, max: 4, apply: (s) => { s.sandals += 1; } },
  grill: { name: 'Backyard Grill', text: 'A burst of fire around you every few seconds', more: 'Bigger, hotter, more often', gear: true, max: 4, apply: (s) => { s.grill += 1; } },
  joke: { name: 'Dad Joke', text: 'Tell a joke so bad that nearby dinos freeze', more: 'Louder joke, longer silence', gear: true, max: 4, apply: (s) => { s.joke += 1; } },

  // These come up once their goal in meta.js is reached.
  sparetire: { name: 'Spare Tire', text: 'Get back up once, with half your health', max: 1, apply: (s) => { s.revive = 1; } },
  ducttape: { name: 'Duct Tape', text: 'Take 10% less damage', max: 3, apply: (s) => { s.armor *= 0.9; } },
  coupons: { name: 'Coupon Book', text: 'Bottle caps are worth 20% more', max: 3, apply: (s) => { s.caps *= 1.2; } },
  socks: { name: 'Lucky Socks', text: '+10% chance that a hit does triple damage', max: 3, apply: (s) => { s.luck += 0.1; } },
  weather: { name: 'Weather Dad', text: 'Steam, ice and electric bursts hit 50% harder', max: 2, apply: (s) => { s.burst *= 1.5; } },
  moustache: { name: 'Thick Moustache', text: 'Every dino you knock out heals you a little', max: 3, apply: (s) => { s.leech += 0.4; } },

  // Evolutions change how a weapon works. They only show up once the cards in `needs` are at that level.
  dragon: { name: "Dragon's Breath", text: 'Shells set dinos on fire, and fire spreads when they fall', evolution: true, dad: 'hank', needs: { shells: 2, grill: 1 }, max: 1, apply: (s) => { s.fire = 1; } },
  barrels: { name: 'Both Barrels', text: 'Every shot also fires behind you', evolution: true, dad: 'hank', needs: { hands: 2, birds: 1 }, max: 1, apply: (s) => { s.back = 1; } },
  chain: { name: 'Jumper Cables', text: 'Bolts jump on to four more dinos', evolution: true, dad: 'jerry', needs: { shells: 2, birds: 1 }, max: 1, apply: (s) => { s.chain = 4; } },
  freezer: { name: 'Garage Freezer', text: 'Bolts chill dinos, and chilled ones shatter when they fall', evolution: true, dad: 'jerry', needs: { hands: 2, joke: 1 }, max: 1, apply: (s) => { s.freeze = 1; } },
  storm: { name: 'Sandalstorm', text: 'A second, wider ring of sandals', evolution: true, needs: { sandals: 3, sneakers: 1 }, max: 1, apply: (s) => { s.storm = 1; } },
  feast: { name: 'Eternal Barbecue', text: 'The grill sets everything it touches on fire', evolution: true, needs: { grill: 3, coffee: 1 }, max: 1, apply: (s) => { s.embers = 1; } },
  worst: { name: 'Worst Joke Ever', text: 'It actually hurts', evolution: true, needs: { joke: 3, dadbod: 1 }, max: 1, apply: (s) => { s.punchline = 40; } },

  // Subclasses: a role for the rest of the run. `gives` is a card that comes with it.
  grillmaster: { name: 'Grill Master', text: 'Your fires burn twice as hot. Comes with a Backyard Grill that sets dinos on fire', subclass: true, dad: 'hank', gives: 'grill', max: 1, apply: (s) => { s.heat = 2; s.embers = 1; } },
  handyman: { name: 'Handyman', text: 'The Leaf Blower hits twice as hard and is ready almost twice as often', subclass: true, dad: 'hank', max: 1, apply: (s) => { s.power *= 2; s.haste *= 0.55; } },
  icefisher: { name: 'Ice Fisher', text: 'Chilled dinos take 60% more damage, and the Ice Cooler is ready sooner', subclass: true, dad: 'jerry', max: 1, apply: (s) => { s.frost = 1.6; s.haste *= 0.7; } },
  electrician: { name: 'Electrician', text: 'Bolts jump on to two more dinos and set off chilled or burning ones', subclass: true, dad: 'jerry', max: 1, apply: (s) => { s.chain += 2; s.shock = 1; } },
  coach: { name: 'Little League Coach', text: 'Your dash knocks dinos over and is ready a third sooner', subclass: true, max: 1, apply: (s) => { s.tackle = 1; s.dash *= 0.67; } },
};

export function resetProgress() {
  for (const d of dads) Object.assign(d.stats, GUNS[d.kind], {
    speed: 1, maxHp: 100, regen: 5, regenDelay: 3, magnet: 3.2, sandals: 0, grill: 0, joke: 0,
    dash: 1, haste: 1, power: 1, // dash and ability cooldown, ability damage
    armor: 1, caps: 1, luck: 0, burst: 1, leech: 0, revive: 0, // damage taken, value of caps, chance of a triple hit, bursts, health per dinosaur, second chance
    fire: 0, back: 0, chain: 0, freeze: 0, storm: 0, embers: 0, punchline: 0, // evolutions
    heat: 1, frost: 1, shock: 0, tackle: 0, // subclasses: burn damage, damage to chilled ones, bolts that set off fire and ice, dash that hits
  });
  Object.assign(progress, { level: 1, xp: 0, owned: {}, choices: null, ...START, banished: [], locked: null, subclass: null, last: null });
  if (partner) Object.assign(partner.build, { owned: {}, banished: [], subclass: null, last: null });
  for (const d of dads) applyTree(d.stats, d.build);
  pickups.length = 0;
}

const available = (id, { kind, build } = lead) => {
  const { max, dad, subclass, needs = {} } = UPGRADES[id];
  return !subclass && unlocked(id) && (build.owned[id] ?? 0) < max && !build.banished.includes(id) && (!dad || dad === kind)
    && Object.entries(needs).every(([q, level]) => (build.owned[q] ?? 0) >= level);
};

/** Three cards. The locked one keeps its place; `not` are cards that should not come back at once. */
function offer(not = []) {
  const { locked, choices } = progress;
  let open = Object.keys(UPGRADES).filter((id) => available(id) && id !== locked);
  const fresh = open.filter((id) => !not.includes(id));
  if (fresh.length >= 3) open = fresh;
  for (let i = open.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [open[i], open[j]] = [open[j], open[i]];
  }
  const pick = open.slice(0, locked ? 2 : 3);
  if (locked) pick.splice(Math.max(0, choices?.indexOf(locked) ?? 0), 0, locked);
  // without any extra weapon yet, one of the three cards is always one
  if (!Object.keys(progress.owned).some((id) => UPGRADES[id].gear) && !pick.some((id) => UPGRADES[id].gear)) {
    const gear = open.find((id) => UPGRADES[id].gear), last = pick[2] === locked ? 1 : 2;
    if (gear && pick.length === 3) pick[last] = gear;
  }
  // an evolution that is ready comes at once (a reroll may still turn it away)
  const evolved = !not.length && open.find((id) => UPGRADES[id].evolution);
  if (evolved && !pick.includes(evolved)) pick[pick[0] === locked && pick.length > 1 ? 1 : 0] = evolved;
  return pick;
}

export const subclasses = (kind = DAD) => Object.keys(UPGRADES).filter((id) => UPGRADES[id].subclass && (!UPGRADES[id].dad || UPGRADES[id].dad === kind));
/** True while the open cards are the subclasses: these cannot be rerolled, locked or banished. */
export const choosingSubclass = () => !!progress.choices && !!UPGRADES[progress.choices[0]].subclass;

/** Pauses the game and opens three cards once enough caps are collected. */
export function checkLevel() {
  if (progress.choices || progress.xp < xpNeed(progress.level)) return;
  progress.xp -= xpNeed(progress.level);
  progress.level++;
  if (partner) autoPick(partner);
  const choices = !progress.subclass && progress.level >= SUBCLASS_LEVEL ? subclasses() : offer();
  if (!choices.length) return;
  progress.choices = choices;
  game.choosing = true;
}

export function takeUpgrade(id, d = lead) {
  const { stats, build } = d, { apply, subclass, gives } = UPGRADES[id];
  build.owned[id] = (build.owned[id] ?? 0) + 1;
  apply(stats);
  if (subclass) build.subclass = id;
  if (gives && (build.owned[gives] ?? 0) < UPGRADES[gives].max) takeUpgrade(gives, d);
}

// The partner levels up together with the lead and takes a card by himself. Only the lead picks things up.
const LEAD_ONLY = ['grabber', 'coupons'];
export function autoPick(d) {
  const { owned, subclass } = d.build;
  const open = !subclass && progress.level >= SUBCLASS_LEVEL ? subclasses(d.kind) : Object.keys(UPGRADES).filter((id) => available(id, d) && !LEAD_ONLY.includes(id));
  if (!open.length) return;
  const armed = Object.keys(owned).some((id) => UPGRADES[id].gear);
  const leads = (id) => Object.values(UPGRADES).some((u) => u.evolution && (!u.dad || u.dad === d.kind) && u.needs[id] > (owned[id] ?? 0));
  const weight = (id) => (UPGRADES[id].evolution ? 100 : (UPGRADES[id].gear && !armed ? 4 : 1) * (leads(id) ? 2 : 1));
  let at = Math.random() * open.reduce((sum, id) => sum + weight(id), 0);
  const id = open.find((q) => (at -= weight(q)) <= 0) ?? open.at(-1);
  takeUpgrade(id, d);
  d.build.last = id;
}

// The three ways to steer the cards. Each returns true if it did something.
export function reroll() {
  if (!progress.choices || choosingSubclass() || progress.rerolls < 1) return false;
  progress.rerolls--;
  progress.choices = offer(progress.choices);
  return true;
}

/** Removes a card for the rest of the run and puts another in its place. */
export function banish(id) {
  if (!progress.choices?.includes(id) || choosingSubclass() || progress.banishes < 1) return false;
  const rest = progress.choices.filter((q) => q !== id);
  const next = Object.keys(UPGRADES).filter((q) => q !== id && available(q) && !rest.includes(q));
  if (!next.length && !rest.length) return false; // the last card has to be taken
  progress.banishes--;
  progress.banished.push(id);
  if (progress.locked === id) progress.locked = null;
  progress.choices = next.length ? progress.choices.map((q) => (q === id ? next[Math.floor(Math.random() * next.length)] : q)) : rest;
  return true;
}

/** Keeps one card for the next level-up and through rerolls; the same card again lets it go. */
export function lock(id) {
  if (!progress.choices?.includes(id) || choosingSubclass()) return false;
  progress.locked = progress.locked === id ? null : id;
  return true;
}

export function choose(id) {
  if (!progress.choices?.includes(id)) return false;
  if (progress.locked === id) progress.locked = null;
  takeUpgrade(id);
  progress.choices = null;
  game.choosing = false;
  return true;
}

// ---- caps (experience) and sandwiches (health) on the ground ----
export const pickups = [];
export const MAX_PICKUPS = 150;

export function drop(kind, x, z, value) {
  if (pickups.length >= MAX_PICKUPS) { // no room left: add the value to one of the same kind
    const same = pickups.find((p) => p.kind === kind);
    if (same) same.value += value;
    return;
  }
  const a = Math.random() * Math.PI * 2, r = Math.random() * 0.7;
  pickups.push({ kind, value, x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, pull: 0, born: game.time });
}

export const pullAll = () => { for (const p of pickups) p.pull = Math.max(p.pull, 1); };

/** Pulls nearby ones to the dad; reports those collected with `collect(kind, value)`. */
export function updatePickups(dt, px, pz, collect) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    const dx = px - p.x, dz = pz - p.z, d = Math.hypot(dx, dz);
    if (!p.pull && d < stats.magnet && game.time - p.born > 0.25) p.pull = 1;
    if (!p.pull) continue;
    p.pull += dt * 30; // faster and faster
    const step = (6 + p.pull) * dt;
    if (d <= step + 0.4) { pickups.splice(i, 1); collect(p.kind, p.value); continue; }
    p.x += (dx / d) * step;
    p.z += (dz / d) * step;
  }
}
