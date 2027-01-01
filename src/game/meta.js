// What stays between runs: Dad Points, The Garage (permanent upgrades) and the goals that unlock cards.
// Saved in a cookie, because the start script may pick another port and cookies ignore the port, and copied to
// localStorage, because Safari can delete a cookie set by a script after seven days.
const KEY = 'dad_save';

export const meta = {
  points: 0,
  tree: {}, // level per upgrade
  counts: { home: 0, kills: 0, jobs: 0, stashes: 0, bursts: 0, tour: 0 }, // over all runs
  maps: [], // maps he escaped from
  done: [], // goals reached
  fresh: [], // goals reached in this run
  earned: null, // once a run is over: {total, lines: [[text, points], ...]}
  // fastest wins: 'map.mode' to 'seconds-flag-flag-...' (mode: alone, partner, coop; flags in the map's order)
  best: {},
  record: null, // after a win: {time, flags, best, bestFlags, behind, isNew}; best is the one before this run
};

export const BRANCHES = { body: 'The Dad', gun: 'The Gun', gear: 'The Garage Shelf' };

// `needs`: levels of other upgrades that have to be there first. `cost`: one price per level.
export const TREE = {
  health: { name: 'Second Helping', text: '+8 max health', branch: 'body', cost: [20, 40, 70, 110, 160], apply: (s) => { s.maxHp += 8; } },
  recovery: { name: 'Afternoon Nap', text: 'Recover health a little faster', branch: 'body', needs: { health: 1 }, cost: [40, 80, 140], apply: (s) => { s.regen += 1; } },
  armor: { name: 'Thick Skin', text: 'Take 5% less damage', branch: 'body', needs: { health: 3 }, cost: [70, 130, 200], apply: (s) => { s.armor *= 0.95; } },
  damage: { name: 'Clean Barrel', text: '+5% damage', branch: 'gun', cost: [20, 40, 70, 110, 160], apply: (s) => { s.damage *= 1.05; } },
  speed: { name: 'Range Practice', text: 'Shoot 4% faster', branch: 'gun', needs: { damage: 1 }, cost: [40, 80, 130, 190], apply: (s) => { s.interval *= 0.96; } },
  reach: { name: 'Reading Glasses', text: '+5% range', branch: 'gun', needs: { damage: 2 }, cost: [50, 100, 160], apply: (s) => { s.range *= 1.05; } },
  magnet: { name: 'Magnet on a String', text: 'Collect caps from 20% further away', branch: 'gear', cost: [20, 50, 90], apply: (s) => { s.magnet *= 1.2; } },
  legs: { name: 'Morning Jog', text: 'Run 3% faster', branch: 'gear', needs: { magnet: 1 }, cost: [50, 100, 160], apply: (s) => { s.speed *= 1.03; } },
  rerolls: { name: 'Change of Mind', text: 'Start with one more reroll', branch: 'gear', needs: { magnet: 1 }, cost: [60, 120], apply: (s, p) => { p.rerolls += 1; } },
  banishes: { name: 'Not in My House', text: 'Start with one more banish', branch: 'gear', needs: { rerolls: 1 }, cost: [80, 150], apply: (s, p) => { p.banishes += 1; } },
};
for (const node of Object.values(TREE)) node.max = node.cost.length;

// `count` of what `of` counts in meta.counts; `unlocks` is a card in progress.js that comes up from then on.
export const GOALS = {
  home: { name: 'Home in One Piece', text: 'Escape in the minivan', of: 'home', count: 1, unlocks: 'sparetire' },
  crowd: { name: 'Pest Control', text: 'Knock out 1,000 dinos', of: 'kills', count: 1000, unlocks: 'ducttape' },
  chores: { name: 'Honey-Do List', text: 'Finish 5 side jobs', of: 'jobs', count: 5, unlocks: 'coupons' },
  treasure: { name: 'Yard Sale', text: 'Open 3 guarded stashes', of: 'stashes', count: 3, unlocks: 'socks' },
  chemistry: { name: 'Garage Chemistry', text: 'Set off 25 steam, ice or electric bursts', of: 'bursts', count: 25, unlocks: 'weather' },
  tour: { name: 'Family Road Trip', text: 'Escape from Trout Lake, Kitsilano, Chinatown and Downtown', of: 'tour', count: 4, unlocks: 'moustache' },
};
const TOUR = ['trout-lake', 'kitsilano', 'chinatown', 'downtown']; // the maps the road trip is about
const TRIALS = ['trout-lake-big']; // test maps: a win pays Dad Points, but is no escape for the goals
const lockedBy = Object.fromEntries(Object.entries(GOALS).map(([id, g]) => [g.unlocks, id]));

const whole = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
const read = (get) => { try { return JSON.parse(get()) ?? null; } catch { return null; } }; // none, or damaged
function load() {
  try {
    const cookie = read(() => decodeURIComponent(document.cookie.split('; ').find((c) => c.startsWith(`${KEY}=`)).slice(KEY.length + 1)));
    const copy = read(() => localStorage.getItem(KEY));
    const saved = copy && (!cookie || (copy.at ?? 0) > (cookie.at ?? 0)) ? copy : cookie; // the newer one
    if (!saved) return;
    meta.points = whole(saved.points);
    for (const id in TREE) if (whole(saved.tree?.[id])) meta.tree[id] = Math.min(TREE[id].max, whole(saved.tree[id]));
    for (const id in meta.counts) meta.counts[id] = whole(saved.counts?.[id]);
    if (Array.isArray(saved.maps)) meta.maps = saved.maps.filter((m) => typeof m === 'string');
    if (Array.isArray(saved.done)) meta.done = saved.done.filter((id) => GOALS[id]);
    for (const [k, v] of Object.entries(saved.best ?? {})) if (/^\d+(-\d+)*$/.test(v)) meta.best[k] = v;
  } catch { /* a damaged save: start fresh */ }
}
function save() {
  const { points, tree, counts, maps, done, best } = meta;
  const text = JSON.stringify({ points, tree, counts, maps, done, best, at: Date.now() });
  try { document.cookie = `${KEY}=${encodeURIComponent(text)}; max-age=34560000; path=/; samesite=strict`; } catch { /* it still counts for this page */ }
  try { localStorage.setItem(KEY, text); } catch { /* the cookie has it */ }
}
load();

// ---- The Garage ----
export const level = (id) => meta.tree[id] ?? 0;
/** What the next level costs; null when it is full. */
export const price = (id) => TREE[id].cost[level(id)] ?? null;
export const canBuy = (id) => price(id) !== null && meta.points >= price(id)
  && Object.entries(TREE[id].needs ?? {}).every(([q, n]) => level(q) >= n);

export function buy(id) {
  if (!canBuy(id)) return false;
  meta.points -= price(id);
  meta.tree[id] = level(id) + 1;
  save();
  return true;
}

/** Gives back every point spent. */
export function refund() {
  for (const id in meta.tree) meta.points += TREE[id].cost.slice(0, level(id)).reduce((a, b) => a + b, 0);
  meta.tree = {};
  save();
}

/** Puts the bought upgrades on a new run. */
export function applyTree(stats, progress) {
  for (const id in meta.tree) for (let i = 0; i < level(id); i++) TREE[id].apply(stats, progress);
}

/** The cheapest upgrade that can be bought next: {id, name, cost, missing}; missing is 0 if he can afford it. */
export function nextUpgrade() {
  const open = Object.keys(TREE).filter((id) => price(id) !== null && Object.entries(TREE[id].needs ?? {}).every(([q, n]) => level(q) >= n));
  if (!open.length) return null;
  const id = open.reduce((a, b) => (price(b) < price(a) ? b : a));
  return { id, name: TREE[id].name, cost: price(id), missing: Math.max(0, price(id) - meta.points) };
}

// ---- best times ----
/** The fastest win on a map in one mode: {time, flags} in whole seconds, or null. */
export function bestTime(map, mode) {
  const saved = meta.best[`${map}.${mode}`];
  if (!saved) return null;
  const [time, ...flags] = saved.split('-').map(Number);
  return { time, flags };
}
function record(map, mode, seconds, flagTimes) {
  const before = bestTime(map, mode), time = Math.round(seconds), flags = flagTimes.map((t) => Math.round(t));
  const isNew = !before || time < before.time;
  if (isNew) meta.best[`${map}.${mode}`] = [time, ...flags].join('-');
  meta.record = { time, flags, best: before?.time ?? null, bestFlags: before?.flags ?? null, behind: before ? Math.max(0, time - before.time) : 0, isNew };
}

// ---- goals ----
export const reached = (id) => meta.done.includes(id);
export const goalProgress = (id) => (reached(id) ? GOALS[id].count : Math.min(GOALS[id].count, meta.counts[GOALS[id].of]));
/** False while a card still waits for its goal. */
export const unlocked = (card) => !lockedBy[card] || reached(lockedBy[card]);

export function count(what, n = 1) {
  meta.counts[what] += n;
  let news = false;
  for (const id in GOALS) {
    if (GOALS[id].of !== what || reached(id) || meta.counts[what] < GOALS[id].count) continue;
    meta.done.push(id);
    meta.fresh.push(id);
    news = true;
  }
  if (news || (what !== 'kills' && what !== 'bursts')) save(); // those two come by the hundred and are saved with the next one
}

/** A run is over: turns it into Dad Points, once. */
export function finish({ won, map, kills, flags, jobs, stashes, time, flagTimes = [], mode = 'alone' }) {
  if (meta.earned) return;
  if (won) {
    if (time !== undefined) record(map, mode, time, flagTimes);
    if (!TRIALS.includes(map)) {
      if (!meta.maps.includes(map)) { meta.maps.push(map); if (TOUR.includes(map)) count('tour'); }
      count('home');
    }
  }
  const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const lines = [[some(kills, 'dino'), Math.floor(kills / 10)], [some(flags, 'flag'), flags * 5], [some(jobs, 'side job'), jobs * 5], [some(stashes, 'stash', 'stashes'), stashes * 5], ['Made it home', won ? 25 : 0]].filter(([, n]) => n > 0);
  meta.earned = { lines, total: lines.reduce((sum, [, n]) => sum + n, 0) };
  meta.points += meta.earned.total;
  save();
}
