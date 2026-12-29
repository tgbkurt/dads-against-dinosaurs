// What the two dads say to each other. The game reports what happens with `say`, this file picks the line and
// decides whose turn it is, and the HUD shows `current()`. Lines never pause the game.
//
//   say('special', { speaker: dad.name })           'Alex' or 'Murat'; left out: any dad who has a line and is on his feet
//   say('boss_arrive', { boss: combat.boss.type })
//   say('quiet')                                    call it for as long as no enemy is near, see QUIET
//
// It returns true if the line is shown or waiting. Calling it too often does no harm: WAIT holds it back.
import { game } from '../state.js';
import { dads } from '../dads.js';
import { exchanges, lines } from './lines.json';

// who goes first when several want to talk; the first three also cut off whoever is talking
const ORDER = [['warn_attack'], ['down', 'partner_down'], ['kevin_vote'], ['reviving', 'revived'], ['boss_arrive'], ['flag_wave']];
const CUTS = 3;
// seconds before the same trigger is heard again (for each speaker, or each boss)
const WAIT = {
  warn_attack: 20, kevin_vote: 9, down: 4, partner_down: 4, reviving: 8, revived: 4, boss_arrive: Infinity, flag_wave: 20,
  special: 35, small_wave: 25, pick_card: 35, gang_ahead: 30, stay_close: 40, quiet: 90, pops_partner_down: 20, pops_boss_flag: 25, pops_finale: Infinity,
};
const SHARED = ['warn_attack', 'flag_wave', 'special', 'small_wave', 'pick_card', 'gang_ahead']; // one wait for both dads
const QUIET = 20; // seconds without an enemy or a word before small talk
const PATIENCE = { down: 6, partner_down: 6, reviving: 4, revived: 6, boss_arrive: 8, pops_finale: 8, kevin_vote: 1.5 }; // seconds a line waits for its turn before it is old news; 3 for the others
const PAUSE = 0.25; // between two bubbles
const BREATH = 4; // seconds of silence before a line of the lowest rank, so that the two don't chatter all the time
const seconds = (text) => 1.3 + text.length * 0.05;

const rank = (trigger) => { const i = ORDER.findIndex((group) => group.includes(trigger)); return i < 0 ? ORDER.length : i; };
const bossId = (type) => (type === 'msrex' ? 'rex' : type);
const standing = (name) => { const dad = dads.find((d) => d.name === name); return Boolean(dad) && !dad.self.down; };
const isDad = (name) => name === 'Alex' || name === 'Murat';

// The radio is separate: Pops can talk while a bubble is up.
const channels = { bubble: { now: null, queue: [] }, radio: { now: null, queue: [] } };
const heard = {}, used = {}; // when a trigger may be heard again; how often each line was said
const quiet = { since: 0, at: -10 };
let spoke = -10, last = null; // when the last bubble ended; the id of the last line

/** One of the lines that were said least, but not the one just heard. */
function choose(list) {
  const fresh = list.filter((l) => l.id !== last), least = Math.min(...fresh.map((l) => used[l.id] ?? 0));
  const fit = fresh.filter((l) => (used[l.id] ?? 0) === least);
  return fit[Math.floor(Math.random() * fit.length)] ?? list[0];
}

function add(trigger, script, channel = 'bubble') {
  const c = channels[channel], entry = { trigger, rank: rank(trigger), script, step: 0, until: 0, expires: game.time + (PATIENCE[trigger] ?? 3) };
  if (c.now && entry.rank < c.now.rank && entry.rank < CUTS) {
    if (c.now.trigger === 'boss_arrive' && !trigger.includes('down')) c.queue.push(Object.assign(c.now, { expires: game.time + PATIENCE.boss_arrive })); // goes on afterwards
    c.now = null;
  }
  c.queue.push(entry);
  c.queue.sort((a, b) => a.rank - b.rank); // stable: first come, first served within a rank
}

export function say(trigger, { speaker, boss } = {}) {
  if (trigger === 'quiet') {
    if (game.time - quiet.at > 1) quiet.since = game.time; // the calls had stopped: an enemy was near
    quiet.at = game.time;
    if (game.time - Math.max(quiet.since, spoke) < QUIET || channels.bubble.now) return false;
  }
  const key = `${trigger} ${bossId(boss) ?? (SHARED.includes(trigger) ? '' : speaker ?? '')}`;
  if (game.time < (heard[key] ?? 0)) return false;

  let entry = choose(exchanges.filter((e) => e.trigger === trigger && (!e.boss || e.boss === bossId(boss))
    && e.lines.every((l) => !isDad(l.speaker) || standing(l.speaker))));
  let script = entry?.lines;
  if (!entry) {
    entry = choose(lines.filter((l) => l.trigger === trigger
      && (speaker ? l.speaker === speaker : !isDad(l.speaker) || standing(l.speaker))));
    script = [entry];
  }
  if (!entry) return false;
  heard[key] = game.time + (WAIT[trigger] ?? 0);
  used[entry.id] = (used[entry.id] ?? 0) + 1;
  last = entry.id;
  add(trigger, script, entry.channel);
  return true;
}

/** A line that isn't in lines.json, said with the lowest priority. */
export function tell(speaker, text) {
  if (!standing(speaker)) return false;
  add('tell', [{ speaker, text }]);
  return true;
}

/** The line to show now, {speaker, text} (the radio: {who, text}), or null. channel: 'bubble' or 'radio'. */
export function current(channel = 'bubble') {
  const c = channels[channel];
  if (c.now && game.time >= c.now.until) {
    if (channel === 'bubble') spoke = game.time;
    if (game.time < c.now.until + PAUSE) return null;
    c.now.step++;
    if (c.now.step < c.now.script.length) c.now.until = game.time + seconds(c.now.script[c.now.step].text);
    else c.now = null;
  }
  if (!c.now) {
    c.queue = c.queue.filter((e) => game.time < e.expires);
    const next = c.queue[0];
    if (!next || (channel === 'bubble' && next.rank === ORDER.length && game.time < spoke + BREATH)) return null;
    c.now = c.queue.shift();
    c.now.until = game.time + seconds(c.now.script[c.now.step].text);
  }
  const line = c.now?.script[c.now.step] ?? null;
  return line && channel === 'radio' ? { who: line.speaker, text: line.text } : line;
}
