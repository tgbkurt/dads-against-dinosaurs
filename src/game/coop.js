// Two players on one screen. The second one takes over the partner, whom the computer plays otherwise.
// The camera stays as it is (no zoom, no turn) and looks between the two, so they cannot walk further apart
// than the screen holds. Who holds which gamepad is in pad.js.
import { CAMERA } from '../config.js';
import { coop, lead, partner } from './dads.js';
import { autoPickTurn } from './progress.js';

// Metres the two may be apart, across and up the screen (worked out for 16:9; narrower screens hold less across).
export const APART = { across: 28, up: 15 };
const yaw = (CAMERA.yawDeg * Math.PI) / 180;
const RIGHT = [Math.cos(yaw), -Math.sin(yaw)], UP = [-Math.sin(yaw), -Math.cos(yaw)];

export function joinCoop() {
  if (!partner || coop.on) return false;
  coop.on = true;
  const { input } = partner;
  Object.assign(input, { rush: 1, angle: null, prefer: null });
  input.move.set(0, 0, 0);
  const { x, z } = lead.body.position;
  const far = Math.hypot(partner.body.position.x - x, partner.body.position.z - z);
  if (far > 6) input.warp = { x: x + 1.5, z: z + 0.5 };
  globalThis.window?.dispatchEvent?.(new Event('dad:coop'));
  return true;
}

export function leaveCoop() {
  if (!coop.on) return false;
  coop.on = false;
  Object.assign(partner.input, { angle: null, rush: 1, prefer: null, warp: null });
  partner.input.move.set(0, 0, 0);
  autoPickTurn(); // cards that were waiting for him are picked for him
  globalThis.window?.dispatchEvent?.(new Event('dad:coop'));
  return true;
}

/** Called for each dad on every physics step: takes away the part of his walk that would carry him off the screen. */
export function tether(d, other) {
  const aspect = globalThis.window?.innerWidth ? window.innerWidth / window.innerHeight : 16 / 9;
  const limits = [[RIGHT, APART.across * Math.min(1, aspect / (16 / 9))], [UP, APART.up]];
  const { position, velocity } = d.body;
  for (const [[ax, az], limit] of limits) {
    const apart = (position.x - other.body.position.x) * ax + (position.z - other.body.position.z) * az;
    const going = velocity.x * ax + velocity.z * az;
    if (Math.abs(apart) < limit || going * apart <= 0) continue;
    velocity.x -= going * ax;
    velocity.z -= going * az;
  }
}
