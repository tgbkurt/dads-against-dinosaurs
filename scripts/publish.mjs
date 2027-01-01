// Renews the version that PLAY.bat opens:  npm run publish-game
// Builds, checks in a browser that every map really opens, and only then makes it the current version.
// If a check fails, the previous version stays in use.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { chromium } from './chromium.mjs';

const play = fileURLToPath(new URL('../play/', import.meta.url));
const current = join(play, 'current.txt');
mkdirSync(play, { recursive: true });
const d = new Date(), two = (n) => String(n).padStart(2, '0');
const version = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
const old = existsSync(current) ? readFileSync(current, 'utf8').trim() : '';
const point = (v) => { writeFileSync(`${current}.new`, v); renameSync(`${current}.new`, current); };

await build({ root: fileURLToPath(new URL('../', import.meta.url)), logLevel: 'warn', build: { outDir: join(play, version), emptyOutDir: true, chunkSizeWarningLimit: 1e5 } });
console.log('built:', version);

// point at the new version so the test server reads it; undone below if a check fails
point(version);
const child = spawn(process.execPath, [fileURLToPath(new URL('./play.mjs', import.meta.url)), '--no-open'], { stdio: ['ignore', 'pipe', 'inherit'] });
let failed = '';
let browser;
try {
  const url = await new Promise((ok, no) => {
    let out = '';
    child.stdout.on('data', (b) => { out += b; const m = out.match(/http:\/\/127\.0\.0\.1:\d+/); if (m) ok(m[0]); });
    child.on('exit', () => no(new Error(out)));
  });
  browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const check = async (query, selector) => {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(url + query, { timeout: 180000 });
    await page.waitForSelector(selector, { timeout: 180000 });
    await page.waitForLoadState('networkidle', { timeout: 180000 });
    if (errors.length) throw new Error(`${query}: ${errors.slice(0, 3).join(' | ')}`);
    await page.close();
  };
  await Promise.all([
    check('/?select', '.dads img'),
    ...['trout-lake', 'kitsilano', 'chinatown', 'downtown', 'gastown', 'granville', 'stanley', 'art-gallery', 'trout-lake-big'].map((m) => check(`/?fx=low&dad=alex&map=${m}`, '.health')),
  ]);
} catch (e) { failed = e.message; }
await browser?.close();
child.kill();
if (failed) {
  if (old) point(old); else rmSync(current);
  console.log(`NOT PUBLISHED, the previous version stays: ${failed}`);
  process.exit(1);
}
// keep the last three versions; a game that is already open keeps using its own folder
for (const dir of readdirSync(play).filter((n) => /^\d{4}-\d\d-\d\d_\d{6}$/.test(n)).sort().slice(0, -3)) rmSync(join(play, dir), { recursive: true, force: true });
console.log('published:', version);
process.exit(0);
