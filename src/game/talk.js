// Tells dialogue/say.js what is happening, by watching the fight once per frame. Which line is said, and
// when it is too soon for another one, is decided there.
import { game } from './state.js';
import { MAP } from '../level/maps/index.js';
import { combat, DINOS, enemies, field, index, MAP_END } from './combat.js';
import { dads, distanceTo, lead, partner } from './dads.js';
import { say } from './dialogue/say.js';

const NEAR = 16; // no enemy within this many metres: a quiet moment
const seen = { waves: 0, boss: null, packAt: 0, open: false, looked: 0 };
const was = dads.map(() => ({ down: false, helped: false, upAt: -10, abilityAt: -10, cards: 0, role: null }));

export function updateTalk() {
  if (!partner || combat.dead || combat.won) return;
  dads.forEach((d, i) => {
    const w = was[i], { self, skills, build, name } = d, other = dads[1 - i].name;
    if (self.down && !w.down) {
      say('down', { speaker: name });
      say('partner_down', { speaker: other });
      if (d === partner) say('pops_partner_down');
    }
    const helped = self.down && self.revive > 0;
    if (helped && !w.helped) say('reviving', { speaker: other });
    if (self.upAt !== w.upAt) say('revived', { speaker: name });
    if (skills.abilityAt !== w.abilityAt) say('special', { speaker: name });
    const cards = Object.values(build.owned).reduce((a, b) => a + b, 0);
    if (build.subclass !== w.role) say('pick_role', { speaker: name });
    else if (cards > w.cards) say('pick_card', { speaker: name });
    Object.assign(w, { down: self.down, helped, upAt: self.upAt, abilityAt: skills.abilityAt, cards, role: build.subclass });
  });

  if (combat.started.size > seen.waves) { seen.waves = combat.started.size; say('flag_wave'); }
  if (combat.boss !== seen.boss) { seen.boss = combat.boss; say('boss_arrive', { boss: combat.boss.type }); }
  if (combat.packAt !== seen.packAt) { seen.packAt = combat.packAt; if (!combat.escape) say('small_wave'); }
  const open = !!MAP_END && !game.flags[MAP_END.id].locked;
  if (open && !seen.open) say('pops_boss_flag');
  seen.open = open;
  const { boss } = combat; // Ms. Rex is beaten and the very last flag starts to rise
  if (MAP.id === 'downtown' && boss && (!boss.active || boss.state === 'die') && game.flags[MAP_END.id].progress > 0) say('pops_finale');
  if (boss?.state === 'vote') say('kevin_vote'); // silent until dialogue/lines.json has such a line
  if (combat.warnings.some((w) => w.len) || (combat.boss?.active && combat.boss.state === 'attack')) say('warn_attack');

  if (game.time - seen.looked < 0.4 && game.time >= seen.looked) return; // the rest is not urgent
  seen.looked = game.time;
  const { x, z } = lead.body.position;
  if (!partner.self.down && !lead.self.down && distanceTo(partner, x, z) > 9) say('stay_close', { speaker: partner.name });
  let near = false, gang = false;
  for (const e of enemies) {
    if (!e.active || e.state === 'die' || e.gang === 'boss') continue;
    const dist = Math.hypot(e.x - x, e.z - z);
    if (dist < NEAR) near = true;
    if (e.state === 'wait' && !DINOS[e.type].boss && dist < 26) { const steps = field[index(e.x, e.z)]; gang ||= steps >= 0 && steps < 34; }
  }
  if (gang) say('gang_ahead');
  if (!near && !gang && !combat.queue.length) say('quiet');
}
