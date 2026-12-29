// Checks the card rules (reroll, banish, lock) without a browser.  Usage: npm run test:cards
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

globalThis.window = { location: { search: '?map=kitsilano&dad=alex' } };
// the same draws every run, so that a failure can be looked at again (SEED=n for others)
let seed = Number(process.env.SEED ?? 1);
Math.random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const p = await server.ssrLoadModule('/src/game/progress.js');
const { progress, UPGRADES } = p;
const { game } = await server.ssrLoadModule('/src/game/state.js');
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };
const level = () => { progress.xp = p.xpNeed(progress.level); p.checkLevel(); };
const bad = { role: 0, repeat: 0, same: 0, lost: 0, back: 0, over: 0, stuck: 0 };
for (let run = 0; run < 3000; run++) {
  p.resetProgress();
  for (let n = 0; n < 60; n++) {
    level();
    if (!progress.choices) break;
    if (progress.level === p.SUBCLASS_LEVEL) { // three roles that cannot be steered, and the locked card waits
      const roles = [...progress.choices], kept = progress.locked;
      if (roles.length !== 3 || !roles.every((q) => UPGRADES[q].subclass) || p.reroll() || p.banish(roles[0]) || p.lock(roles[0])) bad.role++;
      const pick = roles[run % 3];
      const chosen = p.choose(pick);
      // a role may fill up the locked card with what it gives: then the lock is let go
      const full = !!kept && (progress.owned[kept] ?? 0) >= UPGRADES[kept].max;
      if (!chosen || progress.subclass !== pick || progress.locked !== (full ? null : kept)) bad.role++;
      continue;
    }
    if (progress.choices.some((q) => UPGRADES[q].subclass)) bad.role++;
    for (let i = 0; i < 3; i++) {
      const before = [...progress.choices], what = Math.floor(Math.random() * 4), id = before[Math.floor(Math.random() * before.length)];
      if (what === 0) p.lock(id);
      if (what === 1) { const kept = progress.locked; if (p.reroll()) { if (kept && !progress.choices.includes(kept)) bad.lost++; if (before.length === 3 && Object.keys(progress.owned).length < 4 && !kept && progress.choices.some((q) => before.includes(q))) bad.same++; } }
      if (what === 2) p.banish(id);
      if (new Set(progress.choices).size !== progress.choices.length || progress.choices.some((q) => !UPGRADES[q])) bad.repeat++;
      if (progress.choices.some((q) => progress.banished.includes(q))) bad.back++;
      if (progress.choices.some((q) => (progress.owned[q] ?? 0) >= UPGRADES[q].max)) bad.over++;
      if (!progress.choices.length) bad.stuck++;
    }
    const kept = progress.locked, id = progress.choices[Math.floor(Math.random() * progress.choices.length)];
    if (!p.choose(id) || game.choosing) bad.stuck++;
    if (kept && kept !== id && progress.level + 1 !== p.SUBCLASS_LEVEL) { level(); if (!progress.choices?.includes(kept)) bad.lost++; p.choose(progress.choices[0]); }
  }
}
check('a subclass is offered once, at its level', !bad.role, bad.role);
// Grill Master gives a Grill: with that card locked one step short of its limit, the lock has to go
p.resetProgress();
Object.assign(progress, { level: p.SUBCLASS_LEVEL - 1, locked: 'grill' });
progress.owned.grill = UPGRADES.grill.max - 1;
level();
check('a locked card that a role fills up is let go', p.choose('grillmaster') && progress.locked === null && progress.owned.grill === UPGRADES.grill.max, `locked ${progress.locked}`);
check('no card twice or unknown', !bad.repeat, bad.repeat);
check('a reroll brings other cards', !bad.same, bad.same);
check('a locked card stays', !bad.lost, bad.lost);
check('a banished card never returns', !bad.back, bad.back);
check('no card above its limit', !bad.over, bad.over);
check('the game never gets stuck on the cards', !bad.stuck, bad.stuck);
await server.close();
process.exit(failed ? 1 : 0);
