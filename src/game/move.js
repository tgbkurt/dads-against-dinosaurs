// Walks both dads: input -> speed -> physics, at a fixed 60 Hz, interpolated to the drawn frame.
import { PLAYER } from '../config.js';
import { aimDad } from './aim.js';
import { combat, openSpot } from './combat.js';
import { coop, dads, distanceTo, lead, partner } from './dads.js';
import { tether } from './coop.js';
import { steerPartner } from './partner.js';
import { placeWalker, readFeet, STEP, stepWalker, stepWorld } from './physics.js';
import { DASH, updateDash } from './skills.js';
import { footing } from './world.js';
import { WAVES } from './waves.js';

export const LEASH = { far: 20, lag: 11, patience: 4 }; // metres and seconds before the partner is brought back
let behind = 0, accumulator = 0;

/** The dads never lose each other: a spot next to the lead if the partner is too far away or stuck, else null. */
export function leash(dt) {
  if (!partner) return null;
  const { warp } = partner.input; // whoever drives him may ask for it, and a joining player does
  if (warp) { partner.input.warp = null; behind = 0; return openSpot(warp.x, warp.z); }
  // two players are kept together by the screen (coop.js); in the wave mode he holds a side of his own
  if (coop.on || WAVES || partner.self.down || lead.self.down) { behind = 0; return null; }
  const { x, z } = partner.body.position, away = distanceTo(lead, x, z);
  behind = away > LEASH.lag ? behind + dt : 0;
  if (away < LEASH.far && behind < LEASH.patience) return null;
  behind = 0;
  const { position, heading } = lead.body;
  return openSpot(position.x - Math.sin(heading) * 2, position.z - Math.cos(heading) * 2);
}

export function placeDads() {
  dads.forEach((d, i) => {
    readFeet(d.walk.current, i);
    d.walk.previous.copy(d.walk.current);
    d.body.position.copy(d.walk.current);
  });
}

function push(d) {
  const { input, body, skills, stats, walk } = d;
  if (skills.dashLeft > 0) {
    skills.dashLeft -= STEP;
    const v = skills.dashLeft > 0 ? DASH.speed : PLAYER.speed; // comes out of it at running speed
    body.velocity.set(skills.dashX * v, 0, skills.dashZ * v);
    return;
  }
  const k = 1 - Math.exp(-STEP / PLAYER.accelTime), pace = PLAYER.speed * stats.speed * input.rush * footing(walk.current.x, walk.current.z);
  body.velocity.x += (input.move.x * pace - body.velocity.x) * k;
  body.velocity.z += (input.move.z * pace - body.velocity.z) * k;
}

/** One frame. The lead's input has been read already. */
export function moveDads(dt) {
  if (partner) {
    if (!coop.on) steerPartner(partner, lead, dt);
    const spot = leash(dt);
    if (spot) { placeWalker(1, ...spot); readFeet(partner.walk.current, 1); partner.walk.previous.copy(partner.walk.current); }
  }
  for (const d of dads) {
    if (d.self.down || combat.dead) d.input.move.set(0, 0, 0);
    updateDash(d);
  }
  accumulator += dt;
  while (accumulator >= STEP) {
    dads.forEach((d, i) => {
      push(d);
      if (coop.on) tether(d, dads[1 - i]);
      d.walk.previous.copy(d.walk.current);
      stepWalker(i, d.body.velocity);
    });
    stepWorld();
    dads.forEach((d, i) => readFeet(d.walk.current, i));
    accumulator -= STEP;
  }
  for (const d of dads) {
    d.body.position.lerpVectors(d.walk.previous, d.walk.current, accumulator / STEP);
    if (!d.self.down) aimDad(d, dt);
  }
}
