// The radio box: watches the game and picks one short line at a time. Lines never pause the game.
// Texts are from the "Cutscenes and dialogue" tab of the concept document.
import { DAD_NAME } from '../../config.js';
import { partner } from '../../game/dads.js';
import { tell } from '../../game/dialogue/say.js';
import { game } from '../../game/state.js';
import { combat } from '../../game/combat.js';
import { progress, stats } from '../../game/progress.js';
import { MAP } from '../../level/maps/index.js';

const OTHER = DAD_NAME === 'Alex' ? 'Murat' : 'Alex'; // the dad who stays in the minivan if the player is alone
const SECONDS = 3.6, GAP = 5;

// [who, line]; a dad on the field is not on the radio: alone, only the other dad's lines are used, and with both
// dads out there only Pops's (what those two say to each other is in game/dialogue)
const LINES = {
  start: [['Pops', 'Kids are asleep. Clock’s running.'], ['Alex', 'One hour. In and out.'], ['Murat', 'Technically, it has never been one hour.']],
  gang: [['Murat', 'Office workers. Twelve o’clock.'], ['Alex', 'They look like they need a break.']],
  wave: [['Pops', 'It’s squealing. They heard it.'], ['Alex', 'Loud thing’s on. Here they come.']],
  flag: [['Pops', 'That street’s asleep. Next one.'], ['Murat', 'Quiet. Actual quiet.']],
  escape: [['Pops', 'Everybody’s up! Back to the minivan, boys. Now.'], ['Alex', 'Engine’s running! Get in!'], ['Murat', 'The door is open. Technically, so is the milk.']],
  low: [['Pops', 'You’re limping, son. Find a flag and rest.'], ['Alex', 'Get to a flag. Rest your back.'], ['Murat', 'Technically, that is a lot of bites.']],
  weapon: [['Alex', 'That’s from my garage!'], ['Murat', 'Is that legal? Asking for me.']],
};
const BOSS = {
  gary: ['Gary', ['You are blocking a loading zone!', 'One moment. This is over the line.']],
  linda: ['Linda', ['You are in restricted airspace.', 'It’s PENDING!']],
  kevin: ['Kevin', ['All in favour of biting?', 'We’ll have to start the vote again!']],
  msrex: ['Ms. Rex', ['Extinct. Extinct. Extinct.', 'Kevin. The stamp.']],
};
// said by a dad when the zone first comes near: on the radio, or in a bubble when both are on the field
const PLACES = {
  'Community Centre Yard': [['Murat', 'Small footprints. Very small.'], ['Alex', 'And an empty sausage packet.']],
  'Kits Beach': [['Alex', 'Did something just take my picture?']],
  'Canada Place Point': [['Murat', 'They have delegates. And lanyards.']],
  'Granville Strip': [['Alex', 'All the neon says “Sleep is over”.']],
  'Robson Square': [['Murat', 'That’s a very long contract.']],
};

export function createRadio() {
  const used = {}, seen = new Set();
  let now = null, until = 0, quietUntil = 0, started = 0, raised = 0, low = false, gear = 0, message = '', bossAt = 0;

  const say = (who, text, urgent) => {
    if (!urgent && (game.time < quietUntil)) return false;
    now = { who, text };
    until = game.time + SECONDS;
    quietUntil = until + GAP;
    return true;
  };
  const pick = (key, list, urgent) => {
    const fit = list.filter(([who]) => who === 'Pops' || (!partner && who === OTHER));
    if (!fit.length) return false;
    const n = used[key] ?? 0;
    if (!say(...fit[n % fit.length], urgent)) return false;
    used[key] = n + 1;
    return true;
  };

  /** Called ten times a second; returns { who, text } or null. */
  return () => {
    if (combat.dead || combat.won) return null;
    if (!seen.has('start') && game.time > 1) { seen.add('start'); used.start = Math.floor(Math.random() * 2); pick('start', LINES.start, true); }

    const up = MAP.zones.filter((z) => game.flags[z.id].raised).length;
    if (up > raised) { raised = up; if (up < MAP.zones.length) pick('flag', LINES.flag, true); }
    if (combat.escape && !seen.has('escape')) { seen.add('escape'); used.escape = Math.floor(Math.random() * 2); pick('escape', LINES.escape, true); }
    if (combat.started.size > started) { started = combat.started.size; pick('wave', LINES.wave, true); }
    if (combat.message !== message) { message = combat.message; if (/gang/i.test(message)) pick('gang', LINES.gang); }

    const weak = combat.hp < stats.maxHp * 0.3;
    if (weak && !low) pick('low', LINES.low, true);
    if (weak || combat.hp > stats.maxHp * 0.6) low = weak;

    const weapons = ['sandals', 'grill', 'joke'].filter((id) => progress.owned[id]).length;
    if (weapons > gear) { gear = weapons; pick('weapon', LINES.weapon); }

    const { x, z } = game.player.position;
    for (const zone of MAP.zones) {
      if (seen.has(zone.id) || !PLACES[zone.name] || Math.hypot(x - zone.x, z - zone.z) > zone.r + 12) continue;
      if (partner ? tell(...PLACES[zone.name][0]) : pick(zone.id, PLACES[zone.name])) seen.add(zone.id);
    }

    const boss = combat.boss;
    if (boss?.active && boss.state === 'attack' && game.time > bossAt && BOSS[boss.type]) { // the boss talks as it winds up
      const [who, lines] = BOSS[boss.type], n = used.boss ?? 0;
      used.boss = n + 1;
      bossAt = game.time + 14;
      say(who, lines[n % lines.length], true);
    }
    return now && game.time < until ? now : null;
  };
}
