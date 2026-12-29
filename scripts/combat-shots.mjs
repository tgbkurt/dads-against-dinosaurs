// Full-graphics screenshots of combat (screenshots/combat/full-*.png).  node scripts/combat-shots.mjs
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

mkdirSync('screenshots/combat', { recursive: true });
const server = await createServer({ server: { port: 5194, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });

async function shot(name, query, upgrades, ready) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?aim=auto&${query}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__dad?.game.time > 0.2 && !document.querySelector('.loading'), null, { timeout: 180000 }).catch((e) => { console.log(name, 'did not open', errors); throw e; });
  await page.evaluate((ids) => {
    const { game, takeUpgrade, progress, combat } = window.__dad;
    for (const id of ids) takeUpgrade(id);
    for (const id of ['beach', 'yard']) if (ids.length > 2) game.flags[id].raised = true;
    combat.raised = Object.values(game.flags).filter((f) => f.raised).length;
    setInterval(() => { combat.hp = Math.max(combat.hp, 60); if (progress.xp > 6) progress.xp = 6; }, 30);
  }, upgrades);
  const ok = await page.waitForFunction(ready, null, { timeout: 90000, polling: 30 }).then(() => true, () => false);
  await page.screenshot({ path: `screenshots/combat/full-${name}.png` });
  console.log(name, ok ? 'ok' : 'missed the moment');
  await page.close();
}

await Promise.all([
  shot('alex', 'map=trout-lake&at=-18,33', ['sandals', 'sandals'], () => window.__dad.combat.kills >= 5),
  shot('murat', 'map=trout-lake&at=-18,33&dad=murat', ['grill'], () => window.__dad.combat.kills >= 3),
  shot('boss', 'map=trout-lake&at=45.5,-50', ['shells', 'shells', 'hands', 'sandals'], () => { const b = window.__dad.combat.boss; return b?.state === 'attack' && !b.struck && b.t > 0.6; }),
]);
await browser.close();
await server.close();
process.exit(0);
