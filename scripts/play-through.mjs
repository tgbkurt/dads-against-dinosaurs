// Plays every map in the real game, from the start to the minivan, by pressing real keys and moving the mouse.
// Usage: npm run test:play [-- map ...]   Pictures: screenshots/through/. Takes about five minutes.
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

mkdirSync('screenshots/through', { recursive: true });
const server = await createServer({ server: { port: 5195, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const picked = process.argv.slice(2);
const maps = picked.length ? picked : ['trout-lake', 'kitsilano', 'downtown', 'chinatown', 'gastown', 'granville', 'stanley'];
let failed = 0;

await Promise.all(maps.map(async (map, n) => {
  const dad = n % 2 ? 'murat' : 'alex';
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?map=${map}&dad=${dad}&fx=low`, { timeout: 180000 });
  await page.waitForFunction(() => window.__dad?.game.time > 0.5 && !document.querySelector('.loading'), null, { timeout: 180000 });
  await page.evaluate(async () => {
    const { game, combat, enemies, stats, progress, dads: [, partner] } = window.__dad;
    const { MAP } = await import('/src/level/maps/index.js');
    const { world } = await import('/src/game/world.js');
    const { HALF } = await import('/src/level/maps/builder.js'); // half the map's width: 70, more on a big one
    const S = 0.5, N = HALF * 4 + 1, walls = MAP.colliders.slice(1), free = new Uint8Array(N * N);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = i * S - HALF, z = j * S - HALF;
      free[i * N + j] = !walls.some((c) => (c.r !== undefined ? Math.hypot(x - c.x, z - c.z) < c.r + 0.45 : Math.abs(x - c.x) < c.hx + 0.45 && Math.abs(z - c.z) < c.hz + 0.45));
    }
    const { gates, rewards } = await import('/src/game/gates.js');
    const plain = free.slice();
    let opened = -1;
    const block = () => {
      const now = gates.filter((g) => g.open).length;
      if (now === opened) return;
      opened = now;
      made.clear();
      free.set(plain);
      for (const g of gates) if (!g.open) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (Math.abs(i * S - HALF - g.x) < g.w / 2 + 0.45 && Math.abs(j * S - HALF - g.z) < g.d / 2 + 0.45) free[i * N + j] = 0;
    };
    const cell = (x, z) => Math.round((x + HALF) / S) * N + Math.round((z + HALF) / S);
    const made = new Map();
    const path = (tx, tz) => {
      const key = cell(tx, tz);
      if (!made.has(key)) {
        const f = new Int32Array(N * N).fill(-1), q = [key];
        f[key] = 0;
        for (let h = 0; h < q.length; h++) for (const d of [N, -N, 1, -1]) { const k = q[h] + d; if (free[k] && f[k] < 0) { f[k] = f[q[h]] + 1; q.push(k); } }
        made.set(key, f);
      }
      return made.get(key);
    };
    const held = new Set();
    const key = (code, on) => { if (on === held.has(code)) return; if (on) held.add(code); else held.delete(code); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true })); };
    const tap = (code) => { document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); };
    const log = window.__log = { jobs: 0, dashes: 0, stuck: 0, downs: 0, partnerDowns: 0, warps: 0, farSeconds: 0, stuckAt: [] };
    const seen = { x: 0, z: 0 };
    // the mouse goes to the nearest dinosaur, about three times a second and a little beside it, like a hand would
    const hand = { x: 0, y: 0, at: 0, off: 0, e: null };
    const point = (p) => {
      if (game.time >= hand.at || !hand.e?.active || hand.e.state === 'die') {
        const reach = (e) => Math.hypot(e.x - p.x, e.z - p.z);
        const all = enemies.filter((e) => e.active && e.state !== 'die' && reach(e) < stats.range + 3).sort((a, b) => (a.state === 'wait') - (b.state === 'wait') || reach(a) - reach(b));
        Object.assign(hand, { at: game.time + 0.3, off: (Math.random() - 0.5) * 0.2, e: all[0] ?? null });
      }
      if (!hand.e) return;
      const a = Math.atan2(hand.e.x - p.x, hand.e.z - p.z) + hand.off, dx = Math.sin(a), dz = Math.cos(a);
      const x = (dx - dz) * Math.SQRT1_2 * 200, y = (dx + dz) * Math.SQRT1_2 * 200 * 0.77; // on screen, from the middle
      hand.x += (x - hand.x) * 0.3; hand.y += (y - hand.y) * 0.3;
      window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: innerWidth / 2 + hand.x, clientY: innerHeight / 2 + hand.y }));
    };
    let last = { x: 0, z: 0, at: 0 }, nudge = 0;
    window.__bot = setInterval(() => {
      if (progress.choices) { document.querySelector('.levelup .poster')?.click(); return; }
      if (combat.dead || combat.won) { for (const c of [...held]) key(c, false); return; }
      block();
      const p = game.player.position;
      point(p);
      if (partner) { // how well the second dad keeps up
        const q = partner.body.position, away = Math.hypot(q.x - p.x, q.z - p.z);
        if (seen.x && Math.hypot(q.x - seen.x, q.z - seen.z) > 6) log.warps++;
        seen.x = q.x; seen.z = q.z;
        if (away > 8) log.farSeconds += 0.033;
        if (partner.self.down && !seen.p) log.partnerDowns++;
        if (combat.down && !seen.d) log.downs++;
        seen.p = partner.self.down; seen.d = combat.down;
      }
      const { job } = world;
      const zone = MAP.zones.find((z) => !z.final && !game.flags[z.id].raised && path(z.x, z.z)[cell(p.x, p.z)] >= 0) ?? MAP.zones.find((z) => !game.flags[z.id].raised);
      // by the way there, not in a straight line: across a fence a stash can be a long walk, and he would dither
      const stash = rewards.find((r) => { const steps = r.taken ? -1 : path(r.x, r.z)[cell(p.x, p.z)]; return steps >= 0 && steps * 0.5 < 36; });
      log.stashes = rewards.filter((r) => r.taken).length;
      const goal = (partner?.self.down && partner.body.position) || (combat.escape ?? stash ?? (job && !job.elite && log.jobs < 2 ? job : zone));
      log.jobs = world.done;
      const near = enemies.filter((e) => e.active && e.state !== 'die' && e.state !== 'wait').map((e) => ({ e, d: Math.hypot(e.x - p.x, e.z - p.z) })).filter((q) => q.d < 7);
      let dx = 0, dz = 0;
      const danger = combat.warnings.find((w) => w.r && Math.hypot(w.x - p.x, w.z - p.z) < w.r + 0.4);
      if (near.length >= 4) tap('KeyE');
      if (danger) { dx = p.x - danger.x || 0.1; dz = p.z - danger.z; if (game.time > danger.until - 0.35) { tap('Space'); log.dashes++; } }
      else if (near.filter((q) => q.d < 2.4).length >= 3) for (const q of near) { dx += (p.x - q.e.x) / q.d ** 2; dz += (p.z - q.e.z) / q.d ** 2; }
      else if (goal && Math.hypot(goal.x - p.x, goal.z - p.z) > 1) {
        const f = path(goal.x, goal.z), here = cell(p.x, p.z);
        let best = Infinity;
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = here + i * N + j; if (f[k] >= 0 && f[k] < best) { best = f[k]; dx = Math.floor(k / N) * S - HALF - p.x; dz = (k % N) * S - HALF - p.z; } }
      }
      // caught on a corner: a short step sideways
      if (Math.hypot(p.x - last.x, p.z - last.z) > 0.4 || !held.size) last = { x: p.x, z: p.z, at: game.time };
      else if (game.time - last.at > 1.2) { nudge = game.time + 0.5; last.at = game.time; log.stuck++; log.stuckAt.push({ at: [p.x, p.z, goal.x, goal.z].map((v) => +v.toFixed(1)), keys: [...held].join(' '), near: near.map((q) => `${q.e.type} ${q.d.toFixed(1)}`), danger: !!danger }); } // where he stood and was heading, what was held down and who stood around him
      if (game.time < nudge) [dx, dz] = [dz, -dx];
      const right = (dx - dz) * Math.SQRT1_2, up = (-dx - dz) * Math.SQRT1_2, len = Math.hypot(right, up) || 1;
      key('KeyD', right / len > 0.38); key('KeyA', right / len < -0.38); key('KeyW', up / len > 0.38); key('KeyS', up / len < -0.38);
    }, 33);
  });
  const wait = (fn, ms) => page.waitForFunction(fn, null, { timeout: ms, polling: 100 }).then(() => true, () => false);
  await wait(() => window.__dad.combat.escape || window.__dad.combat.dead, 420000);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `screenshots/through/${map}-escape.png` });
  await wait(() => window.__dad.combat.won || window.__dad.combat.dead, 90000);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `screenshots/through/${map}-end.png` });
  const end = await page.evaluate(() => { const { combat, game, progress } = window.__dad; return { won: combat.won, dead: combat.dead, time: Math.round(game.time), level: progress.level, kills: combat.kills, hurtBy: combat.hurtBy, partnerCards: Object.keys(window.__dad.dads[1]?.build.owned ?? {}).length, ...window.__log }; });
  const ok = end.won && !errors.length;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS ' : 'FAIL '} ${map} ${dad} ${JSON.stringify(end)} ${errors.slice(0, 2).join(' | ')}`);
  await page.close();
}));
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
