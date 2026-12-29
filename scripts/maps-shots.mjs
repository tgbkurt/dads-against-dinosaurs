// In-game screenshots from landmark spots: screenshots/maps/view-*.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

mkdirSync('screenshots/maps', { recursive: true });

const SPOTS = [
  ['chinatown', 'gate', '-18,4'],
  ['chinatown', 'alley', '14,-24'],
  ['chinatown', 'nightmarket', '-3,33'],
  ['chinatown', 'memorial', '52,62'],
  ['chinatown', 'garden', '-10,-20'],
  ['trout-lake', 'cc', '-30,-22'],
  ['trout-lake', 'station', '-30,50'],
  ['kitsilano', 'poolside', '-30,44'],
  ['downtown', 'street', '-12,34'],
  ['trout-lake', 'market', '45.5,-46'],
  ['trout-lake', 'train', '-30,53'],
  ['kitsilano', 'pool', '-36,54'],
  ['downtown', 'gallery', '-2,16'],
  ['downtown', 'towers', '-28,46'],
  ['trout-lake', 'shops', '-58,8'],
  ['trout-lake', 'houses', '52,52'],
  ['trout-lake', 'park', '-42,42'],
  ['kitsilano', 'seawall', '2,6'],
  ['downtown', 'square', '0,24'],
  ['downtown', 'science', '50,42'],
  ['downtown', 'canada', '-10,-64'],
  ['downtown', 'bcplace', '31,30'],
  ['kitsilano', 'museum', '40,-30'],
  ['downtown', 'clock', '-33,-41'],
  ['downtown', 'tower', '16,-12'],
];

const server = await createServer({ server: { port: 5198 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const only = process.argv.slice(2);
for (const [map, name, at] of SPOTS.filter((s) => !only.length || only.includes(s[1]))) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`${server.resolvedUrls.local[0]}?${process.env.FX_LOW ? 'fx=low&' : ''}map=${map}&at=${at}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__dad?.game.time > 2.5 && !document.querySelector('.loading'), null, { timeout: 180000 });
  await page.screenshot({ path: `screenshots/maps/view-${name}.png` });
  console.log('saved', map, name);
  await page.close();
}
await browser.close();
await server.close();
