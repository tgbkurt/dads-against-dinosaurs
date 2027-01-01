// Behaviour test for src/game/ai: checks the rules of docs/ai-behaviour.md without a browser.
// Usage: npm run test:ai. The game logic is bundled once and every check starts from a fresh copy of it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const cache = at('node_modules/.cache/dad-ai');
mkdirSync(cache, { recursive: true });
const names = ['game/state', 'level/maps/index', 'game/combat', 'game/progress', 'game/world', 'game/flags', 'game/gates', 'game/dads', 'game/partner', 'game/aim', 'game/skills', 'game/ai/nav', 'game/waves', 'config'];
writeFileSync(`${cache}/entry.js`, names.map((n) => `export * from ${JSON.stringify(at(`src/${n}.js`))};`).join('\n'));
const bundle = await rolldown({ input: `${cache}/entry.js`, external: ['three'], transform: { define: { 'import.meta.env.DEV': 'false' } } });
const out = `${cache}/bundle-${process.pid}.mjs`; // under node_modules, so that it finds the packages and a stopped run leaves nothing in the project
await bundle.write({ file: out, format: 'esm' });
await bundle.close();

let failed = 0, copies = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };
const DT = 1 / 30;

/** A fresh game. `quiet`: without gangs, waves and packs, so that a check only has what it places itself. */
async function start(map, { quiet = true } = {}) {
  globalThis.window = { location: { search: `?map=${map}&dad=alex` } };
  const g = { ...await import(`${pathToFileURL(out).href}?copy=${copies++}`) };
  g.resetFlags(g.MAP);
  g.resetCombat();
  g.lead.body.position.set(...g.MAP.spawn);
  g.partner.body.position.set(g.MAP.spawn[0] + 1.5, 0, g.MAP.spawn[2]);
  if (quiet) { for (const e of g.enemies) if (e.type !== g.BOSS) Object.assign(e, { active: false, state: 'off' }); g.combat.trickleAt = Infinity; g.combat.camps = []; g.world.nextJob = Infinity; g.vents.length = 0; }
  for (const d of g.dads) d.stats.damage = 0; // nobody falls unless a check wants it
  const open = (x, z) => { const k = g.index(x, z); return k >= 0 && !!g.walk[k]; };
  const walkDad = (d, x, z, speed) => {
    const { position: p, velocity } = d.body, was = [p.x, p.z];
    if (open(p.x + x * speed * DT, p.z)) p.x += x * speed * DT;
    if (open(p.x, p.z + z * speed * DT)) p.z += z * speed * DT;
    velocity.set((p.x - was[0]) / DT, 0, (p.z - was[1]) / DT);
  };
  // `lead`: function giving the lead's direction for this frame
  g.run = (seconds, each = () => {}, leadGoes = () => [0, 0]) => {
    for (let n = 0; n < seconds / DT; n++) {
      if (g.progress.choices) { g.progress.choices = null; g.game.choosing = false; }
      g.game.time += DT;
      const [x, z] = g.lead.self.down ? [0, 0] : leadGoes();
      walkDad(g.lead, x, z, g.PLAYER.speed);
      g.steerPartner(g.partner, g.lead, DT);
      if (!g.partner.self.down) {
        g.updateDash(g.partner);
        const s = g.partner.skills;
        if (s.dashLeft > 0) { walkDad(g.partner, s.dashX, s.dashZ, g.DASH.speed); s.dashLeft -= DT; } else walkDad(g.partner, g.partner.input.move.x, g.partner.input.move.z, g.PLAYER.speed * g.partner.input.rush);
      }
      for (const d of g.dads) g.aimDad(d, DT);
      g.updateCombat(DT);
      g.updateFlags(g.MAP, DT);
      if (each() === true) return true;
    }
    return false;
  };
  g.put = (d, x, z) => { const s = g.openSpot(x, z); d.body.position.set(s[0], 0, s[1]); };
  g.putBoth = (x, z) => { g.put(g.lead, x, z); g.put(g.partner, x + 1.5, z); };
  g.away = (e, d = g.lead) => Math.hypot(e.x - d.body.position.x, e.z - d.body.position.z);
  g.heal = () => { for (const d of g.dads) { d.self.hp = d.stats.maxHp; } };
  g.zone = (id) => g.MAP.zones.find((q) => q.id === id);
  g.raise = (...ids) => { for (const id of ids) Object.assign(g.game.flags[id], { raised: true, progress: 10 }); g.combat.raised = ids.length; };
  return g;
}

try {
  // ---- bosses ----
  for (const map of ['trout-lake', 'kitsilano', 'chinatown', 'downtown', 'gastown', 'granville', 'stanley']) {
    const g = await start(map), last = g.MAP.zones.find((q) => q.final), boss = g.enemies.find((e) => e.type === g.BOSS);
    const far = (e) => Math.hypot(e.x - last.x, e.z - last.z);
    g.raise(...g.MAP.zones.filter((q) => !q.final).map((q) => q.id));
    g.updateFlags(g.MAP, 0);
    for (const gate of g.gates) gate.open = true;
    g.refreshGrid();
    g.putBoth(last.x + 1, last.z + 1);
    const awake = g.run(5, () => { g.heal(); return boss.state !== 'wait'; });
    g.run(3, g.heal);
    // both leave for the spawn point: he goes back to his flag
    g.combat.queue.length = 0;
    for (const e of g.enemies) if (e !== boss) Object.assign(e, { active: false, state: 'off' });
    g.combat.started.delete(last.id);
    g.putBoth(g.MAP.spawn[0], g.MAP.spawn[2]);
    boss.hitAt = -1;
    const start0 = g.openSpot(last.x + 8, last.z + 8);
    [boss.x, boss.z] = start0;
    const home = g.run(25, () => { g.heal(); return far(boss) < 2.2; });
    check(`${map}: boss wakes up and goes back to its flag`, awake && home, `${far(boss).toFixed(1)} m from it`);
  }

  // ---- waiting gangs ----
  for (const map of ['trout-lake', 'kitsilano', 'chinatown', 'downtown', 'gastown', 'granville', 'stanley']) {
    const g = await start(map, { quiet: false }), gangs = g.enemies.filter((e) => e.active && e.gang >= 0 && e.state === 'wait');
    const home = gangs.map((e) => [e.x, e.z]), walked = gangs.map(() => 0);
    for (const d of g.dads) d.body.position.set(500, 0, 500); // nobody anywhere near
    let far = 0, stuck = 0, last = home.map((p) => [...p]);
    g.run(30, () => {
      for (const d of g.dads) d.body.position.set(500, 0, 500);
      gangs.forEach((e, i) => {
        walked[i] += Math.hypot(e.x - last[i][0], e.z - last[i][1]); last[i] = [e.x, e.z];
        far = Math.max(far, Math.hypot(e.x - home[i][0], e.z - home[i][1]));
        if (!g.walk[g.index(e.x, e.z)]) stuck++;
      });
    });
    const moved = walked.filter((d) => d > 1).length;
    check(`${map}: waiting gangs mill about their spot`, gangs.length > 0 && moved > gangs.length * 0.8 && far < 3.2 && !stuck && gangs.every((e) => e.state === 'wait'),
      `${moved} of ${gangs.length} walked about, at most ${far.toFixed(1)} m away${stuck ? `, ${stuck} frames inside a wall` : ''}`);
  }
  {
    const g = await start('trout-lake', { quiet: false }), gang = g.enemies.filter((e) => e.active && e.gang === 0);
    g.run(3);
    g.putBoth(gang[0].x + 6, gang[0].z);
    let woke = null;
    g.partner.skills.nextAbility = 1e9;
    for (const e of gang) e.hp = 1e9; // so that all of them live to run
    const ran = gang.map(() => null);
    g.run(6, () => {
      g.heal();
      if (woke === null && gang[0].state !== 'wait') woke = g.game.time;
      gang.forEach((e, i) => { if (woke !== null && ran[i] === null && e.state === 'chase' && e.speed > 1.2) ran[i] = g.game.time - woke; });
    });
    const times = ran.filter((t) => t !== null), first = Math.min(...times);
    check('a woken gang looks up for a moment before it runs', woke !== null && times.length === gang.length && first > 0.4 && first < 1.2, `first one runs after ${first.toFixed(2)} s, last after ${Math.max(...times).toFixed(2)} s, ${times.length} of ${gang.length} seen running`);
  }

  // ---- gangs ----
  {
    const g = await start('trout-lake', { quiet: false }), gang = g.enemies.filter((e) => e.active && e.gang === 0);
    g.combat.trickleAt = Infinity;
    const [cx, cz] = [gang[0].x, gang[0].z];
    g.putBoth(cx, cz + 8);
    check('gang hears a dad close by', g.run(1, () => gang.every((e) => e.state !== 'wait')));
    const leader = gang.find((e) => e.type === 'raptor'), small = gang.filter((e) => e.type === 'compy');
    g.run(0.4, g.heal);
    const before = small.map((e) => g.away(e, e.foe));
    leader.state = 'die'; leader.t = 0;
    g.run(0.7, g.heal);
    const fled = small.filter((e, i) => e.state !== 'attack' && g.away(e, e.foe) > before[i]).length;
    check('the small ones run when their leader falls', fled >= small.length / 2, `${fled} of ${small.length}`);
  }

  {
    // one who is asleep in the way is walked around, not queued behind (whole crowds once stood still like that)
    const g = await start('trout-lake');
    g.putBoth(48, 18);
    g.run(0.1);
    const p = g.lead.body.position, sleeper = g.spawn('raptor', p.x - 24, p.z, 'wait', 9), e = g.spawn('compy', p.x - 29, p.z);
    g.run(4, g.heal);
    check('a dinosaur walks around a sleeping one', sleeper.state === 'wait' && e.x > sleeper.x + 2, `${(e.x - sleeper.x).toFixed(1)} m past it`);
  }

  // ---- kinds, on the open sports field and beach of Trout Lake ----
  const field = async (type, distance = 10) => {
    const g = await start('trout-lake');
    g.putBoth(48, 18);
    g.run(0.1);
    const p = g.lead.body.position, e = g.spawn(type, p.x - distance, p.z);
    return { g, e, p };
  };
  {
    const { g, e, p } = await field('raptor');
    let side = 0;
    const trace = [];
    g.run(4, () => { g.heal(); if (e.state === 'attack') return true; const q = e.foe?.body.position ?? p; trace.push([e.x - q.x, e.z - q.z, e.ai?.place, e.state].map((v) => (v.toFixed ? +v.toFixed(1) : v)).join(' ')); side = Math.max(side, Math.abs(Math.atan2(e.z - q.z, q.x - e.x))); });
    check('raptor comes from the side', side > 0.45, `${((side * 180) / Math.PI).toFixed(0)} degrees off the straight line`);
    if (process.env.TRACE) console.log(trace.filter((_, i) => i % 6 === 0).join(' | '));
  }
  {
    const { g, e } = await field('bomber', 8);
    for (const d of g.dads) d.stats.push = 0; // it cannot fall here, so shots would push it out of its waiting distance
    g.run(1.5, g.heal);
    const waited = e.state === 'chase' && !e.speed;
    check('bomber waits for a crowd, then runs in anyway', waited && g.run(6, () => { g.heal(); return e.state === 'attack' || e.state === 'die'; }));
  }
  {
    const { g, e } = await field('dilo', 7.5);
    for (const d of g.dads) d.stats.push = 0; // it has to keep its distance by itself, not because shots push it away
    let nearest = 99, threw = false;
    g.run(8, () => { g.heal(); nearest = Math.min(nearest, g.away(e, e.foe)); threw ||= g.combat.globs.length > 0; }, () => [-0.5, 0]);
    check('spitter keeps its distance and throws', threw && nearest > 3, `nearest ${nearest.toFixed(1)} m`);
  }
  {
    // a dad resting in a safe zone is left alone by the spitter; a dad beyond it is not (they once blocked the street)
    const g = await start('downtown');
    g.raise('gallery');
    const q = g.zone('gallery');
    g.putBoth(q.x, q.z);
    const e = g.spawn('dilo', ...g.openSpot(q.x, q.z + 16));
    let inside = false;
    g.run(8, () => { g.heal(); inside ||= g.isSafe(e.x, e.z); });
    check('spitter waits outside a safe zone', !inside);
    g.putBoth(q.x, q.z - 26);
    g.run(0.4, g.heal); // the way to the new place is worked out a few times a second
    const from = g.field[g.index(e.x, e.z)];
    g.run(6, g.heal);
    const to = g.field[g.index(e.x, e.z)];
    check('spitter crosses it when the dads are elsewhere', to < from - 8, `${from} to ${to} steps`);
  }

  // ---- everything arrives: from each raid direction to each flag, on all maps ----
  for (const map of ['trout-lake', 'kitsilano', 'chinatown', 'downtown', 'gastown', 'granville', 'stanley']) {
    const g = await start(map), boss = g.enemies.find((e) => e.type === g.BOSS);
    Object.assign(boss, { active: false, state: 'off' });
    for (const gate of g.gates) gate.open = true;
    g.refreshGrid();
    let late = 0, all = 0;
    const lost = [];
    for (const zone of g.MAP.zones) {
      for (const e of g.enemies) Object.assign(e, { active: false, state: 'off' });
      for (const q of g.MAP.zones) Object.assign(g.game.flags[q.id], { raised: false, progress: 0 });
      g.combat.started = new Set(g.MAP.zones.map((q) => q.id));
      g.combat.moreAt = Infinity;
      g.combat.queue.length = 0;
      g.putBoth(zone.x, zone.z);
      g.run(0.4, g.heal);
      const sent = g.MAP.raids.flatMap((r, i) => ['compy', 'raptor', i % 2 ? 'pachy' : 'dilo', 'bomber'].map((type) => {
        const s = g.openSpot(zone.x - r.dx * 20, zone.z - r.dz * 20);
        return s && g.field[g.index(...s)] >= 0 ? g.spawn(type, ...s) : null;
      })).filter(Boolean);
      const came = new Set();
      g.run(60, () => { g.heal(); for (const e of sent) if (!e.active || e.state === 'die') came.add(e); for (const e of sent) if (g.away(e, e.foe ?? g.lead) < 9.5) came.add(e); return came.size === sent.length; });
      all += sent.length;
      late += sent.length - came.size;
      for (const e of sent) if (!came.has(e)) lost.push(`${zone.id}: ${e.type} ${e.state} at ${e.x.toFixed(0)},${e.z.toFixed(0)}, ${g.field[g.index(e.x, e.z)]} steps, speed ${e.speed.toFixed(1)}`);
    }
    check(`${map}: every dinosaur finds the dads at every flag`, !late, `${all - late} of ${all} ${lost.join('; ')}`);
  }

  // ---- Doug: the second dad against the tail, and his openings ----
  {
    const g = await start('gastown'), last = g.MAP.zones.find((q) => q.final), boss = g.enemies.find((e) => e.type === g.BOSS);
    g.raise(...g.MAP.zones.filter((q) => !q.final).map((q) => q.id));
    g.updateFlags(g.MAP, 0);
    for (const gate of g.gates) gate.open = true;
    g.refreshGrid();
    g.putBoth(last.x + 4, last.z + 4);
    g.combat.moreAt = Infinity;
    let moves = 0, was = null, open = 0, onHim = 0, seen = 0;
    g.run(90, () => {
      g.heal();
      g.combat.queue.length = 0;
      for (const e of g.enemies) if (e !== boss && e.active) Object.assign(e, { active: false, state: 'off' });
      boss.hp = Math.max(boss.hp, 500);
      seen += g.partner.self.hurtBy.doug ?? 0; g.partner.self.hurtBy.doug = 0;
      if (boss.act && boss.act !== was && boss.act.name !== 'rest') { was = boss.act; moves++; }
      if (boss.openUntil > g.game.time && g.away(boss, g.partner) < 9) { open++; if (g.partner.self.target === boss) onHim++; }
    });
    check('second dad gets through Doug\'s moves', moves >= 8 && seen < 60, `${moves} moves, ${seen.toFixed(0)} damage taken`);
    check('second dad shoots at him while he stands open', open > 30 && onHim > open * 0.7, `${onHim} of ${open} frames`);
  }

  // ---- Spino and Theri: the second dad against their moves, the crowd off their marks ----
  for (const map of ['granville', 'stanley']) {
    const g = await start(map), last = g.MAP.zones.find((q) => q.final), boss = g.enemies.find((e) => e.type === g.BOSS);
    g.raise(...g.MAP.zones.filter((q) => !q.final).map((q) => q.id));
    g.updateFlags(g.MAP, 0);
    for (const gate of g.gates) gate.open = true;
    g.refreshGrid();
    g.putBoth(last.x + 4, last.z + 4);
    g.combat.moreAt = Infinity;
    let moves = 0, was = null, hits = 0, open = 0, onHim = 0, small = 0, on = 0;
    const marked = (e, w) => {
      if (w.r !== undefined) return Math.hypot(e.x - w.x, e.z - w.z) < w.r;
      const ox = e.x - w.x, oz = e.z - w.z, along = ox * Math.sin(w.angle) + oz * Math.cos(w.angle);
      return along > 0 && along < w.len && Math.abs(ox * Math.cos(w.angle) - oz * Math.sin(w.angle)) < w.width;
    };
    g.run(120, () => {
      g.heal();
      g.combat.queue.length = 0;
      const crowd = g.enemies.filter((e) => e !== boss && e.active && e.state !== 'die');
      for (const e of crowd) e.hp = 1e9;
      for (let i = crowd.length; i < 20; i++) g.spawn(i % 3 ? 'compy' : 'raptor', ...g.openSpot(last.x + Math.sin(i) * 9, last.z + Math.cos(i) * 9));
      boss.hp = Math.min(Math.max(boss.hp, 500), g.DINOS[boss.type].hp * [1, 0.6, 0.3][Math.floor(g.game.time / 40) % 3]);
      if (g.partner.self.hurtBy[boss.type]) hits++;
      g.partner.self.hurtBy[boss.type] = 0;
      if (boss.act && boss.act !== was && boss.act.name !== 'rest') { was = boss.act; moves++; }
      if (boss.openUntil > g.game.time) { open++; if (g.partner.self.target === boss) onHim++; }
      const marks = g.combat.warnings.filter((w) => w.boss);
      if (marks.length) for (const e of crowd) { small++; if (marks.some((w) => marked(e, w))) on++; }
    });
    check(`${map}: second dad gets through the boss's moves`, moves >= 12 && hits <= 2, `${moves} moves, hit ${hits} times`);
    check(`${map}: second dad shoots the boss while it stands open`, open > 100 && onHim > open * 0.5, `${onHim} of ${open} frames`);
    check(`${map}: the small ones make room on the marks`, on < small * (map === 'granville' ? 0.3 : 0.45), `${Math.round((100 * on) / small)}% of them stand on one`);
  }

  // ---- Overtime: the second dad holds the ring, also while the other one steps out of it for a moment ----
  for (const map of ['trout-lake', 'downtown', 'granville']) {
    const g = await start(map), zone = g.MAP.zones.find((q) => !q.final);
    g.raise(zone.id);
    for (const gate of g.gates) gate.open = true;
    g.refreshGrid();
    g.putBoth(zone.x, zone.z);
    g.run(3);
    g.combat.overtime = { zone: zone.id, name: zone.name, at: g.game.time, progress: 0, seconds: 1e9, away: 0 };
    for (let i = 0; i < 10; i++) g.spawn(i % 3 ? 'compy' : 'raptor', ...g.openSpot(zone.x + Math.sin(i) * 12, zone.z + Math.cos(i) * 12));
    let frames = 0, inside = 0, sat = 0, reached = 0, lost = null;
    const from = g.game.time, inRing = (x, z) => Math.hypot(x - zone.x, z - zone.z) < zone.r;
    g.run(30, () => {
      g.heal();
      g.combat.queue.length = 0;
      frames++;
      const p = g.partner.body.position;
      if (inRing(p.x, p.z)) inside++;
      for (const e of g.enemies) if (e.active && e.state !== 'die') { if (inRing(e.x, e.z)) sat++; if (e.state === 'attack') reached++; }
      lost ??= g.combat.overtimeResult?.why ?? null;
    }, () => { // walks about in the ring, and every eight seconds steps out of it for a moment
      const t = (g.game.time - from) % 8, p = g.lead.body.position, dx = p.x - zone.x, dz = p.z - zone.z, d = Math.hypot(dx, dz) || 1;
      if (t > 7 && d < zone.r + 1.5) return [dx / d, dz / d];
      if (d > zone.r - 1) return [-dx / d, -dz / d];
      return [Math.sin(g.game.time), Math.cos(g.game.time)];
    });
    check(`${map}: second dad holds the ring in Overtime`, inside > frames * 0.95 && !lost, `in it ${Math.round((100 * inside) / frames)}% of the time${lost ? `, lost: ${lost}` : ''}`);
    check(`${map}: the dinosaurs go into the ring after the dads`, sat > 0 && reached > 0, `${(sat / frames).toFixed(1)} in it per frame`);
    g.combat.overtime = null;
  }

  // ---- the wave mode at the Art Gallery: his own side, the other one when needed, repairs, helping up ----
  {
    const g = await start('art-gallery');
    const { waves, barricades, SIEGE } = g, post = (side) => g.MAP.entrances[side].post;
    const me = () => g.partner.body.position, near = (side, d = 4) => Math.hypot(me().x - post(side)[0], me().z - post(side)[1]) < d;
    const calm = () => { // a wave that is on but sends nothing by itself
      for (const e of g.enemies) Object.assign(e, { active: false, state: 'off' });
      Object.assign(waves, { n: 1, state: 'fight', sides: ['west', 'east'], queue: [{ type: 'compy', side: 'none', at: 1e9 }] });
    };
    const attack = (side, n) => {
      const [x, z] = g.MAP.entrances[side].spawns[1];
      for (let i = 0; i < n; i++) Object.assign(g.spawn('compy', x, z + (i % 5) - 2), { side, stun: 1e9, hp: 1e9 });
    };
    const guard = () => { g.heal(); g.put(g.lead, ...post('west')); };
    g.run(0.1); calm(); guard();
    g.run(8, guard);
    check('art gallery: he goes to his own side (east beside Alex)', near('east'), `at ${me().x.toFixed(1)}, ${me().z.toFixed(1)}`);
    attack('west', 3); g.run(8, guard);
    check('art gallery: a few at the other side do not draw him away', near('east'));
    attack('west', 6); g.run(8, guard);
    check('art gallery: a crowd there while his side is quiet brings him over', near('west', 6), `at ${me().x.toFixed(1)}, ${me().z.toFixed(1)}`);
    attack('east', 3); g.run(8, guard);
    check('art gallery: and he is back as soon as his own side is attacked', near('east'), `at ${me().x.toFixed(1)}, ${me().z.toFixed(1)}`);
    calm(); g.lead.self.down = true; g.lead.self.hp = 0; g.put(g.lead, ...post('west'));
    check('art gallery: he crosses the plaza to help the other dad up', g.run(12, () => !g.lead.self.down), `${g.away({ x: me().x, z: me().z }).toFixed(1)} m apart`);
    calm();
    const mine = barricades.find((b) => b.side === 'east');
    g.damage(mine, SIEGE.hp);
    Object.assign(waves, { state: 'rest', at: g.game.time + 20, queue: [] });
    check('art gallery: in the break he rebuilds his own barricade', g.run(15, () => { guard(); return mine.state === 'whole'; }), mine.state);
    g.run(Math.max(0, waves.at - g.game.time - 1), guard);
    check('art gallery: and stands at his post when the next wave starts', near('east'), `at ${me().x.toFixed(1)}, ${me().z.toFixed(1)}`);
  }

  // ---- the second dad ----
  {
    const g = await start('trout-lake');
    g.putBoth(48, 18);
    g.run(1);
    let hits = 0;
    for (let n = 0; n < 12; n++) {
      const { x, z } = g.partner.body.position, until = g.game.time + 0.95;
      g.combat.warnings.push({ x, z, r: 1.5, from: g.game.time, until, by: null });
      g.run(0.93);
      if (Math.hypot(g.partner.body.position.x - x, g.partner.body.position.z - z) < 1.5 + g.HITBOX) hits++;
      g.run(0.6);
    }
    check('second dad walks out of red marks', hits === 0, `hit ${hits} of 12`);

    // the boss moves that need both dads
    const apart = () => Math.hypot(g.partner.body.position.x - g.lead.body.position.x, g.partner.body.position.z - g.lead.body.position.z);
    const duo = (kind, on, r) => { // a mark that follows its dad until it strikes, like bosses.js makes it
      g.putBoth(48, 18); g.run(1.5);
      const w = { x: on.body.position.x, z: on.body.position.z, r, from: g.game.time, at: g.game.time + 2, until: g.game.time + 2, boss: true, by: null, kind, on };
      g.combat.warnings.push(w);
      const from = [g.partner.body.position.x, g.partner.body.position.z];
      g.run(1.97, () => { w.x = on.body.position.x; w.z = on.body.position.z; });
      return { far: Math.hypot(g.partner.body.position.x - w.x, g.partner.body.position.z - w.z), moved: Math.hypot(g.partner.body.position.x - from[0], g.partner.body.position.z - from[1]) };
    };
    g.put(g.partner, g.lead.body.position.x + 9, g.lead.body.position.z);
    const come = duo('together', g.lead, 3.2);
    check('second dad runs into the shared circle', come.far < 3.2, `${come.far.toFixed(1)} m from its middle`);
    g.run(1);
    const still = duo('together', g.partner, 3.2).moved;
    check('second dad stands still when the shared circle is his', still < 0.2, `${still.toFixed(1)} m moved`);
    g.run(1);
    duo('apart', g.lead, 4);
    check('second dad gets out of the other circle', apart() > 4 + g.HITBOX, `${apart().toFixed(1)} m apart`);
    g.run(1);
    // a line that stays on the ground between them: over it with a dash, without standing in it
    g.putBoth(48, 18); g.put(g.partner, 48, 24); g.put(g.lead, 48, 17);
    g.partner.skills.nextDash = 0;
    const rope = { x: 40, z: 21, angle: Math.PI / 2, len: 16, width: 0.9, from: g.game.time - 1, at: g.game.time - 0.5, until: g.game.time + 6, boss: true, by: null };
    g.combat.warnings.push(rope);
    let stood = 0;
    g.run(4, () => { g.heal(); const { x, z } = g.partner.body.position; if (Math.abs(z - rope.z) < 0.9 && g.partner.skills.dashLeft <= 0) stood++; });
    check('second dad dashes over a line left between them', g.partner.body.position.z < 20 && stood === 0, `at z ${g.partner.body.position.z.toFixed(1)}, ${stood} frames in it`);
    g.combat.warnings.length = 0;
    Object.assign(g.lead.self, { down: true, downAt: g.game.time, hp: 0 });
    g.put(g.partner, g.lead.body.position.x - 9, g.lead.body.position.z);
    check('second dad helps the other one up', g.run(8, () => !g.lead.self.down));
  }
  for (const map of ['trout-lake', 'kitsilano', 'chinatown', 'downtown', 'gastown', 'granville', 'stanley']) { // follows a lead who runs past every flag and back
    const g = await start(map);
    for (const gate of g.gates) gate.open = true;
    g.refreshGrid();
    for (const q of g.MAP.zones) g.combat.started.add(q.id);
    g.combat.moreAt = Infinity;
    Object.assign(g.enemies.find((e) => e.type === g.BOSS), { active: false, state: 'off' });
    let far = 0, frames = 0, most = 0, ring = 0, inRing = 0;
    const stops = [...g.MAP.zones, { x: g.MAP.spawn[0], z: g.MAP.spawn[2], r: 0 }];
    for (const stop of stops) {
      const way = new Int32Array(g.N * g.N);
      g.buildField([stop], way);
      const go = () => {
        const { x, z } = g.lead.body.position, to = g.downhill(way, x, z);
        if (!to) return [0, 0];
        const d = Math.hypot(to[0] - x, to[1] - z) || 1;
        return [(to[0] - x) / d, (to[1] - z) / d];
      };
      const watch = () => {
        const apart = Math.hypot(g.partner.body.position.x - g.lead.body.position.x, g.partner.body.position.z - g.lead.body.position.z);
        frames++; most = Math.max(most, apart); if (apart > 8) far++;
      };
      g.run(60, () => { watch(); return way[g.index(g.lead.body.position.x, g.lead.body.position.z)] === 0; }, go);
      g.run(1.5, watch);
      if (process.env.TRACE) console.log(stop.id, 'lead', g.lead.body.position.x.toFixed(1), g.lead.body.position.z.toFixed(1), 'partner', g.partner.body.position.x.toFixed(1), g.partner.body.position.z.toFixed(1), 'way', way[g.index(g.lead.body.position.x, g.lead.body.position.z)], 'time', g.game.time.toFixed(0), JSON.stringify(g.lead.self.down));
      if (stop.r) { ring++; if (Math.hypot(g.partner.body.position.x - stop.x, g.partner.body.position.z - stop.z) < stop.r) inRing++; }
    }
    check(`${map}: second dad keeps up and stands in every ring`, most < 11 && far / frames < 0.02 && ring === inRing, `at most ${most.toFixed(1)} m, ${inRing} of ${ring} rings`);
  }
  {
    const g = await start('trout-lake'), { UPGRADES } = g;
    const all = Object.keys(UPGRADES).filter((id) => !UPGRADES[id].evolution && !UPGRADES[id].subclass && UPGRADES[id].max);
    const count = () => Object.values(g.partner.build.owned).reduce((a, b) => a + b, 0);
    for (let n = 0; n < 12; n++) { g.progress.level = n + 1; g.autoPick(g.partner); }
    check('second dad picks a card at every level and a role', count() >= 12 && !!g.partner.build.subclass && all.length > 0, `${count()} cards, ${g.partner.build.subclass}`);
  }
} finally {
  const { rmSync } = await import('node:fs');
  rmSync(out, { force: true });
}
console.log(failed ? `${failed} checks failed` : 'all passed');
process.exit(failed ? 1 : 0);
