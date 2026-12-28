// The dad's power: gun values, level, upgrades and the caps he picks up.
// Most numbers to tune are here; those of the dinosaurs are in combat.js.
import { DAD } from '../config.js';
import { game } from './state.js';

// Every gun aims by itself. angle: degrees to each side of the target that a shot also covers;
// width: metres to each side of a piercing shot (line); targets: how many dinosaurs one shot can hit.
// Alex sprays wide and short, Murat shoots far and pierces those in line.
export const GUNS = {
  hank: { name: 'Double-Barrel', angle: 32, range: 10, interval: 0.46, damage: 16, targets: 4, push: 0.6, line: false },
  jerry: { name: 'Blast-Pump', width: 0.4, range: 14, interval: 0.36, damage: 18, targets: 3, push: 0.35, line: true },
};

export const stats = {};
// rerolls and banishes: how many are left in this run (every raised flag adds a reroll).
// banished: cards that never come again; locked: a card that stays until it is taken.
const START = { rerolls: 2, banishes: 2 };
export const progress = { level: 1, xp: 0, owned: {}, choices: null, ...START, banished: [], locked: null };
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

  // Evolutions change how a weapon works. They only show up once the cards in `needs` are at that level.
  dragon: { name: "Dragon's Breath", text: 'Shells set dinos on fire, and fire spreads when they fall', evolution: true, dad: 'hank', needs: { shells: 2, grill: 1 }, max: 1, apply: (s) => { s.fire = 1; } },
  barrels: { name: 'Both Barrels', text: 'Every shot also fires behind you', evolution: true, dad: 'hank', needs: { hands: 2, birds: 1 }, max: 1, apply: (s) => { s.back = 1; } },
  chain: { name: 'Jumper Cables', text: 'Bolts jump on to four more dinos', evolution: true, dad: 'jerry', needs: { shells: 2, birds: 1 }, max: 1, apply: (s) => { s.chain = 4; } },
  freezer: { name: 'Garage Freezer', text: 'Bolts chill dinos, and chilled ones shatter when they fall', evolution: true, dad: 'jerry', needs: { hands: 2, joke: 1 }, max: 1, apply: (s) => { s.freeze = 1; } },
  storm: { name: 'Sandalstorm', text: 'A second, wider ring of sandals', evolution: true, needs: { sandals: 3, sneakers: 1 }, max: 1, apply: (s) => { s.storm = 1; } },
  feast: { name: 'Eternal Barbecue', text: 'The grill sets everything it touches on fire', evolution: true, needs: { grill: 3, coffee: 1 }, max: 1, apply: (s) => { s.embers = 1; } },
  worst: { name: 'Worst Joke Ever', text: 'It actually hurts', evolution: true, needs: { joke: 3, dadbod: 1 }, max: 1, apply: (s) => { s.punchline = 40; } },
};

export function resetProgress() {
  Object.assign(stats, GUNS[DAD], {
    speed: 1, maxHp: 100, regen: 5, regenDelay: 3, magnet: 3.2, sandals: 0, grill: 0, joke: 0,
    dash: 1, haste: 1, power: 1, // dash and ability cooldown, ability damage
    fire: 0, back: 0, chain: 0, freeze: 0, storm: 0, embers: 0, punchline: 0, // evolutions
  });
  Object.assign(progress, { level: 1, xp: 0, owned: {}, choices: null, ...START, banished: [], locked: null });
  pickups.length = 0;
}

const available = (id) => {
  const { max, dad, needs = {} } = UPGRADES[id];
  return (progress.owned[id] ?? 0) < max && !progress.banished.includes(id) && (!dad || dad === DAD)
    && Object.entries(needs).every(([q, level]) => (progress.owned[q] ?? 0) >= level);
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

/** Pauses the game and opens three cards once enough caps are collected. */
export function checkLevel() {
  if (progress.choices || progress.xp < xpNeed(progress.level)) return;
  progress.xp -= xpNeed(progress.level);
  progress.level++;
  const choices = offer();
  if (!choices.length) return;
  progress.choices = choices;
  game.choosing = true;
}

export function takeUpgrade(id) {
  progress.owned[id] = (progress.owned[id] ?? 0) + 1;
  UPGRADES[id].apply(stats);
}

// The three ways to steer the cards. Each returns true if it did something.
export function reroll() {
  if (!progress.choices || progress.rerolls < 1) return false;
  progress.rerolls--;
  progress.choices = offer(progress.choices);
  return true;
}

/** Removes a card for the rest of the run and puts another in its place. */
export function banish(id) {
  if (!progress.choices?.includes(id) || progress.banishes < 1) return false;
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
  if (!progress.choices?.includes(id)) return false;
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
