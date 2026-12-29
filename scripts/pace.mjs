// Pace of the flag stands without a browser: a dad who cannot be hurt stands in the ring and fires by himself.
// Per flag: how long the stand takes, how long nothing is near him, how long the flag stands still or is slowed.
// Usage: node scripts/pace.mjs [runs]
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const runs = Number(process.argv[2] ?? 5);
// one game state per process: each map and run gets its own
if (!process.argv[3]) {
  const { spawnSync } = await import('node:child_process');
  for (const map of ['trout-lake', 'kitsilano', 'downtown', 'chinatown']) {
    const all = Array.from({ length: runs }, () => JSON.parse(spawnSync(process.execPath, [fileURLToPath(import.meta.url), '1', map], { encoding: 'utf8' }).stdout));
    console.log(map.padEnd(11), all[0].map((_, i) => { const avg = (k) => all.reduce((a, r) => a + r[i][k], 0) / runs; return `flag ${i + 1}: ${avg('seconds').toFixed(0)} s, quiet ${avg('quiet').toFixed(1)}, stopped ${avg('stopped').toFixed(1)}, slowed ${avg('slowed').toFixed(1)}`; }).join(' | '));
  }
} else {
  const map = process.argv[3];
  globalThis.window = { location: { search: `?map=${map}&dad=alex&aim=auto` } };
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
  const load = (name) => server.ssrLoadModule(`/src/${name}.js`);
  const { game } = await load('game/state');
  const { MAP } = await load('level/maps/index');
  const C = await load('game/combat');
  const { progress, choose } = await load('game/progress');
  const { resetFlags, updateFlags } = await load('game/flags');
  const { dads } = await load('game/dads');
  const { aimDad } = await load('game/aim');
  const { combat, enemies } = C;
  const zones = MAP.zones.filter((z) => !z.final);
  const sum = zones.map(() => ({ seconds: 0, quiet: 0, stopped: 0, slowed: 0 }));
  for (let run = 0; run < runs; run++) {
    resetFlags(MAP);
    enemies.length = 0;
    C.resetCombat();
    for (const e of enemies) e.active = false;
    const step = () => {
      game.time += 1 / 30;
      for (const d of dads) { d.self.hp = d.stats.maxHp; aimDad(d, 1 / 30); }
      C.updateCombat(1 / 30);
      updateFlags(MAP, 1 / 30);
      while (progress.choices) choose(progress.choices[0]);
      game.choosing = false;
    };
    for (const [i, zone] of zones.entries()) {
      const stand = () => { game.player.position.set(zone.x, 0, zone.z); dads[1]?.body.position.set(zone.x + 1, 0, zone.z); };
      stand();
      game.flags[zone.id].raised = true;
      for (let n = 0; n < 45; n++) step();
      game.flags[zone.id].raised = false;
      combat.queue.length = 0;
      for (const e of enemies) e.active = false;
      const began = game.time, s = sum[i];
      for (let n = 0; n < 30 * 90 && !game.flags[zone.id].raised; n++) {
        stand();
        const before = game.flags[zone.id].progress;
        step();
        const gain = game.flags[zone.id].progress - before;
        if (!enemies.some((e) => e.active && e.state !== 'die' && e.state !== 'wait' && Math.hypot(e.x - zone.x, e.z - zone.z) < 16)) s.quiet += 1 / 30 / runs;
        if (gain <= 0) s.stopped += 1 / 30 / runs; else if (gain < 0.9 / 30) s.slowed += 1 / 30 / runs;
      }
      s.seconds += (game.time - began) / runs;
    }
  }
  console.log(JSON.stringify(sum));
  await server.close();
}
process.exit(0);
