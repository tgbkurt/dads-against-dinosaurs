import { PLAYER } from '../config.js';
import { lead } from './dads.js';

export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const turn = (from, to, time, dt) => from + wrap(to - from) * (1 - Math.exp(-dt / time));

/** The gun swings to the target by itself; without one it points where he walks. */
export function aimDad({ body, input, self }, dt, dir = input.move) {
  const { target } = self;
  if (input.angle !== null) body.heading = turn(body.heading, input.angle, PLAYER.aimTime, dt);
  else if (target) body.heading = turn(body.heading, Math.atan2(target.x - body.position.x, target.z - body.position.z), PLAYER.aimTime, dt);
  else if (dir.lengthSq() > 0) body.heading = turn(body.heading, Math.atan2(dir.x, dir.z), PLAYER.turnTime, dt);
}
export const aimPlayer = (dir, dt) => aimDad(lead, dt, dir); // for the bots that play without a browser
