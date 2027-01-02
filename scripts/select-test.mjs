// Test and screenshots of the home page.  Usage: npm run test:select
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

mkdirSync('screenshots/combat', { recursive: true });
const server = await createServer({ server: { port: 5193, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };

async function run(size, viewport, query, act, dad, map) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?select&fx=low${query}`, { timeout: 180000 });
  await page.waitForSelector('.dads button img', { timeout: 180000 });
  await page.evaluate(() => localStorage.removeItem('dad:menu'));
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);
  await page.screenshot({ path: `screenshots/combat/select-${size}.png` });
  check(`${size}: no sideways overflow`, await page.evaluate(() => document.querySelector('.select').scrollWidth <= window.innerWidth));
  await act(page);
  await page.locator('[data-play]').click();
  await page.waitForFunction(() => window.__dad?.game.time > 0.2 && !document.querySelector('.loading'), null, { timeout: 180000 });
  const label = await page.locator('.health b').textContent();
  const url = new URL(page.url()).searchParams;
  check(`${size}: choosing ${dad} opens the game`, label.startsWith(dad) && url.get('map') === map && !url.has('select'), `${label} ${url}`);
  await page.locator('.mini').click(); // the minimap opens the map, which holds the change dad link
  check(`${size}: main menu link`, !(await page.locator('.plan .change-dad').getAttribute('href')).includes('dad='));
  check(`${size}: console clean`, !errors.length, errors.join(' | '));
  await page.close();
}
await Promise.all([
  run('desktop', { width: 1280, height: 720 }, '', (p) => p.locator('.dads button').nth(1).click(), 'Murat', 'trout-lake'),
  run('phone', { width: 390, height: 844 }, '&map=kitsilano', (p) => p.keyboard.press('1'), 'Alex', 'kitsilano'),
]);
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
