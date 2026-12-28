// Drives the second dad while no second player does. It only writes to his `input` (dads.js) and never moves
// him itself. Simple on purpose: stay beside the lead, get out of marked circles, help him up when he is down.
import { game } from './state.js';
import { combat, clearWalk, DINOS, enemies, guide, openGround } from './combat.js';

const KEEP = { side: 2.2, back: 0.7, close: 1.3, fight: 2.6 }; // metres: his place beside the lead, too close, free play in a fight
const mind = { facing: 0, side: 1, walking: false };

export function steerPartner(d, lead) {
  const { input } = d, { x, z } = d.body.position, { x: lx, z: lz } = lead.body.position;
  input.move.set(0, 0, 0);
  input.rush = 1;
  if (d.self.down || combat.won) return;
  const away = Math.hypot(lx - x, lz - z), helping = lead.self.down;

  // his place: beside the lead, a little behind; the other side if that one is blocked
  const { velocity } = lead.body;
  if (velocity.x ** 2 + velocity.z ** 2 > 1) mind.facing = Math.atan2(velocity.x, velocity.z);
  const sin = Math.sin(mind.facing), cos = Math.cos(mind.facing);
  const place = (side) => [lx + cos * side * KEEP.side - sin * KEEP.back, lz - sin * side * KEEP.side - cos * KEEP.back];
  let goal = [lx, lz], stop = 1;
  if (!helping) {
    const fits = [mind.side, -mind.side].find((s) => openGround(...place(s)) && clearWalk(lx, lz, ...place(s)));
    if (fits) { mind.side = fits; goal = place(fits); stop = 0.35; } else stop = 1.4; // narrow: walk behind him
    if (d.self.target && away < 5) stop = KEEP.fight;
  }
  const left = Math.hypot(goal[0] - x, goal[1] - z);
  mind.walking = left > (mind.walking ? stop : stop + 0.6);
  let mx = 0, mz = 0;
  if (mind.walking) {
    const next = clearWalk(x, z, ...goal) ? goal : guide(x, z) ?? goal;
    const len = Math.hypot(next[0] - x, next[1] - z) || 1, k = Math.min(1, left / 0.8);
    mx = ((next[0] - x) / len) * k; mz = ((next[1] - z) / len) * k;
    if (left > 4) input.rush = 1.3;
  }
  if (!helping && away < KEEP.close) { mx += (x - lx || 0.1) / (away || 1); mz += (z - lz) / (away || 1); }

  // out of whatever is about to hit; a dash if there is no time left
  let danger = false;
  for (const w of combat.warnings) {
    const dx = x - w.x, dz = z - w.z;
    let ox = dx, oz = dz;
    if (w.r) { if (Math.hypot(dx, dz) > w.r + 0.6) continue; } else {
      const s = Math.sin(w.angle), c = Math.cos(w.angle), ahead = dx * s + dz * c, off = dx * c - dz * s;
      if (ahead < -0.5 || ahead > w.len + 0.5 || Math.abs(off) > w.width + 0.6) continue;
      const side = off < 0 ? -1 : 1;
      ox = c * side; oz = -s * side;
    }
    const len = Math.hypot(ox, oz) || 1;
    mx = ox / len; mz = oz / len;
    danger = true;
    if (game.time > w.until - 0.35) input.press('dash');
  }

  let near = 0, crowd = 0, cx = 0, cz = 0;
  for (const e of enemies) {
    if (!e.active || e.state === 'die' || e.state === 'wait') continue;
    const dx = x - e.x, dz = z - e.z, dist = Math.hypot(dx, dz) || 0.1;
    if (dist < 6) near += DINOS[e.type].boss ? 4 : 1;
    if (dist < 2.2) { crowd++; cx += dx / dist; cz += dz / dist; }
  }
  if (near >= 4) input.press('ability');
  if (crowd >= 3 && !danger && !helping && away < 6) { // a step back from a pack
    mx += cx / crowd; mz += cz / crowd;
    if (d.self.hp < d.stats.maxHp * 0.35) input.press('dash');
  }
  input.move.set(mx, 0, mz);
  if (input.move.lengthSq() > 1) input.move.normalize();
}
