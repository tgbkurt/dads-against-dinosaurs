// Gamepads in the real game, with made-up Xbox pads: moving, menus, joining, the shared camera and each
// player's cards. Needs a browser. Pictures: screenshots/pad/.
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

mkdirSync('screenshots/pad', { recursive: true });
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript(() => {
  const pads = window.__fake = {}; // index -> {axes, down: Set}
  navigator.getGamepads = () => Object.entries(pads).map(([index, p]) => ({
    index: Number(index), id: `Xbox ${index}`, connected: true, mapping: 'standard', axes: p.axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: p.down.has(i), value: p.down.has(i) ? 1 : 0 })),
  }));
});

let passed = 0, failed = 0;
const check = (name, ok, extra = '') => { if (ok) passed++; else failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };
const wait = (ms) => page.waitForTimeout(ms);
const frames = (n = 4) => page.evaluate((n) => new Promise((ok) => { let i = 0; const f = () => (++i >= n ? ok() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const set = (i, axes = [0, 0, 0, 0], down = []) => page.evaluate(([i, axes, down]) => { window.__fake[i] = { axes, down: new Set(down) }; }, [i, axes, down]);
const tap = async (i, button) => { await set(i, [0, 0, 0, 0], [button]); await frames(); await set(i); await frames(); };
const get = (fn, arg) => page.evaluate(fn, arg);
const shot = (name) => page.screenshot({ path: `screenshots/pad/${name}.png` });
const until = (fn, arg, ms = 20000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const open = async (query) => {
  await page.goto(`${server.resolvedUrls.local[0]}?${query}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__dad?.game.time > 0.5 && !document.querySelector('.loading'), null, { timeout: 180000 });
};
const where = () => get(() => window.__dad.dads.map((d) => [d.body.position.x, d.body.position.z]));
const god = () => get(() => { window.__god ??= setInterval(() => { for (const d of window.__dad.dads) d.self.hp = d.stats.maxHp; for (const e of window.__dad.enemies) e.active = false; }, 50); });

await open('map=trout-lake&dad=alex&fx=low');
await god();
await set(0); await frames();
const start = await where();
await set(0, [0, -1, 0, 0]); await wait(900); await set(0);
const walked = await where();
check('the left stick walks', Math.hypot(walked[0][0] - start[0][0], walked[0][1] - start[0][1]) > 2);
await set(0, [0, 0, 1, 0]); await wait(400);
const heading = await get(() => window.__dad.dads[0].body.heading);
check('the right stick turns the gun', Math.abs(Math.atan2(Math.sin(heading - Math.PI * 0.75), Math.cos(heading - Math.PI * 0.75))) < 0.1, heading.toFixed(2));
await set(0);

await tap(0, 9);
check('Start opens the settings', await until(() => !!document.querySelector('.settings') && window.__dad.game.paused));
await wait(800);
await tap(0, 13); await tap(0, 13);
check('the d-pad chooses in the menu', await get(() => !!document.querySelector('.settings .pad-focus')));
await shot('1-settings');
await tap(0, 1);
check('B closes it', await until(() => !document.querySelector('.settings') && !window.__dad.game.paused));
await tap(0, 8);
check('View opens the map', await until(() => !!document.querySelector('.plan')));
await tap(0, 1);
check('B closes the map', await until(() => !document.querySelector('.plan')));

const level = () => get(async () => { const P = await import('/src/game/progress.js'); P.progress.xp = P.xpNeed(P.progress.level); P.progress.closedAt = -99; }); // no waiting for the gap between breaks
await level();
check('cards open', await until(() => !!document.querySelector('.levelup .poster')));
await frames(6);
await tap(0, 0);
check('a press that comes too early does not take a card', await get(() => !!window.__dad.progress.choices));
await wait(800);
await tap(0, 15); await shot('2-cards');
await tap(0, 0);
check('A takes the chosen card', await until(() => !window.__dad.progress.choices && !window.__dad.game.paused));
await set(0, [1, 0, 0, 0]); // still walking when the next cards come up
await level();
await until(() => !!document.querySelector('.levelup .poster'));
await wait(900);
check('a stick held from walking does not move the choice', await get(() => !!document.querySelector('.levelup .poster.pad-focus')));
await set(0); await frames();
await tap(0, 0);
await until(() => !window.__dad.progress.choices && !window.__dad.game.paused);

// the second player joins with a second pad
await set(1, [0, 0, 0, 0], [3]); await wait(1400); await set(1); await frames();
check('holding Y joins', await get(() => window.__pad.coop.on && window.__pad.padStatus.two === 1));
await set(0, [-1, 0, 0, 0]); await set(1, [1, 0, 0, 0]); await wait(6000);
const apart = await get(() => { const [a, b] = window.__dad.dads.map((d) => d.body.position); return Math.hypot(a.x - b.x, a.z - b.z); });
await set(0); await set(1); await wait(800);
check('walking apart stops at the edge of the screen', apart > 10 && apart < 31, apart.toFixed(1));
const onScreen = await get(() => window.__dad.dads.map((d) => { const v = d.body.position.clone(); v.y += 1; v.project(window.__three.camera); return Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.97; }));
check('both are on the screen', onScreen.every(Boolean), String(onScreen));
await shot('3-coop-apart');
for (const [a, b] of [[[0, -1], [0, 1]], [[0, 1], [0, -1]]]) {
  await set(0, [...a, 0, 0]); await set(1, [...b, 0, 0]); await wait(4500);
  const seen = await get(() => window.__dad.dads.map((d) => { const v = d.body.position.clone(); v.y += 1; v.project(window.__three.camera); return `${v.x.toFixed(2)},${v.y.toFixed(2)}`; }));
  await set(0); await set(1); await wait(600);
  check('up and down the screen they stay in view', seen.every((s) => s.split(',').every((n) => Math.abs(n) < 0.97)), seen.join(' / '));
  await shot(`4-coop-updown-${a[1] < 0 ? 'a' : 'b'}`);
}

await level();
check('cards open in co-op', await until(() => !!document.querySelector('.levelup .poster')));
await wait(800);
await tap(1, 0);
check("the second pad cannot take player one's card", await get(() => !!window.__dad.progress.choices && !window.__pad.progress.turn));
await tap(0, 0);
check("then it is the second player's turn", await until(() => window.__pad.progress.turn && !!window.__dad.progress.choices));
await wait(800);
await tap(0, 0);
check('player one cannot pick for them', await get(() => !!window.__dad.progress.choices));
await shot('5-second-cards');
await tap(1, 0);
check('the second pad takes their card', await until(() => !window.__dad.progress.choices && !window.__dad.game.paused));

await get(() => { delete window.__fake[1]; }); await frames();
check('unplugging gives the dad back to the computer', await get(() => !window.__pad.coop.on));
await get(() => { delete window.__fake[0]; }); await frames();
check('unplugging player one pauses the game', await until(() => !!document.querySelector('.settings') && window.__pad.controls.device === 'keys'));

// the select screen
await page.goto(`${server.resolvedUrls.local[0]}?select&fx=low`, { timeout: 180000 });
await page.waitForSelector('.select .dadcard', { timeout: 120000 });
await set(0); await frames();
await wait(900); await tap(0, 15);
await shot('6-select');
const picked = await get(() => document.querySelector('.select .pad-focus')?.textContent.slice(0, 12));
await tap(0, 0);
await tap(0, 9).catch(() => {}); // Start plays; the page reloads
check('a dad can be picked with the pad', await until(() => location.search.includes('dad='), null, 30000), picked);

check('no errors on the page', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`${passed} passed, ${failed} failed`);
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
