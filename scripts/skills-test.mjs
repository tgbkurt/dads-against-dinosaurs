// Dash, abilities, enemy roles and their warnings, with real key presses.  Usage: npm run test:skills
// Pictures of every effect go to screenshots/skills/.
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

mkdirSync('screenshots/skills', { recursive: true });
const server = await createServer({ server: { port: 5197, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };
const until = (page, fn, arg, timeout = 15000) => page.waitForFunction(fn, arg, { timeout, polling: 16 }).then(() => true, () => false);

for (const dad of ['alex', 'murat']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?aim=auto&map=kitsilano&partner=0&dad=${dad}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__dad?.game.time > 0.5 && !document.querySelector('.loading'), null, { timeout: 180000 });
  await page.evaluate(async () => {
    window.__skills = await import('/src/game/skills.js');
    const { enemies, combat, game, stats } = window.__dad;
    window.__clear = () => {
      combat.trickleAt = Infinity;
      combat.hp = 100; combat.hurtAt = -10;
      stats.damage = 0;
      for (const e of enemies) Object.assign(e, { active: false, state: 'off' });
      combat.warnings = []; combat.globs = [];
    };
    // dinosaurs at metres right / up on the screen from the dad
    window.__put = (type, right, up, more = {}) => {
      const e = enemies.find((q) => !q.active && q.type === type), { x, z } = game.player.position;
      return Object.assign(e, { active: true, state: 'chase', stun: 0, hp: 1e4, t: 0, gang: -1, next: 0, pushX: 0, pushZ: 0, chillUntil: 0, rageUntil: 0, struck: false,
        x: x + (right - up) * Math.SQRT1_2, z: z + (-right - up) * Math.SQRT1_2 }, more);
    };
  });
  const clear = () => page.evaluate(() => window.__clear());
  // stops the game at the moment `when` turns true, takes the picture and goes on
  const shot = async (name, when) => {
    const seen = await page.evaluate((src) => new Promise((ok) => {
      const test = new Function(`return (${src})()`), t0 = performance.now();
      const look = () => { if (test()) { window.__dad.game.paused = true; ok(true); } else if (performance.now() - t0 > 12000) ok(false); else requestAnimationFrame(look); };
      look();
    }), when.toString());
    await page.waitForTimeout(80);
    await page.screenshot({ path: `screenshots/skills/${dad}-${name}.png` });
    await page.evaluate(() => { window.__dad.game.paused = false; });
    return seen;
  };

  // dash
  await clear();
  await page.keyboard.down('d');
  await page.waitForTimeout(250);
  // metres in the first 0.3 s of game time after the key: a slow PC must not stretch the measurement
  await page.evaluate(() => {
    const { game } = window.__dad, { skills } = window.__skills, was = skills.dashAt, p = game.player.position;
    let start = null, last = { x: p.x, z: p.z };
    window.__dash = null;
    const look = () => {
      if (!start && skills.dashAt !== was) start = last;
      last = { x: p.x, z: p.z };
      if (start && game.time - skills.dashAt >= 0.3) window.__dash = Math.hypot(p.x - start.x, p.z - start.z); else requestAnimationFrame(look);
    };
    look();
  });
  await page.keyboard.press('Space');
  await shot('dash', () => { const s = window.__skills.skills; return window.__dad.game.time - s.dashAt > 0.14 && s.dashAt > 0; });
  const far = await page.waitForFunction(() => window.__dash, null, { timeout: 60000 }).then((h) => h.jsonValue());
  await page.keyboard.up('d');
  check(`${dad}: dash covers ground`, far > 3.5 && far < 8, `${far.toFixed(1)} m`);
  await page.keyboard.press('Space');
  const once = await page.evaluate(() => window.__skills.skills.dashAt);
  await page.waitForTimeout(300);
  check(`${dad}: dash has a cooldown`, once === await page.evaluate(() => window.__skills.skills.dashAt));

  // no damage during the dash, damage without it
  await clear();
  await page.evaluate(() => { window.__skills.skills.safeUntil = window.__dad.game.time + 1; window.__put('raptor', 1, 0); });
  await page.waitForTimeout(700);
  check(`${dad}: untouchable while dashing`, await page.evaluate(() => window.__dad.combat.hurtAt < 0));
  check(`${dad}: and hurt afterwards`, await until(page, () => window.__dad.combat.hurtAt > 0));

  // ability
  await clear();
  await page.evaluate(() => { window.__pack = [[4, 0], [5, 1], [5, -1], [6, 0.4], [4.4, 1.6]].map(([r, u], i) => window.__put(i === 3 ? 'raptor' : 'compy', r, u, { hp: 300 })); });
  await page.waitForTimeout(150);
  const before = await page.evaluate(() => window.__pack.map((e) => Math.hypot(e.x - window.__dad.game.player.position.x, e.z - window.__dad.game.player.position.z)));
  await page.keyboard.press('e');
  if (dad === 'alex') {
    await shot('ability', () => window.__skills.skills.abilityAt > 0 && window.__dad.game.time - window.__skills.skills.abilityAt > 0.2);
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => window.__pack.map((e) => Math.hypot(e.x - window.__dad.game.player.position.x, e.z - window.__dad.game.player.position.z)));
    check('alex: leaf blower pushes them away', after.filter((d, i) => d > before[i] + 1).length >= 4, `${before.map((d) => d.toFixed(1))} -> ${after.map((d) => d.toFixed(1))}`);
  } else {
    await shot('ability-throw', () => window.__skills.skills.cooler && window.__dad.game.time - window.__skills.skills.cooler.at > 0.2);
    await shot('ability', () => window.__dad.combat.blasts.some((b) => b.kind === 'ice' && window.__dad.game.time - b.at > 0.15));
    check('murat: cooler chills and hurts', await page.evaluate(() => window.__pack.filter((e) => e.chillUntil > window.__dad.game.time && e.hp < 300).length >= 3));
  }

  // spitter: warning on the ground, paint in the air, hits if he stays, misses if he walks
  await clear();
  await page.evaluate(() => { window.__put('dilo', 7, 1); });
  check(`${dad}: spitter warns`, await shot('spitter', () => window.__dad.combat.globs.some((g) => window.__dad.game.time - g.at > 0.45)));
  check(`${dad}: paint hits who stays`, await until(page, () => window.__dad.combat.hp < 100));
  await clear();
  await page.evaluate(() => { window.__put('dilo', 7, 1); });
  await until(page, () => window.__dad.combat.globs.length);
  await page.keyboard.down('a');
  await until(page, () => window.__dad.combat.blasts.some((b) => b.kind === 'paint'));
  await page.keyboard.up('a');
  check(`${dad}: paint misses who walks`, await page.evaluate(() => window.__dad.combat.hp === 100));

  // bomber: goes off by itself, takes the others with it
  await clear();
  await page.evaluate(() => { window.__put('bomber', 4, 0); window.__near = window.__put('compy', 1.6, 0.6, { hp: 30, stun: 1e9 }); });
  check(`${dad}: bomber warns`, await shot('bomber', () => window.__dad.enemies.some((e) => e.type === 'bomber' && e.state === 'attack' && e.t > 0.6)));
  await shot('bomber-blast', () => window.__dad.combat.blasts.some((b) => b.kind === 'fire' && window.__dad.game.time - b.at > 0.12));
  check(`${dad}: bomber hurts dad and dinosaurs`, await page.evaluate(() => window.__dad.combat.hp < 100 && window.__near.hp <= 0));

  // salesman: lane, then the run; walking sideways saves him
  await clear();
  await page.evaluate(() => { window.__put('pachy', 7, 0); });
  check(`${dad}: charge warns`, await shot('charge', () => window.__dad.enemies.some((e) => e.state === 'charge' && e.t > 0.55)));
  await page.keyboard.down('w');
  await until(page, () => window.__dad.enemies.some((e) => e.type === 'pachy' && e.active && e.state !== 'charge'));
  await page.keyboard.up('w');
  check(`${dad}: charge can be dodged`, await page.evaluate(() => window.__dad.combat.hp === 100), `health ${await page.evaluate(() => window.__dad.combat.hp)}`);

  // caller brings more
  await clear();
  await page.evaluate(() => { window.__put('caller', 8, 1); });
  check(`${dad}: caller calls`, await until(page, () => window.__dad.enemies.filter((e) => e.active && e.type === 'compy').length >= 3));
  await shot('caller', () => window.__dad.combat.blasts.some((b) => b.kind === 'call' && window.__dad.game.time - b.at > 0.25));
  // status effects: fire hurts over time, fire on a chilled one bursts into steam
  await clear();
  await page.evaluate(async () => {
    window.__combat = await import('/src/game/combat.js');
    window.__a = window.__put('raptor', 5, 2, { stun: 1e9, hp: 500 });
    window.__b = window.__put('raptor', 5, -3, { stun: 1e9, hp: 500 });
    window.__combat.ignite(window.__a);
    window.__combat.chill(window.__b, 3);
    window.__combat.ignite(window.__b);
  });
  check(`${dad}: steam where fire meets ice`, await page.evaluate(() => window.__b.hp < 500 && window.__a.hp >= 480));
  await page.waitForTimeout(1300);
  check(`${dad}: fire keeps burning`, await page.evaluate(() => window.__a.hp <= 488));

  // evolutions: only offered to the right dad and once the parts are there
  const parts = dad === 'alex' ? ['shells', 'shells', 'grill', 'hands', 'hands', 'birds'] : ['shells', 'shells', 'birds', 'hands', 'hands', 'joke'];
  const evolutions = dad === 'alex' ? ['dragon', 'barrels'] : ['chain', 'freezer'];
  await page.evaluate(async (mine) => {
    const { xpNeed } = await import('/src/game/progress.js');
    for (const id of mine) window.__dad.takeUpgrade(id);
    window.__dad.progress.xp = xpNeed(window.__dad.progress.level);
    window.__dad.progress.sitting = true; // the cards at once, not in the next quiet moment
  }, parts);
  await page.waitForSelector('.levelup button');
  const offered = await page.evaluate(() => [...window.__dad.progress.choices]);
  check(`${dad}: evolution is offered`, offered.some((id) => evolutions.includes(id)), offered.join(' '));
  await page.screenshot({ path: `screenshots/skills/${dad}-cards.png` });
  await page.keyboard.press('1');
  await page.waitForSelector('.levelup', { state: 'detached' });
  await clear();
  // Back to the spawn point, which has room on all sides: the steps above walk him to wherever the frame rate
  // takes him, and next to a wall some of the targets stand behind it.
  await page.evaluate(async () => {
    const { placeWalker } = await import('/src/game/physics.js');
    const { MAP } = await import('/src/level/maps/index.js');
    placeWalker(0, MAP.spawn[0], MAP.spawn[2]);
  });
  await page.waitForTimeout(300);
  await page.evaluate((mine) => {
    const { stats, takeUpgrade } = window.__dad;
    for (const id of mine) takeUpgrade(id);
    stats.damage = 6; stats.grill = 0; stats.joke = 0;
    // the two behind are further off than the nearest in front, so which group he faces is not a toss-up
    for (const [r, u] of [[4, 0], [5, 1.2], [5, -1.4], [6.4, 0.3], [7, 2], [-5, 0], [-6, 1]]) window.__put('raptor', r, u, { stun: 1e9, hp: 400 });
  }, evolutions);
  await page.waitForTimeout(700);
  await shot('evolved', () => { const { combat, game } = window.__dad, age = game.time - combat.volley.at; return age > 0.03 && age < 0.09; });
  const hurt = await page.evaluate(() => {
    const live = window.__dad.enemies.filter((e) => e.active && e.state !== 'die');
    return { hit: live.filter((e) => e.hp < 400).length, fire: live.filter((e) => e.burnUntil > 0).length, cold: live.filter((e) => e.chillUntil > 0).length };
  });
  check(`${dad}: evolutions work`, hurt.hit >= 5 && (dad === 'alex' ? hurt.fire >= 5 : hurt.cold >= 1), JSON.stringify(hurt));

  // escape: arrows show the way, the minivan waits
  await clear();
  await page.keyboard.down('w');
  await page.waitForTimeout(1500);
  await page.keyboard.up('w');
  await page.evaluate(() => { for (const f of Object.values(window.__dad.game.flags)) Object.assign(f, { raised: true, progress: 10 }); });
  check(`${dad}: escape starts`, await until(page, () => window.__dad.combat.escape));
  await page.waitForTimeout(700);
  await shot('escape', () => true);
  await page.evaluate(() => { const { combat, game } = window.__dad; combat.escape.x = game.player.position.x; combat.escape.z = game.player.position.z; });
  check(`${dad}: minivan saves the night`, await until(page, () => window.__dad.combat.won));

  check(`${dad}: console clean`, !errors.length, errors.slice(0, 3).join(' | '));
  await page.close();
}
await browser.close();
await server.close();
console.log(failed ? `${failed} checks failed` : 'all passed');
process.exit(failed ? 1 : 0);
