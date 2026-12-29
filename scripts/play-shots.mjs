// Plays with the real keys in full graphics and takes a series of pictures, to judge movement and shooting by eye.
// Usage: node scripts/play-shots.mjs [map=trout-lake] [dad=alex] [at=x,z]   -> screenshots/play/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

const [map = 'trout-lake', dad = 'alex', at = ''] = process.argv.slice(2);
mkdirSync('screenshots/play', { recursive: true });
const server = await createServer({ server: { port: 5192, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`${server.resolvedUrls.local[0]}?aim=auto&map=${map}&dad=${dad}${at && `&at=${at}`}`, { timeout: 180000 });
await page.waitForFunction(() => window.__dad?.game.time > 0.5 && !document.querySelector('.loading'), null, { timeout: 180000 });
await page.evaluate(() => {
  setInterval(() => document.querySelector('.levelup button')?.click(), 150);
  window.__frames = [];
  let last = performance.now();
  const tick = (t) => { window.__frames.push(t - last); last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
let n = 0;
const snap = () => page.screenshot({ path: `screenshots/play/${map}-${dad}-${++n}.png` });
const fired = () => page.waitForFunction(() => window.__dad.game.time - window.__dad.combat.volley.at < 0.05, null, { timeout: 8000, polling: 'raf' }).catch(() => {});
for (const [keys, seconds] of [[['w'], 1.2], [['w', 'd'], 1.2], [['s'], 1.2], [['a'], 1.5], [[], 1], [['s', 'd'], 1.5]]) {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(seconds * 1000);
  await fired();
  await snap();
  for (const k of keys) await page.keyboard.up(k);
}
const info = await page.evaluate(() => {
  const f = window.__frames.slice(30).sort((a, b) => a - b), { combat, game } = window.__dad;
  return { medianMs: +f[f.length >> 1].toFixed(1), p95Ms: +f[Math.floor(f.length * 0.95)].toFixed(1), hp: Math.round(combat.hp), kills: combat.kills, time: +game.time.toFixed(1) };
});
console.log(map, dad, JSON.stringify(info), errors.length ? errors.slice(0, 3) : 'console clean');
await browser.close();
await server.close();
process.exit(errors.length ? 1 : 0);
