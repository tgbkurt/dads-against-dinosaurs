// Rescue map tests and screenshots.  Usage: npm run test:maps
// For each map: can every flag be walked to from the spawn, does a flag go up,
// does the final flag wait its turn, is the console clean.
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

mkdirSync('screenshots/maps', { recursive: true });

const server = await createServer({ server: { port: 5197 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail}`);
};

async function open(query, viewport = { width: 1280, height: 720 }) {
  const page = await browser.newPage({ viewport });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.goto(`${base}?${process.env.FX_LOW ? 'fx=low&' : ''}dinos=0&${query}`, { timeout: 180000 }).catch((e) => { console.log(page.errors); throw e; });
  await page.waitForFunction(() => window.__dad?.game.time > 0.5 && !document.querySelector('.loading'), null, { timeout: 180000 }).catch((e) => { console.log(query, page.errors); throw e; });
  return page;
}

// Walkability scan over the colliders on a 0.5 m grid.
const reachable = (page) => page.evaluate(async () => {
  const { MAP } = await import('/src/level/maps/index.js');
  const R = 0.4, STEP = 0.5, N = 281;
  const walls = MAP.colliders.filter((c) => c.y + c.hy > 0.3 && c.y - c.hy < 1.6);
  const blocked = (x, z) => walls.some((c) => (c.r !== undefined
    ? Math.hypot(x - c.x, z - c.z) < c.r + R
    : Math.abs(x - c.x) < c.hx + R && Math.abs(z - c.z) < c.hz + R));
  const at = (i) => Math.round((i + 70) / STEP);
  const seen = new Set();
  const queue = [[at(MAP.spawn[0]), at(MAP.spawn[2])]];
  while (queue.length) {
    const [i, j] = queue.pop();
    const k = i * N + j;
    if (i < 0 || j < 0 || i >= N || j >= N || seen.has(k) || blocked(i * STEP - 70, j * STEP - 70)) continue;
    seen.add(k);
    queue.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  const spots = [...MAP.gangs, ...MAP.paths.flatMap((p) => p.points.map(([x, z]) => ({ x, z })))];
  window.__blockedSpots = spots.filter((q) => !seen.has(at(q.x) * N + at(q.z))).map((q) => `${q.x},${q.z}`);
  return MAP.zones.map((z) => ({ id: z.id, x: z.x, z: z.z, final: z.final, ok: seen.has(at(z.x) * N + at(z.z)) }));
});

for (const id of ['trout-lake', 'kitsilano', 'downtown', 'chinatown', 'gastown', 'granville', 'stanley']) {
  const start = await open(`map=${id}`);
  const zones = await reachable(start);
  check(`${id}: all flags reachable`, zones.every((z) => z.ok), zones.filter((z) => !z.ok).map((z) => z.id).join(','));
  const bad = await start.evaluate(() => window.__blockedSpots);
  check(`${id}: route and gang points open`, !bad.length, bad.join(' '));
  await start.screenshot({ path: `screenshots/maps/${id}-start.png` });
  await start.keyboard.press('m');
  await start.waitForSelector('.plan svg');
  await start.screenshot({ path: `screenshots/maps/${id}-plan.png` });
  check(`${id}: console clean`, !start.errors.length, start.errors[0] || '');
  await start.close();

  // spawn inside the first flag ring and wait for it to go up
  const first = zones[0];
  const page = await open(`map=${id}&at=${first.x + 0.8},${first.z + 0.8}`);
  await page.waitForFunction((z) => window.__dad.game.flags[z].raised, first.id, { timeout: 60000 }).catch(() => {});
  const flags = await page.evaluate(() => window.__dad.game.flags);
  check(`${id}: flag goes up`, flags[first.id].raised);
  check(`${id}: final flag locked`, flags[zones.find((z) => z.final).id].locked);
  await page.screenshot({ path: `screenshots/maps/${id}-flag.png` });
  await page.close();
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
