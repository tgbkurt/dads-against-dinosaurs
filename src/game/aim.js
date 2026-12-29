import { PLAYER } from '../config.js';
import { lead } from './dads.js';

export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const turn = (from, to, time, dt) => from + wrap(to - from) * (1 - Math.exp(-dt / time));

const SWING = 0.1; // the second dad takes this long to swing round to somebody else

/** He points where the player says; without a player he turns to his target, or looks where he walks. */
export function aimDad(d, dt, dir = d.input.move) {
  const { body, input, self: { aimAt: target } } = d;
  if (input.angle !== null) body.heading = turn(body.heading, input.angle, PLAYER.aimTime, dt);
  else if (target) body.heading = turn(body.heading, Math.atan2(target.x - body.position.x, target.z - body.position.z), d === lead ? PLAYER.aimTime : SWING, dt);
  else if (dir.lengthSq() > 0) body.heading = turn(body.heading, Math.atan2(dir.x, dir.z), PLAYER.turnTime, dt);
}
export const aimPlayer = (dir, dt) => aimDad(lead, dt, dir); // for the bots that play without a browser
