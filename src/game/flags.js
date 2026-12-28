// Raising flags: it fills while you stand in the zone and slowly drains when you leave.
import { game } from './state.js';
import { combat, COMBAT, contested } from './combat.js';
import { resetGates, updateGates } from './gates.js';

// With dinosaurs around, the zone has to be held for longer.
export const FLAG_SECONDS = COMBAT ? 10 : 4;

export function resetFlags(map) {
  game.flags = Object.fromEntries(map.zones.map((z) => [z.id, { progress: 0, raised: false, locked: z.final }]));
  resetGates();
}

export function updateFlags(map, dt) {
  if (game.paused) return;
  const { x, z } = game.player.position;
  const open = map.zones.every((q) => q.final || game.flags[q.id].raised);
  for (const zone of map.zones) {
    const state = game.flags[zone.id];
    state.locked = zone.final && !open;
    if (state.raised || state.locked) continue;
    const inside = !combat.down && Math.hypot(x - zone.x, z - zone.z) < zone.r;
    // filling stops while a dinosaur is inside; it slowly drains after leaving the zone
    const rate = inside ? (contested(zone) ? 0 : dt) : -dt * 0.5;
    state.progress = Math.min(FLAG_SECONDS, Math.max(0, state.progress + rate));
    state.raised = state.progress >= FLAG_SECONDS;
  }
  updateGates();
}
