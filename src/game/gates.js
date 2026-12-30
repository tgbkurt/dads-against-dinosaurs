// Barricades that open when a flag goes up, roadblocks that differ from run to run, and the rewards in dead ends.
// The map lists them (map.gates and map.rewards in builder.js); scene/Gates.jsx draws them and keeps the physics in step.
import { MAP } from '../level/maps/index.js';
import { game } from './state.js';
import { nearestPlayer } from './dads.js';
import { drop, pickups, progress } from './progress.js';
import { count } from './meta.js';
import { combat, enemies, refreshGrid, say } from './combat.js';

export const gates = []; // the map's gate plus {open, openedAt}
export const rewards = []; // the map's reward plus {taken, progress 0-1, guarded}
const OPENING = 1.4; // seconds the models take to slide away
const TAKE = { radius: 1.9, seconds: 0.8 };

export function resetGates() {
  gates.length = rewards.length = 0;
  if (!MAP) return;
  const groups = {};
  for (const g of MAP.gates ?? []) if (g.group) (groups[g.group] ??= []).push(g.id);
  const shut = Object.values(groups).map((ids) => ids[Math.floor(Math.random() * ids.length)]); // one of each group
  for (const g of MAP.gates ?? []) gates.push({ ...g, open: g.group ? !shut.includes(g.id) : !g.opens, openedAt: -10 });
  for (const r of MAP.rewards ?? []) rewards.push({ ...r, taken: false, progress: 0, guarded: false });
}

/** 0 while closed, 1 once the way is free. */
export const openness = (gate) => (gate.open ? Math.min(1, (game.time - gate.openedAt) / OPENING) : 0);

export function updateGates() {
  let changed = false;
  for (const g of gates) {
    if (g.open || !g.opens || !game.flags[g.opens]?.raised) continue;
    g.open = changed = true;
    g.openedAt = game.time;
    combat.blasts.push({ x: g.x, z: g.z, r: 6, at: game.time, kind: 'call' });
  }
  if (!changed) return;
  refreshGrid();
  if (!combat.escape && MAP.zones.some((z) => !game.flags[z.id].raised)) say('Safe zone! A barricade has opened', 4);
}

/** Dead-end rewards: beat the guards, then stand at the crate for a moment. */
export function updateRewards(dt) {
  for (const r of rewards) {
    if (r.taken) continue;
    r.guarded = r.gang !== null && enemies.some((e) => e.active && e.state !== 'die' && e.gang === r.gang);
    const who = nearestPlayer(r.x, r.z);
    const near = !who.self.down && Math.hypot(who.body.position.x - r.x, who.body.position.z - r.z) < TAKE.radius;
    r.progress = near && !r.guarded ? r.progress + dt / TAKE.seconds : 0;
    if (r.progress < 1) continue;
    r.taken = true;
    count('stashes');
    who.build.rerolls++; // to whoever opened it
    who.build.banishes++;
    for (let i = 0; i < 6; i++) drop('cap', r.x, r.z, 4 + progress.level);
    drop('sandwich', r.x, r.z, 40);
    for (const p of pickups.slice(-7)) p.pull = 1;
    say('Stash found! One more reroll and banish', 3);
  }
}
