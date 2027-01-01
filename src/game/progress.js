// The dad's power: gun values, level, upgrades and the caps he picks up.
// Most numbers to tune are here; those of the dinosaurs are in combat.js.
import { DAD } from '../config.js';
import { game } from './state.js';
import { pickCard } from './ai/cards.js';
import { applyTree, unlocked } from './meta.js';
import { coop, dads, distanceTo, lead, nearestPlayer, partner, players } from './dads.js';

// The player points the gun, and it fires by itself at dinosaurs inside its range and its cone.
// range: metres; angle: the cone, in degrees to each side of where the dad points (dad.body.heading);
// width: metres to each side of a piercing shot (line); targets: how many dinosaurs one shot can hit.
// Alex sprays wide and short, Murat shoots far and pierces those in line.
export const GUNS = {
  hank: { name: 'Double-Barrel', angle: 32, range: 10, interval: 0.46, damage: 16, targets: 4, push: 0.6, line: false },
  jerry: { name: 'Blast-Pump', angle: 14, width: 0.4, range: 14, interval: 0.36, damage: 18, targets: 3, push: 0.35, line: true },
};

export const stats = lead.stats; // of the dad the player picked; the partner has his own (dads.js)
// rerolls and banishes: how many are left in this run (every raised flag adds a reroll).
// banished: cards that never come again; locked: a card that stays until it is taken.
// subclass: the role picked at level SUBCLASS_LEVEL, one per run.
const START = { rerolls: 2, banishes: 2 };
export const SUBCLASS_LEVEL = 5;
export const progress = Object.assign(lead.build, { level: 1, xp: 0, owned: {}, choices: null, ...START, banished: [], locked: null, subclass: null, last: null });
// Few, big choices: a normal map ends around level 9 to 11, so 8 to 10 cards, the role included.
export const xpNeed = (level) => 12 + level * 14;
// Level-up cards are saved until the fight is over (`progress.banked`). gap: seconds at least between two such
// breaks; most: with this many saved they come up even in a fight, so that the dads do not fall behind.
export const PICKS = { gap: 25, most: 6 };
// A card comes in one of three strengths: `k` times the plain effect (`gear`: for the weapons that work by themselves).
export const TIERS = [
  { name: 'Common', k: 1, gear: 1, odds: 0.68 },
  { name: 'Rare', k: 1.5, gear: 1.25, odds: 0.25 },
  { name: 'Epic', k: 2, gear: 1.5, odds: 0.07 },
];
const roll = () => { let r = Math.random(); return Math.max(0, TIERS.findIndex((t) => (r -= t.odds) < 0)); };
const pct = (n) => `${Math.round(n)}%`;

// Each upgrade can be taken at most `max` times. `gear` marks extra weapons that work by themselves.
export const UPGRADES = {
  // `apply(stats, self, k, tier)`: k is the card's strength (TIERS); `tell(k)` is its text at that strength.
  shells: { name: 'Bigger Shells', text: '+45% damage', tell: (k) => `+${pct(45 * k)} damage`, max: 3, apply: (s, self, k = 1) => { s.damage *= 1 + 0.45 * k; } },
  hands: { name: 'Quick Hands', text: 'Shoot 28% faster', tell: (k) => `Shoot ${pct(100 / (1 - 0.22 * k) - 100)} faster`, max: 3, apply: (s, self, k = 1) => { s.interval *= 1 - 0.22 * k; } },
  barrel: { name: 'Long Barrel', text: '+23% range', tell: (k) => `+${pct(23 * k)} range`, max: 2, apply: (s, self, k = 1) => { s.range *= 1 + 0.23 * k; } },
  vision: { name: 'Eyes in the Back', text: '+50% wider shots', tell: (k) => `+${pct(50 * k)} wider shots`, max: 2, apply: (s, self, k = 1) => { if (s.line) s.width *= 1 + 0.5 * k; s.angle = Math.min(170, s.angle * (1 + 0.5 * k)); } },
  birds: { name: 'Two Birds', text: 'Each shot hits two more dinos', tell: (k) => `Each shot hits ${['two', 'three', 'four'][Math.round(2 * k) - 2]} more dinos`, max: 2, apply: (s, self, k = 1) => { s.targets += Math.round(2 * k); } },
  sneakers: { name: 'White Sneakers', text: 'Run 12% faster', tell: (k) => `Run ${pct(12 * k)} faster`, max: 2, apply: (s, self, k = 1) => { s.speed *= 1 + 0.12 * k; } },
  dadbod: { name: 'Dad Bod', text: '+45 max health, heals 45 now', tell: (k) => `+${Math.round(45 * k)} max health, heals ${Math.round(45 * k)} now`, max: 2, apply: (s, self, k = 1) => { const n = Math.round(45 * k); s.maxHp += n; if (!self.down) self.hp = Math.min(s.maxHp, self.hp + n); } },
  coffee: { name: 'Second Coffee', text: 'Recover health faster and sooner', max: 2, apply: (s, self, k = 1) => { s.regen += 5 * k; s.regenDelay = Math.max(0.5, s.regenDelay - k); } },
  grabber: { name: 'Grabber Tool', text: 'Collect bottle caps from further away', max: 2, apply: (s, self, k = 1) => { s.magnet *= 1 + 0.85 * k; } },
  sandals: { name: 'BBQ Tongs', text: 'Tongs circle you and snap at dinos', more: 'One more pair, harder snap', gear: true, max: 3, apply: (s, self, k = 1, tier = 0) => { s.sandals += (s.sandals ? 1 : 2) + tier; } },
  grill: { name: 'Backyard Grill', text: 'A burst of fire around you every few seconds', more: 'Bigger, hotter, more often', gear: true, max: 3, apply: (s, self, k = 1) => { s.grill += (s.grill ? 1.5 : 1) * k; } },
  joke: { name: 'Dad Joke', text: 'Tell a joke so bad that nearby dinos freeze', more: 'Louder joke, longer silence', gear: true, max: 3, apply: (s, self, k = 1) => { s.joke += (s.joke ? 1.5 : 1) * k; } },

  // These come up once their goal in meta.js is reached.
  sparetire: { name: 'Spare Tire', text: 'Get back up once, with half your health', max: 1, apply: (s) => { s.revive = 1; } },
  ducttape: { name: 'Duct Tape', text: 'Take 14% less damage', tell: (k) => `Take ${pct(14 * k)} less damage`, max: 2, apply: (s, self, k = 1) => { s.armor *= 1 - 0.14 * k; } },
  coupons: { name: 'Coupon Book', text: 'Bottle caps are worth 35% more', tell: (k) => `Bottle caps are worth ${pct(35 * k)} more`, max: 2, apply: (s, self, k = 1) => { s.caps *= 1 + 0.35 * k; } },
  socks: { name: 'Lucky Socks', text: '+15% chance that a hit does triple damage', tell: (k) => `+${pct(15 * k)} chance that a hit does triple damage`, max: 2, apply: (s, self, k = 1) => { s.luck += 0.15 * k; } },
  weather: { name: 'Weather Dad', text: 'Steam, ice and electric bursts hit 50% harder', tell: (k) => `Steam, ice and electric bursts hit ${pct(50 * k)} harder`, max: 2, apply: (s, self, k = 1) => { s.burst *= 1 + 0.5 * k; } },
  moustache: { name: 'Thick Moustache', text: 'Every dino you knock out heals you a little', max: 2, apply: (s, self, k = 1) => { s.leech += 0.6 * k; } },

  // Evolutions change how a weapon works. They only show up once the cards in `needs` are at that level.
  dragon: { name: "Dragon's Breath", text: 'Shells set dinos on fire, and fire spreads when they fall', evolution: true, dad: 'hank', needs: { shells: 1, grill: 1 }, max: 1, apply: (s) => { s.fire = 1; } },
  barrels: { name: 'Both Barrels', text: 'Every shot also fires behind you', evolution: true, dad: 'hank', needs: { hands: 1, birds: 1 }, max: 1, apply: (s) => { s.back = 1; } },
  chain: { name: 'Jumper Cables', text: 'Bolts jump on to four more dinos', evolution: true, dad: 'jerry', needs: { shells: 1, birds: 1 }, max: 1, apply: (s) => { s.chain = 4; } },
  freezer: { name: 'Garage Freezer', text: 'Bolts chill dinos, and chilled ones shatter when they fall', evolution: true, dad: 'jerry', needs: { hands: 1, joke: 1 }, max: 1, apply: (s) => { s.freeze = 1; } },
  storm: { name: 'Click Click', text: 'A second, wider ring of tongs', evolution: true, needs: { sandals: 2, sneakers: 1 }, max: 1, apply: (s) => { s.storm = 1; } },
  feast: { name: 'Eternal Barbecue', text: 'The grill sets everything it touches on fire', evolution: true, needs: { grill: 2, coffee: 1 }, max: 1, apply: (s) => { s.embers = 1; } },
  worst: { name: 'Worst Joke Ever', text: 'It actually hurts', evolution: true, needs: { joke: 2, dadbod: 1 }, max: 1, apply: (s) => { s.punchline = 40; } },

  // What a raised flag pays: one of these three, on the card screen. apply() only notes the pick; combat.js does the rest.
  aidkit: { name: 'First Aid Kit', text: 'Both dads back to full health, right now', reward: true, icon: 'dadbod', max: 99, apply: (s, self) => { self.reward = 'aidkit'; } },
  zapper: { name: 'Porch Bug Zapper', text: 'Zaps the nearest dinos for 30 seconds', reward: true, icon: 'chain', max: 99, apply: (s, self) => { self.reward = 'zapper'; } },
  bonus: { name: 'Garage Find', text: 'Pick one more upgrade card', reward: true, icon: 'coupons', max: 99, apply: (s, self) => { self.reward = 'bonus'; } },

  // Subclasses: a role for the rest of the run. `gives` is a card that comes with it.
  grillmaster: { name: 'Grill Master', text: 'Your fires burn twice as hot. Comes with a Backyard Grill that sets dinos on fire', subclass: true, dad: 'hank', gives: 'grill', max: 1, apply: (s) => { s.heat = 2; s.embers = 1; } },
  handyman: { name: 'Handyman', text: 'The Leaf Blower hits twice as hard and is ready almost twice as often', subclass: true, dad: 'hank', max: 1, apply: (s) => { s.power *= 2; s.haste *= 0.55; } },
  icefisher: { name: 'Ice Fisher', text: 'Chilled dinos take 60% more damage, and the Ice Cooler is ready sooner', subclass: true, dad: 'jerry', max: 1, apply: (s) => { s.frost = 1.6; s.haste *= 0.7; } },
  electrician: { name: 'Electrician', text: 'Bolts jump on to two more dinos and set off chilled or burning ones', subclass: true, dad: 'jerry', max: 1, apply: (s) => { s.chain += 2; s.shock = 1; } },
  coach: { name: 'Little League Coach', text: 'Your dash knocks dinos over and is ready a third sooner', subclass: true, max: 1, apply: (s) => { s.tackle = 1; s.dash *= 0.67; } },
};

const FIXED = (u) => u.evolution || u.subclass || u.reward || u === UPGRADES.sparetire;
/** The strength of a card on the screen: 0, 1 or 2 (TIERS). */
export const tierOf = (id) => progress.rarity[id] ?? 0;
/** What the card says at that strength. `n`: how many of it the dad has. */
export function cardText(id, tier, n = 0) {
  const u = UPGRADES[id];
  if (n > 0 && u.more) return u.more;
  return tier && u.tell ? u.tell(TIERS[tier].k) : u.text;
}

export function resetProgress() {
  for (const d of dads) Object.assign(d.stats, GUNS[d.kind], {
    speed: 1, maxHp: 100, regen: 5, regenDelay: 3, magnet: 6, sandals: 0, grill: 0, joke: 0,
    dash: 1, haste: 1, power: 1, // dash and ability cooldown, ability damage
    armor: 1, caps: 1, luck: 0, burst: 1, leech: 0, revive: 0, // damage taken, value of caps, chance of a triple hit, bursts, health per dinosaur, second chance
    fire: 0, back: 0, chain: 0, freeze: 0, storm: 0, embers: 0, punchline: 0, // evolutions
    heat: 1, frost: 1, shock: 0, tackle: 0, // subclasses: burn damage, damage to chilled ones, bolts that set off fire and ice, dash that hits
  });
  Object.assign(progress, { picks: 1, pick: 1, golden: null, second: null, banked: 0, closedAt: -PICKS.gap, sitting: false, rarity: {} });
  Object.assign(progress, { level: 1, xp: 0, owned: {}, choices: null, turn: null, ...START, banished: [], locked: null, subclass: null, last: null });
  waiting.length = 0;
  if (partner) Object.assign(partner.build, { owned: {}, ...START, banished: [], locked: null, subclass: null, last: null });
  for (const d of dads) applyTree(d.stats, d.build);
  pickups.length = 0;
}

const available = (id, { kind, build } = lead) => {
  const { max, dad, subclass, needs = {} } = UPGRADES[id];
  return !subclass && !UPGRADES[id].reward && unlocked(id) && (build.owned[id] ?? 0) < max && !build.banished.includes(id) && (!dad || dad === kind)
    && Object.entries(needs).every(([q, level]) => (build.owned[q] ?? 0) >= level);
};

// In co-op the two pick their cards one after the other: `progress.turn` is the second dad while the open cards are
// his, and everything that steers the cards (reroll, lock, banish) then works on his own numbers.
const waiting = []; // {dad, bonus}: whose cards come after the open ones
/** Whose cards are open: the second player's in his turn, otherwise player one's. */
export const chooser = () => progress.turn ?? lead;

/** Three cards. The locked one keeps its place; `not` are cards that should not come back at once. */
function offer(not = [], d = chooser()) {
  const { locked, owned } = d.build, { choices } = progress;
  let open = Object.keys(UPGRADES).filter((id) => available(id, d) && id !== locked);
  const fresh = open.filter((id) => !not.includes(id));
  if (fresh.length >= 3) open = fresh;
  for (let i = open.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [open[i], open[j]] = [open[j], open[i]];
  }
  const pick = open.slice(0, locked ? 2 : 3);
  if (locked) pick.splice(Math.max(0, choices?.indexOf(locked) ?? 0), 0, locked);
  // without any extra weapon yet, one of the three cards is always one
  if (!Object.keys(owned).some((id) => UPGRADES[id].gear) && !pick.some((id) => UPGRADES[id].gear)) {
    const gear = open.find((id) => UPGRADES[id].gear), last = pick[2] === locked ? 1 : 2;
    if (gear && pick.length === 3) pick[last] = gear;
  }
  // once half of an evolution is in hand, one of the three is a missing half (not on a reroll)
  const has = (id) => owned[id] ?? 0;
  const halves = Object.values(UPGRADES)
    .filter((u) => u.evolution && (!u.dad || u.dad === d.kind) && Object.keys(u.needs).some(has))
    .flatMap((u) => Object.entries(u.needs).filter(([q, level]) => has(q) < level).map(([q]) => q))
    .filter((q) => open.includes(q));
  if (!not.length && halves.length && pick.length === 3 && !pick.some((id) => halves.includes(id))) {
    pick[pick[1] === locked ? 0 : 1] = halves[Math.floor(Math.random() * halves.length)];
  }
  // an evolution that is ready comes at once (a reroll may still turn it away)
  const evolved = !not.length && open.find((id) => UPGRADES[id].evolution);
  if (evolved && !pick.includes(evolved)) pick[pick[0] === locked && pick.length > 1 ? 1 : 0] = evolved;
  for (const id of pick) if (id !== locked || progress.rarity[id] === undefined) progress.rarity[id] = FIXED(UPGRADES[id]) ? 0 : roll();
  return pick;
}

export const subclasses = (kind = DAD) => Object.keys(UPGRADES).filter((id) => UPGRADES[id].subclass && (!UPGRADES[id].dad || UPGRADES[id].dad === kind));
/** True while the open cards are the subclasses: these cannot be rerolled, locked or banished. */
export const choosingSubclass = () => !!progress.choices && !!UPGRADES[progress.choices[0]].subclass;
/** True while the cards cannot be rerolled, locked or banished: the roles and the flag rewards. */
export const fixedChoices = () => choosingSubclass() || (!!progress.choices && !!UPGRADES[progress.choices[0]].reward);

/** Opens the next pick that is waiting; with none left the fight goes on. */
function nextTurn() {
  if (progress.choices) progress.closedAt = game.time;
  progress.choices = null;
  progress.turn = null;
  game.choosing = false;
  while (waiting.length) {
    const { dad, bonus } = waiting.shift();
    progress.turn = dad === lead ? null : dad;
    const role = !bonus && !dad.build.subclass && progress.level >= SUBCLASS_LEVEL;
    const choices = role ? subclasses(dad.kind) : offer([], dad);
    if (!choices.length) continue;
    progress.choices = choices;
    game.choosing = true;
    return;
  }
  progress.turn = null;
}

/** The second player left: what was waiting for him is picked by the computer. */
export function autoPickTurn() {
  if (!partner) return;
  for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i].dad === partner) { waiting.splice(i, 1); autoPick(partner); }
  if (progress.turn === partner) { autoPick(partner); nextTurn(); }
}

// pick, picks: a won Overtime pays twice (pick 1 of 2, then 2 of 2). golden: the evolution card among the rewards.
export function offerRewards({ cards = ['aidkit', 'zapper', 'bonus'], golden = null, pick = 1, picks = 1 } = {}) {
  Object.assign(progress, { choices: [...cards], golden, pick, picks, second: null });
  game.choosing = true;
}
/** Closes the reward screen without taking anything (Overtime). */
export const closeRewards = () => nextTurn();
/** The evolutions this dad does not have yet, whether or not their two halves are in hand. */
export const goldenCards = (d = lead) => Object.keys(UPGRADES).filter((id) => {
  const { evolution, dad, max } = UPGRADES[id];
  return evolution && (!dad || dad === d.kind) && (d.build.owned[id] ?? 0) < max && !d.build.banished.includes(id) && unlocked(id);
});
/** One more card outside the level-ups; the partner gets one too. */
export function offerBonus() {
  if (partner && !coop.on) autoPick(partner);
  for (const dad of players()) waiting.push({ dad, bonus: true });
  if (!progress.choices) nextTurn();
}

/**
 * Counts the level once enough caps are collected, and saves its cards until the fight is over (`calm`), then opens
 * all the saved ones in one go.
 */
// `onlyCalm` (the wave mode, whose rests always come): never in a fight, however many are saved.
export function checkLevel(calm, onlyCalm = false) { // without `calm` (tests): at once
  while (progress.xp >= xpNeed(progress.level)) {
    progress.xp -= xpNeed(progress.level);
    progress.level++;
    progress.banked++;
  }
  if (progress.choices) return;
  const due = calm === undefined || progress.sitting || (game.time - progress.closedAt >= PICKS.gap && (calm || (!onlyCalm && progress.banked >= PICKS.most)));
  progress.sitting = false;
  if (!due || !progress.banked) return;
  for (; progress.banked > 0; progress.banked--) {
    if (partner && !coop.on) autoPick(partner);
    for (const dad of players()) waiting.push({ dad, bonus: false });
  }
  nextTurn();
}

// The second dad's own cards are always plain ones.
export function takeUpgrade(id, d = lead, tier = 0) {
  const { stats, build } = d, { apply, subclass, gives, gear } = UPGRADES[id];
  build.owned[id] = (build.owned[id] ?? 0) + 1;
  apply(stats, d.self, TIERS[tier][gear ? 'gear' : 'k'], tier);
  if (subclass) build.subclass = id;
  if (gives && (build.owned[gives] ?? 0) < UPGRADES[gives].max) takeUpgrade(gives, d);
  // a locked card that a role has just filled up is let go
  if (build.locked && (build.owned[build.locked] ?? 0) >= UPGRADES[build.locked].max) build.locked = null;
}

// The partner levels up together with the lead and takes a card by himself. Only the lead picks things up,
// unless a second player has him.
const LEAD_ONLY = ['grabber', 'coupons'];
export function autoPick(d) {
  const { owned, subclass } = d.build;
  const open = !subclass && progress.level >= SUBCLASS_LEVEL ? subclasses(d.kind) : Object.keys(UPGRADES).filter((id) => available(id, d) && !LEAD_ONLY.includes(id));
  if (!open.length) return;
  const id = pickCard(open, owned, d.kind);
  takeUpgrade(id, d);
  d.build.last = id;
}

// The three ways to steer the cards. Each returns true if it did something.
export function reroll() {
  const { build } = chooser();
  if (!progress.choices || fixedChoices() || build.rerolls < 1) return false;
  build.rerolls--;
  progress.choices = offer(progress.choices);
  return true;
}

/** Removes a card for the rest of the run and puts another in its place. */
export function banish(id) {
  const d = chooser(), { build } = d;
  if (!progress.choices?.includes(id) || fixedChoices() || build.banishes < 1) return false;
  const rest = progress.choices.filter((q) => q !== id);
  const next = Object.keys(UPGRADES).filter((q) => q !== id && available(q, d) && !rest.includes(q));
  if (!next.length && !rest.length) return false; // the last card has to be taken
  build.banishes--;
  build.banished.push(id);
  if (build.locked === id) build.locked = null;
  const other = next[Math.floor(Math.random() * next.length)];
  if (other) progress.rarity[other] = FIXED(UPGRADES[other]) ? 0 : roll();
  progress.choices = other ? progress.choices.map((q) => (q === id ? other : q)) : rest;
  return true;
}

/** Keeps one card for the next level-up and through rerolls; the same card again lets it go. */
export function lock(id) {
  const { build } = chooser();
  if (!progress.choices?.includes(id) || fixedChoices()) return false;
  build.locked = build.locked === id ? null : id;
  return true;
}

export function choose(id) {
  if (!progress.choices?.includes(id)) return false;
  const d = chooser();
  if (d.build.locked === id) d.build.locked = null;
  // the first of two rewards: the rest come back once this one has taken effect (combat.js)
  if (UPGRADES[progress.choices[0]].reward && progress.pick < progress.picks) progress.second = progress.choices.filter((q) => q !== id);
  takeUpgrade(id, d, tierOf(id));
  nextTurn();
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

/** Pulls nearby ones to the closest player's dad; reports those collected with `collect(kind, value, dad)`. */
export function updatePickups(dt, collect) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    const who = nearestPlayer(p.x, p.z), { x: px, z: pz } = who.body.position;
    const dx = px - p.x, dz = pz - p.z, d = Math.hypot(dx, dz);
    if (!p.pull && distanceTo(who, p.x, p.z) < who.stats.magnet && game.time - p.born > 0.25) p.pull = 1;
    if (!p.pull) continue;
    p.pull += dt * 30; // faster and faster
    const step = (6 + p.pull) * dt;
    if (d <= step + 0.4) { pickups.splice(i, 1); collect(p.kind, p.value, who); continue; }
    p.x += (dx / d) * step;
    p.z += (dz / d) * step;
  }
}
