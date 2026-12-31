// Checks what stays between runs (points, The Garage, goals) without a browser.  Usage: npm run test:meta
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

// A small stand-in for the browser's cookie jar. DAMAGED: a broken save must not stop the game.
let jar = '';
globalThis.document = { get cookie() { return jar; }, set cookie(text) { jar = text.split(';')[0]; } };
globalThis.window = { location: { search: '?map=downtown&dad=alex' } };
const root = fileURLToPath(new URL('..', import.meta.url));
const open = () => createServer({ root, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };
/** Every call is a fresh page: modules start again, the cookie stays. */
async function page() {
  const server = await open();
  const m = await server.ssrLoadModule('/src/game/meta.js');
  const p = await server.ssrLoadModule('/src/game/progress.js');
  return { m, p, close: () => server.close() };
}
const run = { won: true, map: 'downtown', kills: 305, flags: 5, jobs: 2, stashes: 1 };

// Safari can drop the cookie after a week: the copy in localStorage stands in; the newer of the two wins.
{
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const load = async () => { const q = await page(); const points = q.m.meta.points; await q.close(); return points; };
  const cookie = (save) => { jar = `dad_save=${encodeURIComponent(JSON.stringify(save))}`; };
  cookie({ points: 40 });
  check('an old save, cookie only, still loads', (await load()) === 40);
  const q = await page();
  q.m.finish(run);
  const { points } = q.m.meta;
  await q.close();
  check('a save goes to both', JSON.parse(store.get('dad_save')).points === points && jar.includes(`${points}`));
  jar = '';
  check('without the cookie the copy loads', (await load()) === points);
  cookie({ points: 7, at: Date.now() + 1000 });
  check('a newer cookie beats an older copy', (await load()) === 7);
  cookie({ points: 7 });
  check('a newer copy beats an older cookie', (await load()) === points);
  jar = 'dad_save=%7Bbroken';
  check('a damaged cookie falls back to the copy', (await load()) === points);
  delete globalThis.localStorage;
  jar = '';
}

let { m, p, close } = await page();
p.resetProgress();
const plain = { ...p.stats }, start = { rerolls: p.progress.rerolls, banishes: p.progress.banishes };
check('every goal unlocks a card that exists', Object.values(m.GOALS).every((g) => p.UPGRADES[g.unlocks] && g.of in m.meta.counts));
check('every upgrade can be reached', Object.values(m.TREE).every((t) => t.branch in m.BRANCHES && Object.entries(t.needs ?? {}).every(([q, n]) => n <= m.TREE[q].max)));
const cards = Object.values(m.GOALS).map((g) => g.unlocks);
const offered = () => { const seen = new Set(); for (let i = 0; i < 400; i++) { p.resetProgress(); p.progress.xp = 99; p.checkLevel(); p.progress.choices.forEach((q) => seen.add(q)); } return cards.filter((q) => seen.has(q)); };
check('locked cards are never offered', offered().length === 0, offered().join(' '));
check('nothing to buy without points', !Object.keys(m.TREE).some(m.buy));
m.finish(run);
const { total, lines } = m.meta.earned;
check('a run gives points', total === 30 + 25 + 10 + 5 + 25 && m.meta.points === total, JSON.stringify(lines));
m.finish(run);
check('a run counts once', m.meta.points === total);
check('the first escape reaches its goal', m.reached('home') && m.meta.fresh.includes('home') && !m.reached('tour'));
check('its card comes up, the others do not', offered().join() === 'sparetire', offered().join(' '));
check('a later branch needs the earlier one', !m.canBuy('speed') && m.buy('damage') && m.canBuy('speed'));
await close();

({ m, p, close } = await page());
check('everything is there after a reload', m.meta.points === total - 20 && m.level('damage') === 1 && m.reached('home') && !m.meta.earned && !m.meta.fresh.length, jar.length + ' characters');
p.resetProgress();
check('the upgrade works in the next run', Math.abs(p.stats.damage / plain.damage - 1.05) < 1e-9);
m.refund();
check('refund gives every point back', m.meta.points === total && m.level('damage') === 0);
m.meta.points = 1e5;
for (let i = 0; i < 60; i++) Object.keys(m.TREE).forEach(m.buy);
const spent = 1e5 - m.meta.points;
check('all levels can be bought, none above its limit', Object.keys(m.TREE).every((id) => m.level(id) === m.TREE[id].max && m.price(id) === null), `${spent} points, about ${Math.round(spent / total)} good runs`);
p.resetProgress();
check('rerolls and banishes start higher', p.progress.rerolls === start.rerolls + 2 && p.progress.banishes === start.banishes + 2);
for (const map of ['gastown', 'granville', 'stanley']) { m.meta.earned = null; m.finish({ ...run, map }); }
check('the newer maps are not part of the road trip', !m.reached('tour'));
for (const map of ['trout-lake', 'kitsilano', 'kitsilano', 'chinatown']) { m.meta.earned = null; m.finish({ ...run, map }); }
check('all four maps are needed, each counts once', m.reached('tour') && m.meta.maps.length === 7);
m.count('kills', 1000); m.count('jobs', 5); m.count('stashes', 3); m.count('bursts', 25);
check('all cards unlock in the end', offered().length === cards.length, offered().join(' '));
check('the save fits in a cookie', jar.length < 3500, jar.length);
await close();

jar = 'dad_save=%7Bbroken';
({ m, p, close } = await page());
p.resetProgress();
check('a damaged save starts fresh', m.meta.points === 0 && p.stats.damage === plain.damage);
await close();
process.exit(failed ? 1 : 0);
