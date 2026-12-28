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
export const progress = { level: 1, xp: 0, owned: {}, choices: null };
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
};

export function resetProgress() {
  Object.assign(stats, GUNS[DAD], {
    speed: 1, maxHp: 100, regen: 5, regenDelay: 3, magnet: 3.2, sandals: 0, grill: 0, joke: 0,
  });
  Object.assign(progress, { level: 1, xp: 0, owned: {}, choices: null });
  pickups.length = 0;
}

function offer() {
  const open = Object.keys(UPGRADES).filter((id) => (progress.owned[id] ?? 0) < UPGRADES[id].max);
  for (let i = open.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [open[i], open[j]] = [open[j], open[i]];
  }
  const pick = open.slice(0, 3);
  // without any extra weapon yet, one of the three cards is always one
  if (!Object.keys(progress.owned).some((id) => UPGRADES[id].gear) && !pick.some((id) => UPGRADES[id].gear)) pick[2] = open.find((id) => UPGRADES[id].gear);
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

export function choose(id) {
  if (!progress.choices?.includes(id)) return false;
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
