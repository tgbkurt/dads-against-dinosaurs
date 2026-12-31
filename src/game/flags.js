// Raising flags: it fills while you stand in the zone and slowly drains when you leave.
import { game } from './state.js';
import { distanceTo, players } from './dads.js';
import { combat, COMBAT, flow, STAND } from './combat.js';
import { resetGates, updateGates } from './gates.js';

// With dinosaurs around, the zone has to be held for much longer: a stand with surges (combat.js).
export const flagSeconds = (zone) => (!COMBAT ? 4 : zone.final ? STAND.final : STAND.seconds);

export function resetFlags(map) {
  game.flags = Object.fromEntries(map.zones.map((z) => [z.id, { progress: 0, raised: false, locked: z.final }]));
  resetGates();
}

export function updateFlags(map, dt) {
  if (game.paused) return;
  combat.slowed = null;
  const open = map.zones.every((q) => q.final || game.flags[q.id].raised);
  for (const zone of map.zones) {
    const state = game.flags[zone.id];
    state.locked = zone.final && !open;
    if (state.raised || state.locked) continue;
    const inside = players().some((d) => !d.self.down && distanceTo(d, zone.x, zone.z) < zone.r);
    // Filling stops while a dinosaur is inside (only slows with a few small ones at a later flag). Away from the zone it drains slowly, but only back to the last third
    // that was reached, and never to nothing.
    const full = flagSeconds(zone), share = inside ? flow(zone) : 0, rate = inside ? dt * share : -dt * 0.5;
    if (share > 0 && share < 1) combat.slowed = zone.id;
    state.best = Math.max(state.best ?? 0, state.progress);
    const floor = Math.max(Math.min(state.best, 2), Math.floor(state.best / (full / 3)) * (full / 3));
    state.progress = Math.min(full, Math.max(Math.min(floor, state.progress), state.progress + rate));
    state.raised = state.progress >= full;
    if (state.raised && COMBAT && !zone.final) { combat.rewardsDue++; combat.rewardZones.push(zone); }
  }
  updateGates();
}
