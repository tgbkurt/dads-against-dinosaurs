// Checks the second dad in the browser: he follows, fights, picks cards, goes down and gets up, and the
// boss waits at the last flag.  Usage: npm run test:partner   Pictures: screenshots/partner/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

mkdirSync('screenshots/partner', { recursive: true });
setTimeout(() => { console.log('FAIL  gave up'); process.exit(2); }, 110000);
const server = await createServer({ server: { port: 5296, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`${server.resolvedUrls.local[0]}?aim=auto&map=downtown&dad=alex`, { timeout: 180000 });
await page.waitForFunction(() => window.__dad?.game.time > 1 && !document.querySelector('.loading'), null, { timeout: 180000 });

// helpers inside the page: wait in game time, close the cards, a crowd around the dads
await page.evaluate(async () => {
  const { game, combat, enemies, dads, progress } = window.__dad;
  const c = await import('/src/game/combat.js'), { world } = await import('/src/game/world.js');
  world.nextJob = Infinity;
  combat.trickleAt = Infinity;
  window.__wait = (s) => new Promise((ok) => { const t = game.time, i = setInterval(() => { if (game.time > t + s) { clearInterval(i); ok(); } }, 10); });
  window.__cards = setInterval(() => { if (progress.choices) document.querySelector('.levelup .poster')?.click(); }, 60);
  window.__crowd = (n) => { const p = dads[0].body.position; for (let i = 0; i < n; i++) { const spot = c.openSpot(p.x + Math.sin(i * 2.4) * 8, p.z + Math.cos(i * 2.4) * 8); if (spot) c.spawn(i % 4 ? 'compy' : 'raptor', ...spot); } };
  window.__c = c;
  window.__gap = () => c && Math.hypot(dads[0].body.position.x - dads[1].body.position.x, dads[0].body.position.z - dads[1].body.position.z);
  window.__clear = () => { for (const e of enemies) if (e.gang !== 'boss') Object.assign(e, { active: false, state: 'off' }); };
});
const start = await page.evaluate(() => ({ dads: window.__dad.dads.map((d) => d.name), gap: window.__gap(), hp: window.__dad.dads.map((d) => d.self.hp) }));
check('both dads are there', start.dads.join() === 'Alex,Murat' && start.gap < 4, JSON.stringify(start));

// walking with real keys: he keeps up
for (const [key, ms] of [['KeyD', 1500], ['KeyW', 1200], ['KeyA', 1200], ['KeyS', 1200]]) { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); }
await page.waitForTimeout(700);
const gap = await page.evaluate(() => window.__gap());
check('he stays beside the player', gap > 0.6 && gap < 4.5, `${gap.toFixed(1)} m`);

const fight = await page.evaluate(async () => {
  const { dads, combat, progress } = window.__dad, before = dads[1].self.volley.at;
  window.__crowd(12);
  await window.__wait(1.2);
  return { fired: dads[1].self.volley.at > before, kills: combat.kills };
});
await page.screenshot({ path: 'screenshots/partner/fight.png' });
check('he shoots too', fight.fired, JSON.stringify(fight));
const cards = await page.evaluate(async () => {
  const { dads, progress } = window.__dad;
  progress.xp = 400; await window.__wait(3);
  progress.xp = -1e6;
  return { level: progress.level, owned: dads[1].build.owned, role: dads[1].build.subclass, last: dads[1].build.last };
});
check('he picks his own cards and a role', Object.values(cards.owned).reduce((a, b) => a + b, 0) >= cards.level - 1 && !!cards.role, JSON.stringify(cards));

const downs = await page.evaluate(async () => {
  const { dads, combat } = window.__dad, [a, b] = dads, out = {};
  window.__clear();
  await window.__wait(0.6);
  for (const d of dads) { d.stats.revive = 0; d.self.hurtAt = -10; d.skills.safeUntil = -10; }
  window.__c.hurt(1e4, 'raptor', a);
  out.playerDown = a.self.down && !combat.dead;
  await window.__wait(1.5);
  out.helping = a.self.revive;
  return out;
});
await page.screenshot({ path: 'screenshots/partner/player-down.png' });
check('the player goes down, the game goes on', downs.playerDown);
check('the partner comes to help', downs.helping > 0.1, downs.helping.toFixed(2));
const up = await page.evaluate(async () => {
  const { dads, combat } = window.__dad, [a, b] = dads, out = {};
  await window.__wait(4);
  out.playerUp = !a.self.down && a.self.hp > 0;
  b.input.warp = { x: a.body.position.x + 1, z: a.body.position.z }; // beside the player, who does not walk here
  await window.__wait(0.2);
  b.self.hurtAt = -10; b.skills.safeUntil = -10;
  window.__c.hurt(1e4, 'raptor', b);
  out.partnerDown = b.self.down && !combat.dead;
  await window.__wait(4.5);
  out.partnerUp = !b.self.down;
  for (const d of dads) { d.self.hurtAt = -10; d.skills.safeUntil = -10; }
  window.__c.hurt(1e4, 'raptor', b); window.__c.hurt(1e4, 'raptor', a);
  out.lost = combat.dead;
  return out;
});
check('the player gets up again', up.playerUp);
check('the partner goes down and gets up', up.partnerDown && up.partnerUp, JSON.stringify(up));
check('both down: the run is lost', up.lost);
const boss = await page.evaluate(async () => {
  const { enemies, combat } = window.__dad, { MAP } = await import('/src/level/maps/index.js');
  const z = MAP.zones.find((q) => q.final), e = enemies.find((q) => q.gang === 'boss'), hp = e.hp;
  window.__c.hit(e, 50);
  return { there: e.active && e.state === 'wait' && Math.hypot(e.x - z.x, e.z - z.z) < z.r, safe: e.hp === hp, bar: !!combat.boss };
});
check('the boss waits asleep at the last flag', boss.there && boss.safe && !boss.bar, JSON.stringify(boss));
check('console clean', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close();
process.exit(failed ? 1 : 0);
