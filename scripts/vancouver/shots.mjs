// Screenshots and checks for the diorama.
//   node scripts/vancouver/shots.mjs            (starts its own dev server)
//   node scripts/vancouver/shots.mjs --gpu      (use the real GPU for FPS numbers)
// Saves to screenshots/ and prints FPS, draw calls and visibility checks.
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from '../chromium.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'screenshots');
mkdirSync(out, { recursive: true });

const server = await createServer({ root, logLevel: 'error', server: { port: 5199, strictPort: true } });
await server.listen();
const gpu = process.argv.includes('--gpu');
const browser = await chromium.launch(gpu ? { channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] } : {});

const SIZES = {
  desktop: { viewport: { width: 1600, height: 1000 } },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
// Colour share of the board's centre: a blank or broken canvas has almost no variety.
const analyse = (page, buffer) => page.evaluate(async (b64) => {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const seen = new Set();
  let water = 0, total = 0;
  for (let i = 0; i < d.length; i += 16) {
    const [r, gg, b] = [d[i], d[i + 1], d[i + 2]];
    seen.add(((r >> 4) << 8) | ((gg >> 4) << 4) | (b >> 4));
    if (b > 150 && b - r > 50 && gg > 110 && gg < 215) water++;
    total++;
  }
  return { colours: seen.size, water: +((water / total) * 100).toFixed(2) };
}, buffer.toString('base64'));

let failed = false;
for (const [size, options] of Object.entries(SIZES)) {
  for (const hood of ['trout-lake', 'gastown']) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`http://localhost:5199/vancouver.html#${hood}`);
    await page.waitForFunction(() => window.__diorama?.fps !== undefined && window.__diorama.triangles > 10000, null, { timeout: 90_000 });
    await page.waitForTimeout(3500);
    const stats = await page.evaluate(() => window.__diorama);
    const shot = await page.screenshot({ path: join(out, `${hood}-${size}.png`) });
    const image = await analyse(page, shot);
    const landmarks = await page.$$eval('.label.landmark', (els) => els.map((e) => {
      const r = e.getBoundingClientRect();
      return { name: e.textContent, onScreen: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight };
    }));
    const ok = image.colours > 60 && landmarks.length > 0 && landmarks.every((l) => l.onScreen) && (hood !== 'trout-lake' || image.water > 0.5) && !errors.length;
    failed ||= !ok;
    console.log(JSON.stringify({ hood, size, ok, fps: stats.fps, draws: stats.calls, triangles: stats.triangles, ...image, landmarks, errors }));
    if (size === 'desktop') {
      for (const { name } of landmarks) {
        await page.getByRole('button', { name, exact: true }).click();
        await page.waitForTimeout(2500);
        await page.screenshot({ path: join(out, `${hood}-closeup-${name.toLowerCase().replace(/[^a-z]+/g, '-')}.png`) });
      }
    }
    await context.close();
  }
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
