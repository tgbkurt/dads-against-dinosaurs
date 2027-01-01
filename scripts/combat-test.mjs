// Combat test.  Usage: npm run test:combat
// Gangs wait and wake up, the dad fires and kills, waves come, dinosaurs hit back, the flag waits
// while the zone is contested, lose and win screens, automatic aim, level-up cards, safe zone,
// extra weapons, boss warning. The parts run side by side.
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

mkdirSync('screenshots/combat', { recursive: true });

const server = await createServer({ server: { port: 5199, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`);
};

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.goto(`${base}?${query.includes('aim=') ? '' : 'aim=auto&'}fx=low&partner=0&${query}`, { timeout: 180000 });
  await page.waitForFunction(() => window.__dad?.game.time > 0.5 && !document.querySelector('.loading'), null, { timeout: 180000 }).catch((e) => { console.log(page.errors); throw e; });
  return page;
}
// A "player" that takes the first card; cards pause the game, so the long parts need it.
const autoPick = (page) => page.evaluate(() => { setInterval(() => document.querySelector('.levelup button')?.click(), 150); });
const state = (page) => page.evaluate(() => {
  const { combat, enemies, game } = window.__dad;
  const live = enemies.filter((e) => e.active && e.state !== 'die');
  return {
    hp: combat.hp, kills: combat.kills, dead: combat.dead, won: combat.won, time: game.time,
    waiting: live.filter((e) => e.state === 'wait').length, chasing: live.filter((e) => e.state !== 'wait').length,
    flags: Object.values(game.flags).filter((f) => f.raised).length,
  };
});
const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 180000, polling: 50 }).then(() => true, () => false);

// PAGES=2 opens at most two game pages at once, for when memory is short
const runs = [
...['trout-lake', 'kitsilano', 'chinatown', 'downtown', 'gastown', 'granville', 'stanley'].map((id) => async () => {
  const page = await open(`map=${id}`);
  const start = await state(page);
  check(`${id}: gangs wait on the route`, start.waiting >= 15 && start.chasing === 0, `${start.waiting} waiting`);
  check(`${id}: console clean`, !page.errors.length, page.errors.join(' | '));
  await page.close();
}),

// gang: spawn next to one, it wakes up, the dad kills
async () => {
  const page = await open('map=trout-lake&at=-18,33');
  await autoPick(page);
  check('gang wakes up', await until(page, () => window.__dad.enemies.some((e) => e.active && e.state === 'chase')));
  check('dad kills', await until(page, () => window.__dad.combat.kills >= 2));
  await page.screenshot({ path: 'screenshots/combat/gang.png' });
  await page.evaluate(async () => {
    window.__dad.stats.damage = 0;
    const { spawn } = await import('/src/game/combat.js'), p = window.__dad.game.player.position;
    for (let i = 0; i < 4; i++) spawn('compy', p.x + 3, p.z + i); // the gang may be gone by now, and nothing else roams
  });
  check('dinosaurs hit back', await until(page, () => window.__dad.combat.hurtAt > 0), `health ${(await state(page)).hp.toFixed(0)}`);
  check('console clean (fight)', !page.errors.length, page.errors.join(' | '));
  await page.close();
},

// wave: stand on the flag, cannot die, the flag must still go up
async () => {
  const page = await open('map=trout-lake&at=7,37');
  await autoPick(page);
  await page.evaluate(() => { setInterval(() => { window.__dad.combat.hp = 100; }, 100); });
  check('wave comes', await until(page, () => window.__dad.enemies.filter((e) => e.active && e.state === 'chase').length >= 5));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'screenshots/combat/wave.png' });
  check('flag goes up once the wave is cleared', await until(page, () => window.__dad.game.flags.beach.raised), JSON.stringify(await state(page)));
  check('console clean (wave)', !page.errors.length, page.errors.join(' | '));
  await page.close();
},

// last flag: count the others as raised, the boss comes
async () => {
  const boss = await open('map=trout-lake&at=45.5,-50');
  await autoPick(boss);
  const others = await boss.evaluate(async () => {
    const { game } = window.__dad, { MAP } = await import('/src/level/maps/index.js');
    const rest = MAP.zones.filter((z) => !z.final);
    for (const { id } of rest) Object.assign(game.flags[id], { raised: true, progress: 10 });
    for (const id of ['shells', 'shells', 'shells', 'hands', 'hands']) window.__dad.takeUpgrade(id); // a dad who made it to the end
    setInterval(() => { window.__dad.combat.hp = 100; }, 100);
    return rest.length;
  });
  check('boss comes', await until(boss, () => window.__dad.combat.boss?.active));
  check('boss warns before it hits', await until(boss, () => { const b = window.__dad.combat.boss; return b.state === 'attack' && !b.struck && b.t > 0.5; }));
  await boss.screenshot({ path: 'screenshots/combat/boss.png' });
  check('last flag stays down while the boss lives', (await state(boss)).flags === others);
  check('escape starts after the last flag', await until(boss, () => window.__dad.combat.escape && !window.__dad.combat.won), JSON.stringify(await state(boss)));
  await boss.waitForTimeout(3000);
  await boss.screenshot({ path: 'screenshots/combat/escape.png' });
  check('the pack comes after him', await until(boss, () => window.__dad.enemies.filter((e) => e.active && e.state !== 'die').length >= 5));
  await boss.evaluate(() => { const { combat, game } = window.__dad; combat.escape.x = game.player.position.x; combat.escape.z = game.player.position.z; }); // the minivan comes to him
  check('map is saved once he is in the minivan', await until(boss, () => window.__dad.combat.won), JSON.stringify(await state(boss)));
  await boss.screenshot({ path: 'screenshots/combat/won.png' });
  check('console clean (boss)', !boss.errors.length, boss.errors.join(' | '));
  await boss.close();
},

// automatic aim, card, extra weapon and safe zone: dinosaurs are placed by hand
...['alex', 'murat'].map((dad) => async () => {
  const page = await open(`map=trout-lake&dad=${dad}`);
  const setup = (angles) => page.evaluate((list) => { // one motionless compy at each given angle around the dad
    const { game, enemies, combat, stats } = window.__dad;
    combat.trickleAt = Infinity;
    for (const e of enemies) Object.assign(e, { active: false, state: 'off' });
    const { x, z } = game.player.position;
    const h = game.player.heading = 0;
    window.__placed = list.map((deg, i) => {
      const a = h + (deg * Math.PI) / 180, d = stats.range * (0.6 + i * 0.15); // the first one is the nearest, so he aims at it
      return Object.assign(enemies.filter((e) => e.type === 'compy')[i], { active: true, state: 'chase', stun: 1e9, hp: 14, t: 0, gang: -1, x: x + Math.sin(a) * d, z: z + Math.cos(a) * d });
    });
    // who is down in the very frame the first one falls
    window.__first = null;
    const placed = window.__placed;
    const look = () => { if (placed[0].hp <= 0) window.__first = placed.map((e) => e.hp <= 0); else requestAnimationFrame(look); };
    look();
  }, angles);

  // The nearest one straight ahead, one 25 degrees to its side. Alex's spray hits both, Murat's bolt only the one ahead.
  // Read in the same frame as the first kill: a standing dad then turns to the other one and shoots it too.
  await setup([0, 25]);
  await until(page, () => window.__first);
  const first = await page.evaluate(() => window.__first ?? []);
  check(`${dad}: shot width`, first[0] && first[1] === (dad === 'alex'), JSON.stringify(first));
  // one behind: he turns and hits it by himself, also while running the other way
  await setup([180]);
  check(`${dad}: turns around while standing`, await until(page, () => window.__placed[0].hp <= 0));
  await page.keyboard.down('w');
  await page.waitForTimeout(300);
  await setup([45]); // straight down on screen, he runs up
  const ran = await page.evaluate(() => ({ x: window.__dad.game.player.position.x, z: window.__dad.game.player.position.z }));
  const shotBehind = await until(page, () => window.__placed[0].hp <= 0);
  const now = await page.evaluate(() => ({ x: window.__dad.game.player.position.x, z: window.__dad.game.player.position.z }));
  await page.keyboard.up('w');
  check(`${dad}: shoots behind while running away`, shotBehind && now.x + now.z <= ran.x + ran.z);

  // of two at a similar distance the dangerous one comes first
  const first2 = await page.evaluate(() => {
    const { game, enemies, combat, stats } = window.__dad;
    for (const e of enemies) Object.assign(e, { active: false, state: 'off' });
    combat.target = null; stats.damage = 0;
    const { x, z } = game.player.position;
    Object.assign(enemies.find((e) => e.type === 'compy'), { active: true, state: 'chase', stun: 1e9, hp: 14, x: x + 4, z });
    Object.assign(enemies.find((e) => e.type === 'pachy'), { active: true, state: 'chase', stun: 1e9, hp: 90, x: x - 5, z });
    return new Promise((ok) => setTimeout(() => { stats.damage = 16; ok(combat.target?.type); }, 400));
  });
  check(`${dad}: dangerous dinosaur first`, first2 === 'pachy', first2);

  // collecting caps opens the cards, the game pauses, the choice changes the dad
  await page.evaluate(async () => { const { xpNeed } = await import('/src/game/progress.js'); window.__dad.progress.xp = xpNeed(window.__dad.progress.level); });
  await page.waitForSelector('.levelup button');
  const cards = await page.locator('.levelup .poster').count();
  const t0 = (await state(page)).time;
  await page.waitForTimeout(400);
  check(`${dad}: game pauses while cards are open`, cards === 3 && (await state(page)).time === t0, `${cards} cards`);
  await page.screenshot({ path: `screenshots/combat/cards-${dad}.png` });
  await page.keyboard.press('2');
  await page.waitForSelector('.levelup', { state: 'detached' });
  check(`${dad}: card can be chosen`, await until(page, (t) => window.__dad.game.time > t && Object.keys(window.__dad.progress.owned).length === 1, t0));

  // extra weapons: sandals and grill hit the dinosaur behind, not only the gun
  await page.evaluate(() => {
    for (const id of ['sandals', 'sandals', 'sandals', 'grill', 'joke']) window.__dad.takeUpgrade(id);
    window.__dad.stats.damage = 0;
  });
  await setup([170, 190, 180]);
  await page.evaluate(() => { const { player } = window.__dad.game; for (const e of window.__placed) { e.x = (e.x + player.position.x * 2) / 3; e.z = (e.z + player.position.z * 2) / 3; e.stun = 0; e.hp = 1e6; } });
  check(`${dad}: joke freezes`, await until(page, () => window.__dad.combat.jokeAt > 0 && window.__placed.some((e) => e.stun > 0)));
  await page.screenshot({ path: `screenshots/combat/weapons-${dad}.png` });
  await page.evaluate(() => { for (const e of window.__placed) e.hp = 14; });
  check(`${dad}: extra weapons kill`, await until(page, () => window.__placed.every((e) => e.hp <= 0) && window.__dad.combat.grillAt > 0));

  // safe zone: health fills at once while near it
  await page.evaluate(async () => {
    const { MAP } = await import('/src/level/maps/index.js');
    const { game, combat } = window.__dad, { x, z } = game.player.position;
    Object.assign(MAP.zones[0], { x, z });
    game.flags[MAP.zones[0].id].raised = true;
    combat.hp = 20;
    combat.hurtAt = game.time;
  });
  check(`${dad}: safe zone heals`, await until(page, () => window.__dad.combat.hp > 40 && window.__dad.game.time - window.__dad.combat.hurtAt < 2.5));
  check(`${dad}: console clean`, !page.errors.length, page.errors.join(' | '));
  await page.close();
}),

// the mouse points the gun: he fires only at what is inside the cone, whichever way he walks
...['alex', 'murat'].map((dad) => async () => {
  const page = await open(`map=trout-lake&dad=${dad}&aim=mouse`);
  await page.evaluate(() => {
    const { game, enemies, combat, stats } = window.__dad;
    combat.trickleAt = Infinity;
    stats.damage = 5; stats.push = 0;
    for (const e of enemies) Object.assign(e, { active: false, state: 'off' });
    const { x, z } = game.player.position, raptors = enemies.filter((e) => e.type === 'raptor');
    const put = (i, dx, dz) => Object.assign(raptors[i], { active: true, state: 'chase', stun: 1e9, hp: 500, t: 0, gang: -1, elite: false, pushX: 0, pushZ: 0, x: x + dx, z: z + dz });
    window.__right = put(0, 3.5, -3.5); window.__left = put(1, -2.5, 2.5); // on screen: right and left of him, the left one nearer
  });
  const health = () => page.evaluate(() => [window.__left.hp, window.__right.hp]);
  await page.mouse.move(640, 60); // up: nobody there
  await page.waitForTimeout(500);
  const before = await health();
  await page.waitForTimeout(900);
  const none = await health();
  check(`${dad}: nobody in the cone, no shot`, none[0] === before[0] && none[1] === before[1], JSON.stringify([before, none]));
  await page.mouse.move(1000, 360);
  check(`${dad}: fires where the mouse points`, await until(page, (hp) => window.__right.hp < hp, none[1]));
  await page.screenshot({ path: `screenshots/combat/${dad}-mouse.png` });
  check(`${dad}: leaves the nearer one behind him alone`, (await health())[0] === none[0]);
  await page.keyboard.down('a'); // walks left, still points right
  await page.waitForTimeout(400);
  const heading = await page.evaluate(() => window.__dad.game.player.heading);
  await page.keyboard.up('a');
  check(`${dad}: points at the mouse while walking away from it`, Math.sin(heading) > 0.4 && Math.cos(heading) < -0.4, heading.toFixed(2));
  check(`${dad}: console clean (mouse)`, !page.errors.length, page.errors.join(' | '));
  await page.close();
}),

// death
async () => {
  const page = await open('map=trout-lake&at=-18,44');
  await autoPick(page); // on a busy PC he can level up first, and open cards pause the game
  await page.evaluate(() => { window.__dad.stats.damage = 0; window.__dad.combat.hp = 1; }); // no kills: he must not clear the gang
  check('losing when health runs out', await until(page, () => window.__dad.combat.dead), JSON.stringify(await state(page)));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'screenshots/combat/died.png' });
  check('try again button', await page.locator('.end button').first().isVisible());
  await page.close();
},
];
let next = 0;
await Promise.all(Array.from({ length: Number(process.env.PAGES) || runs.length }, async (_, i) => {
  await new Promise((ok) => { setTimeout(ok, i * 400); });
  while (next < runs.length) await runs[next++]();
}));

await browser.close();
await server.close();
console.log(failed ? `${failed} checks failed` : 'all passed');
process.exit(failed ? 1 : 0);
