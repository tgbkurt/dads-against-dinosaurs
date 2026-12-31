// Hazards, side jobs, the elite and the two settings.  Usage: npm run test:world  (pictures in screenshots/world/)
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

mkdirSync('screenshots/world', { recursive: true });
const server = await createServer({ server: { port: 5196, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };
const until = (page, fn, arg, timeout = 15000) => page.waitForFunction(fn, arg, { timeout, polling: 16 }).then(() => true, () => false);

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.goto(`${base}?aim=auto&partner=0&${query}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__dad?.game.time > 0.5 && !document.querySelector('.loading'), null, { timeout: 180000 });
  await page.evaluate(async () => {
    window.__world = await import('/src/game/world.js');
    window.__combat = await import('/src/game/combat.js');
    window.__settings = await import('/src/game/settings.js');
    window.__clear = () => {
      const { enemies, combat } = window.__dad;
      combat.trickleAt = Infinity; combat.hp = 100; combat.hurtAt = -10; combat.warnings = [];
      window.__world.world.nextJob = Infinity;
      for (const e of enemies) Object.assign(e, { active: false, state: 'off' });
    };
    window.__clear();
    setInterval(() => { if (window.__dad.progress.choices) document.querySelector(".levelup button")?.click(); }, 100); // cards pause the game
  });
  return page;
}

for (const map of ['trout-lake', 'kitsilano', 'downtown', 'chinatown', 'gastown', 'granville', 'stanley']) {
  // first load finds where a hazard is, second load starts right next to it
  let page = await open(`map=${map}&fx=low`);
  const spots = await page.evaluate(() => window.__world.vents.map((v) => [v.x, v.z]));
  check(`${map}: hazards on the route`, spots.length >= 3, `${spots.length}`);
  await page.close();
  const [x, z] = spots[Math.floor(spots.length / 2)];
  page = await open(`map=${map}&at=${x},${z}`);
  const muddy = await page.evaluate(() => window.__world.hazard.kind === 'mud');
  await page.waitForTimeout(600);
  if (muddy) {
    check(`${map}: mud slows`, await page.evaluate(() => { const p = window.__dad.game.player.position; return window.__world.footing(p.x, p.z) < 1; }));
    await page.screenshot({ path: `screenshots/world/${map}.png` });
  } else {
    await page.evaluate(([vx, vz]) => {
      const { enemies, stats } = window.__dad;
      stats.damage = 0; stats.push = 0;
      window.__victim = Object.assign(enemies.find((e) => e.type === 'raptor'), { active: true, state: 'chase', stun: 1e9, hp: 500, t: 0, gang: -1, elite: false, pushX: 0, pushZ: 0, chillUntil: 0, burnUntil: 0, x: vx + 1.2, z: vz });
    }, [x, z]);
    check(`${map}: hazard warns`, await until(page, () => window.__dad.combat.warnings.some((w) => window.__dad.game.time - w.from > 0.8)));
    await page.screenshot({ path: `screenshots/world/${map}.png` });
    check(`${map}: hazard hurts both`, await until(page, () => window.__dad.combat.hurtAt > 0 && window.__victim.hp < 500), JSON.stringify(await page.evaluate(() => [window.__dad.combat.hp, window.__victim.hp])));
    await page.screenshot({ path: `screenshots/world/${map}-burst.png` });
  }

  // side jobs: each kind once, finished by moving the job to the dad
  for (const kind of ['cooler', 'alarm', 'elite']) {
    await page.evaluate((k) => { window.__clear(); const { world } = window.__world; world.order = [k]; world.job = null; world.nextJob = 0; window.__done = world.done; }, kind);
    const started = await until(page, (k) => window.__world.world.job?.kind === k, kind, 20000);
    check(`${map}: job ${kind} starts`, started);
    if (!started) continue;
    const away = await page.evaluate(() => { const { x, z } = window.__dad.game.player.position, j = window.__world.world.job; return Math.hypot(j.x - x, j.z - z); });
    check(`${map}: job ${kind} is some way off`, away > (kind === "elite" ? 5 : 14) && away < 38, `${away.toFixed(0)} m`);
    await page.evaluate((k) => {
      const { game } = window.__dad, { job } = window.__world.world, { x, z } = game.player.position;
      if (k === 'elite') Object.assign(job.elite, { x: x + 4, z: z - 2, stun: 1.2 }); else Object.assign(job, { x: x + 1, z });
    }, kind);
    await page.waitForTimeout(kind === 'elite' ? 500 : 700);
    if (map === 'downtown') await page.screenshot({ path: `screenshots/world/job-${kind}.png` });
    if (kind === 'elite') await page.evaluate(() => { window.__combat.hit(window.__world.world.job.elite, 1e5); });
    check(`${map}: job ${kind} pays`, await until(page, () => window.__world.world.done > window.__done));
  }

  if (map === 'downtown') {
    // aiming by hand: the dad looks at the mouse and leaves the dinosaur behind him alone
    // The gun alone is measured: the cards from the side jobs (a grill, burns) and the steam vent he stands on hit all around.
    const cards = await page.evaluate(async () => {
      const { resetProgress } = await import('/src/game/progress.js');
      const had = Object.keys(window.__dad.progress.owned);
      window.__clear();
      resetProgress();
      for (const v of window.__world.vents) v.next = Infinity;
      const { enemies, stats, game } = window.__dad, { x, z } = game.player.position;
      stats.damage = 5;
      const put = (i, dx, dz) => Object.assign(enemies.filter((e) => e.type === 'raptor')[i], { active: true, state: 'chase', stun: 1e9, hp: 500, t: 0, gang: -1, elite: false, pushX: 0, pushZ: 0, x: x + dx, z: z + dz });
      window.__right = put(0, 1.9, -1.9); window.__left = put(1, -1.3, 1.3); // left is closer
      for (const e of [window.__left, window.__right]) Object.assign(e, { burnUntil: 0, chillUntil: 0 });
      return had;
    });
    const auto = await until(page, () => window.__left.hp < 500);
    check('automatic aim takes the nearest', auto);
    await page.mouse.move(1000, 360);
    await page.keyboard.press('t');
    await page.waitForTimeout(500);
    const before = await page.evaluate(() => [window.__left.hp, window.__right.hp, window.__settings.settings.manualAim]);
    await page.waitForTimeout(1200);
    const after = await page.evaluate(() => [window.__left.hp, window.__right.hp, window.__dad.game.player.heading]);
    check('T: the gun follows the mouse', before[2] && after[0] === before[0] && after[1] < before[1], JSON.stringify([before, after, { cardsBefore: cards }]));
    await page.keyboard.press('t');
    check('T again: back to automatic', await page.evaluate(() => !window.__settings.settings.manualAim));
    check('settings are remembered', await page.evaluate(() => { window.__settings.setSetting('effects', 0.3); return JSON.parse(localStorage.getItem('dad:settings')).effects === 0.3; }));
    await page.waitForTimeout(500);
  }
  check(`${map}: console clean`, !page.errors.length, page.errors.slice(0, 3).join(' | '));
  await page.close();
}
await browser.close();
await server.close();
console.log(failed ? `${failed} checks failed` : 'all passed');
process.exit(failed ? 1 : 0);
