import { PLAYER } from '../config.js';
import { combat } from './combat.js';
import { settings } from './settings.js';
import { game } from './state.js';

export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const turn = (from, to, time, dt) => from + wrap(to - from) * (1 - Math.exp(-dt / time));

/** The gun swings to the target by itself; without one it points where he walks. */
export function aimPlayer(dir, dt) {
  const { player } = game;
  const { target } = combat;
  if (settings.manualAim && game.mouseAngle !== null) player.heading = turn(player.heading, game.mouseAngle, PLAYER.aimTime, dt);
  else if (target) player.heading = turn(player.heading, Math.atan2(target.x - player.position.x, target.z - player.position.z), PLAYER.aimTime, dt);
  else if (dir.lengthSq() > 0) player.heading = turn(player.heading, Math.atan2(dir.x, dir.z), PLAYER.turnTime, dt);
}
