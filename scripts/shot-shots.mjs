// Staged pictures of a hit and of a kill, to judge bullets, target brackets and flashes in the dark.
// Usage: node scripts/shot-shots.mjs   -> screenshots/play/shot-<map>-<dad>-<hit|kill>.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

mkdirSync('screenshots/play', { recursive: true });
const server = await createServer({ server: { port: 5193, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const places = [['chinatown', '-3,33'], ['downtown', '-2,23'], ['kitsilano', ''], ['trout-lake', '-18,33']];
for (const [map, at] of places) for (const dad of ['alex', 'murat']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('ERROR', e.message));
  await page.goto(`${server.resolvedUrls.local[0]}?aim=auto&map=${map}&dad=${dad}${at && `&at=${at}`}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__dad?.game.time > 0.5 && !document.querySelector('.loading'), null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  for (const kind of ['hit', 'kill']) {
    await page.evaluate((hp) => {
      const { enemies, combat, game } = window.__dad, { x, z } = game.player.position;
      combat.trickleAt = Infinity;
      for (const e of enemies) Object.assign(e, { active: false, state: 'off' });
      const put = (type, i, dx, dz) => Object.assign(enemies.filter((e) => e.type === type)[i], { active: true, state: 'chase', stun: 1e9, hp, t: 0, gang: -1, x: x + dx, z: z + dz });
      put('raptor', 0, 4, 0.5); put('compy', 0, 4.4, 1.8); put('compy', 1, 5, -0.8); put('pachy', 0, -1, 6);
      window.__from = game.time;
    }, kind === 'hit' ? 1e6 : 10);
    // freeze the moment in which the first flash is on screen
    await page.evaluate(() => new Promise((ok) => {
      const t0 = performance.now();
      const look = () => {
        const { combat, game } = window.__dad, age = game.time - combat.volley.at;
        if ((combat.volley.at > window.__from && combat.volley.hits.length && age > 0.05 && age < 0.1) || performance.now() - t0 > 6000) { game.paused = true; ok(); } else requestAnimationFrame(look);
      };
      look();
    }));
    await page.waitForTimeout(100);
    await page.screenshot({ path: `screenshots/play/shot-${map}-${dad}-${kind}.png` });
    await page.evaluate(() => { window.__dad.game.paused = false; });
  }
  await page.close();
}
await browser.close();
await server.close();
process.exit(0);
