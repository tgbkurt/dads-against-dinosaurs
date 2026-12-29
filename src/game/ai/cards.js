// Which card the second dad takes at a level-up. He plays the reliable helper: first what makes his own gun
// better, one extra weapon early, health when he has fallen behind, and always towards an evolution.
import { UPGRADES } from '../progress.js';

// How much he likes a card; the second number is taken off for every level of it he has already.
const TASTE = {
  shells: [9, 0.9], hands: [8.5, 0.9], birds: [7.5, 1], dadbod: [7, 0.8], grill: [7, 0.7], sandals: [6.5, 0.7], joke: [6.5, 0.9],
  barrel: [5.5, 1.5], vision: [5, 1], coffee: [5, 1], sneakers: [4.5, 1.5],
  sparetire: [8.5, 0], ducttape: [7, 1], socks: [6.5, 1], weather: [4, 1], moustache: [5.5, 1],
};
const ROLES = { hank: ['grillmaster', 'handyman', 'coach'], jerry: ['icefisher', 'electrician', 'coach'] };

/** Three cards drawn at random, like the player gets; an evolution that is ready is always among them. */
function draw(open) {
  const left = [...open], three = open.filter((id) => UPGRADES[id].evolution).slice(0, 1);
  while (three.length < 3 && left.length) {
    const [id] = left.splice(Math.floor(Math.random() * left.length), 1);
    if (!three.includes(id)) three.push(id);
  }
  return three;
}

/** One of `open` (card ids). owned: {id: level}; kind: 'hank' (Alex) or 'jerry' (Murat). */
export function pickCard(open, owned, kind) {
  if (UPGRADES[open[0]]?.subclass) return ROLES[kind].find((id) => open.includes(id)) ?? open[0];
  open = draw(open);
  // cards an evolution of his is still waiting for
  const wanted = new Set();
  for (const { evolution, dad, needs = {} } of Object.values(UPGRADES)) {
    if (!evolution || (dad && dad !== kind)) continue;
    const missing = Object.entries(needs).filter(([id, level]) => (owned[id] ?? 0) < level);
    if (missing.length && missing.length < Object.keys(needs).length) for (const [id] of missing) wanted.add(id); // half of it is there
  }
  const armed = Object.keys(owned).some((id) => UPGRADES[id].gear);
  let best = open[0], most = -Infinity;
  for (const id of open) {
    const [like, less] = TASTE[id] ?? [3, 1], { evolution, gear } = UPGRADES[id];
    const score = evolution ? 100 : like - less * (owned[id] ?? 0) + (wanted.has(id) ? 3 : 0) + (gear && !armed ? 3 : 0) + Math.random() * 1.5; // a little luck: not the same dad every time
    if (score > most) { most = score; best = id; }
  }
  return best;
}
