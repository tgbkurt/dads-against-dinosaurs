// Sound: starts after the first key, every event has its sound, the number at once stays limited, the music follows
// the game and the volumes work.  Usage: npm run test:audio
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './chromium.mjs';

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };

const files = JSON.parse(readFileSync('src/audio/files.json', 'utf8'));
const { SOUNDS, MUSIC, BACKGROUND } = await import('../src/audio/sounds.js');
const missing = [...Object.entries(SOUNDS).flatMap(([name, s]) => files[s.file ?? name] ?? [`${name}?`]), ...[MUSIC, BACKGROUND].flatMap((t) => Object.values(t).map((m) => m.stem))]
  .filter((stem) => !existsSync(`public/assets/sounds/${stem}.ogg`));
check('every sound has its file', !missing.length, missing.join(' '));

const server = await createServer({ server: { port: 5203, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });

const open = async (query, ready) => {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${server.resolvedUrls.local[0]}?aim=auto&fx=low&${query}`, { timeout: 180000 });
  await page.waitForFunction(ready, null, { timeout: 180000 });
  return { page, errors };
};
const START = () => window.__audio && !document.querySelector('.loading') && (!window.__dad || window.__dad.game.time > 0.3);
const loudest = (page) => page.evaluate(async () => { // over half a second
  const { tap } = window.__audio.audio, data = new Float32Array(tap.fftSize);
  let top = 0;
  for (let i = 0; i < 6; i++) { tap.getFloatTimeDomainData(data); for (const v of data) top = Math.max(top, Math.abs(v)); await new Promise((r) => setTimeout(r, 90)); }
  return top;
});

const run = async (map, dad) => {
  const label = `${map}, ${dad}:`;
  const { page, errors } = await open(`map=${map}&dad=${dad}`, START);
  check(`${label} silent before the first key`, !(await page.evaluate(() => window.__audio.running())));
  await page.keyboard.press('KeyW');
  await page.waitForFunction(() => window.__audio.running() && window.__audio.audio.track, null, { timeout: 15000 });
  await page.waitForFunction(() => window.__audio.audio.loaded > 125, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  check(`${label} own music`, (await page.evaluate(() => window.__audio.audio.track)) === MUSIC[map].stem);
  check(`${label} own background`, (await page.evaluate(() => window.__audio.audio.loops.background)) === BACKGROUND[map].stem);
  check(`${label} something can be heard`, (await loudest(page)) > 0.002);

  // every event, one after the other
  const played = await page.evaluate(async () => {
    const { game, combat, enemies, stats, progress, pickups, takeUpgrade } = window.__dad;
    const { skills } = await import('/src/game/skills.js'), { world, hazard } = await import('/src/game/world.js'), { choose } = await import('/src/game/progress.js'), { gates, rewards } = await import('/src/game/gates.js');
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    const wait = async (ms) => { await new Promise((r) => setTimeout(r, ms)); for (let i = 0; i < 3; i++) await frame(); }; // also three frames, in case the page stalled
    const { x, z } = game.player.position;
    const heal = setInterval(() => { combat.hp = 100; combat.trickleAt = Infinity; world.nextJob = Infinity; }, 30);
    for (const { stats: s } of window.__dad.dads) Object.assign(s, { damage: 0, push: 0 }); // a pushed runner never arrives
    combat.queue.length = 0;
    for (const e of enemies) Object.assign(e, { active: false, state: 'off' });
    // the side of the spawn with a clear run: in Chinatown a fence stands 4 m to the east
    const { clearWalk } = await import('/src/game/combat.js');
    const side = [[1, 0], [0, -1], [-1, 0], [0, 1]].find(([i, k]) => clearWalk(x, z, x + i * 9, z + k * 9)) ?? [1, 0];
    const put = (type, d, more) => {
      const e = enemies.find((q) => !q.active && q.type === type);
      return e && Object.assign(e, { active: true, state: 'chase', stun: 0, hp: 1e5, t: 0, gang: -1, next: 0, pushX: 0, pushZ: 0, chillUntil: 0, burnUntil: 0, rageUntil: 0, struck: false, elite: false, x: x + side[0] * d, z: z + side[1] * d, ...more });
    };
    const kill = (e) => { if (e?.active) { e.state = 'die'; e.t = 0; } };
    const boss = enemies.find((e) => ['gary', 'linda', 'kevin', 'msrex', 'doug', 'spino', 'theri'].includes(e.type)).type;
    for (const [type, d] of [['compy', 1], ['raptor', 2], ['pachy', 6], ['dilo', 5], ['bomber', 2], ['caller', 8]]) {
      const e = put(type, d);
      await wait(type === 'dilo' ? 2600 : type === 'caller' ? 2200 : 1500);
      kill(e);
      await wait(150);
    }
    combat.boss = put(boss, 9); await wait(3000); combat.boss.x = x + side[0] * 2; combat.boss.z = z + side[1] * 2; await wait(2500);
    // a boss may step back or be on its way to the second dad: give it a little longer to take its swing
    for (let i = 0; i < 20 && !window.__audio.audio.played[`_attack`]; i++) { combat.boss.x = x + side[0] * 1.5; combat.boss.z = z + side[1] * 1.5; await wait(300); }
    const bossTrack = window.__audio.audio.track;
    kill(combat.boss); await wait(300);
    const mapTrack = window.__audio.audio.track;
    // skills, weapons, blasts
    skills.dashAt = game.time; skills.abilityAt = game.time; await wait(100);
    combat.grillAt = combat.jokeAt = game.time; await wait(1600);
    put('compy', 3).smackAt = game.time; await wait(100);
    combat.arcs.push({ x0: x, z0: z, x: x + 2, z, at: game.time });
    for (const kind of ['fire', 'ice', 'steam', 'water', 'paint']) combat.blasts.push({ x, z, r: 2, at: game.time, kind });
    if (hazard?.every) combat.warnings.push({ x, z, r: hazard.r, from: game.time, until: game.time + 1, by: null });
    await wait(200);
    // caps, cards, a job, a flag
    pickups.push({ kind: 'cap', value: 1, x, z, pull: 1, born: 0 }, { kind: 'sandwich', value: 5, x, z, pull: 1, born: 0 }); await wait(300);
    progress.choices = ['shells', 'hands', 'barrel']; game.choosing = true; await wait(200);
    choose('shells'); await wait(200);
    takeUpgrade(game.player && skills.cooler === null && window.location.search.includes('murat') ? 'chain' : 'dragon'); await wait(100);
    game.menu = true; await wait(150); game.menu = false; await wait(150);
    world.job = { kind: 'alarm', name: 'x', task: 'x', r: 2, seconds: 4, x: x + 9, z, progress: 0, until: game.time + 9, packAt: Infinity }; await wait(400);
    const alarm = window.__audio.audio.loops.alarm;
    world.done++; world.job = null; await wait(300);
    const zone = Object.keys(game.flags)[0];
    const gate = gates[0]; if (gate) gate.openedAt = game.time; if (rewards[0]) rewards[0].taken = true; await wait(200);
    combat.started.add(zone); game.flags[zone].progress = 0.5; await wait(1200); game.flags[zone].raised = true; await wait(300);
    combat.hurtAt = game.time; await wait(200);
    clearInterval(heal);
    // on fire, low health, the way home (radius 0: the van starts but never leaves, a win would end the map)
    enemies.forEach(kill); await wait(300); // the fire upgrade may have lit one
    const cold = !window.__audio.audio.loops.fire, torch = put('pachy', 4); torch.burnUntil = game.time + 9; await wait(500);
    const fire = window.__audio.audio.loops.fire; kill(torch); await wait(200);
    const fireOut = !window.__audio.audio.loops.fire;
    combat.hp = 20; await wait(300); combat.hp = 100;
    combat.escape = { x, z, r: 0, name: 'x', progress: 0.9, since: game.time }; await wait(3500);
    const engine = window.__audio.audio.played.van_start; combat.escape = null; combat.hp = 100;
    // the second dad; he only counts once the game drives him, so his state is written here
    const { partner, freshSelf } = await import('/src/game/dads.js');
    const count = () => ({ ...window.__audio.audio.played }), b0 = count();
    if (partner) {
      if (!partner.self.volley) Object.assign(partner.self, freshSelf());
      partner.body.position.set(x + 2, 0, z); await wait(200);
      const p = partner.self;
      p.volley = { at: game.time, angle: 0, hits: [] }; p.hurtAt = game.time; await wait(150);
      partner.skills.dashAt = partner.skills.abilityAt = game.time; await wait(150);
      partner.build.owned = { ...partner.build.owned, hands: 9 }; await wait(150);
      p.down = true; await wait(400); p.revive = 0.3; await wait(100); p.revive = 0.6; await wait(200); p.down = false; p.revive = 0; await wait(300);
    }
    const b1 = count();
    const mate = partner && ['dash', partner.kind === 'hank' ? 'partner_shotgun' : 'partner_blast', partner.kind === 'hank' ? 'leaf_blower' : 'cooler_throw', 'partner_hurt', 'ui_select', 'dad_down', 'dad_help', 'dad_up'].filter((n) => !((b1[n] ?? 0) > (b0[n] ?? 0)));
    return { mate, cold, fire, fireOut, engine, ...window.__audio.audio.played, gates: gates.length, rewards: rewards.length, bossTrack, mapTrack, alarm, boss };
  });
  const want = [dad === 'alex' ? 'alex_shotgun_fire' : 'murat_blast_fire', 'hit_small', 'hit_heavy', 'compy_chirp', 'compy_die', 'raptor_attack', 'raptor_die', 'pachy_grunt', 'pachy_die', 'spit', 'splat', 'boil', 'explosion', 'caller',
    `${played.boss}_roar`, `${played.boss}_attack`, `${played.boss}_die`, 'dash', dad === 'alex' ? 'leaf_blower' : 'cooler_throw', 'grill_burst', 'joke_rimshot', 'joke_crickets', 'sandal_smack', 'zap', 'ice_burst', 'steam', 'splash',
    'pickup_cap', 'pickup_sandwich', 'level_up', 'ui_select', 'ui_open', 'ui_close', 'flag_start', 'flag_rope', 'flag_raised', 'monitor_squeal', 'wave_horn', 'dad_hurt', 'ignite', 'heartbeat', 'van_start', 'van_horn', ...(['trout-lake', 'stanley'].includes(map) ? [] : ['rumble']) /* mud does not erupt */, ...(played.gates ? ['gate'] : []), ...(played.rewards ? ['stash'] : [])];
  const silent = want.filter((name) => !played[name]);
  check(`${label} every event is heard`, !silent.length, silent.length ? `without sound: ${silent.join(', ')}` : `${want.length} sounds`);
  check(`${label} boss music and back`, played.bossTrack === 'music_boss' && played.mapTrack === MUSIC[map].stem, `${played.bossTrack}, ${played.mapTrack}`);
  check(`${label} the car alarm runs with its job`, played.alarm === 'car_alarm_1' && !(await page.evaluate(() => window.__audio.audio.loops.alarm)));

  check(`${label} the fire crackles only while something burns`, played.cold && played.fire === 'burning' && played.fireOut, `before: ${played.cold ? 'silent' : 'on'}, burning: ${played.fire}, after: ${played.fireOut ? 'silent' : 'on'}`);

  check(`${label} the second dad is heard`, played.mate && !played.mate.length, played.mate?.length ? `without sound: ${played.mate.join(', ')}` : played.mate ? '' : 'there is no second dad');

  await page.keyboard.press('Escape'); await page.waitForSelector('.settings'); await page.waitForTimeout(300);
  const settingsQuiet = await page.evaluate(() => window.__audio.audio.quiet);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('KeyM'); await page.waitForTimeout(500);
  const mapQuiet = await page.evaluate(() => window.__audio.audio.quiet);
  await page.keyboard.press('KeyM');
  check(`${label} music: full on the settings screen, softer on the map screen`, !settingsQuiet && mapQuiet);

  // a crowd: everything hit at once, for two seconds
  const crowd = await page.evaluate(async () => {
    const { game, combat, enemies } = window.__dad, { x, z } = game.player.position;
    combat.trickleAt = Infinity;
    let most = 0, top = 0;
    const { tap } = window.__audio.audio, data = new Float32Array(tap.fftSize);
    for (let i = 0; i < 40; i++) {
      combat.hp = 100;
      window.__dad.progress.choices = null; game.choosing = false; // no cards: they would pause the game
      enemies.forEach((e, n) => {
        if (n % 4 === i % 4) Object.assign(e, { active: true, state: 'chase', hp: 1e4, t: 0, x: x + 3 + (n % 9), z: z + (n % 7) - 3, stun: 9, burnUntil: 0, next: 0, pushX: 0, pushZ: 0 });
        else if (n % 4 === (i + 1) % 4 && e.active) { e.state = 'die'; e.t = 0; } else e.hitAt = game.time;
      });
      combat.blasts.push({ x, z, r: 2, at: game.time, kind: ['fire', 'ice', 'paint'][i % 3] });
      await new Promise((r) => setTimeout(r, 50));
      most = Math.max(most, window.__audio.voicesNow());
      tap.getFloatTimeDomainData(data);
      for (const v of data) top = Math.max(top, Math.abs(v));
    }
    return { most, top };
  });
  check(`${label} a crowd stays limited`, crowd.most >= 8 && crowd.most <= 26 && crowd.top < 1, `${crowd.most} at once, peak ${crowd.top.toFixed(2)}`);

  await page.evaluate(() => {
    const { combat, enemies, game, progress } = window.__dad;
    for (const e of enemies) Object.assign(e, { active: false, state: 'off' });
    progress.choices = null; game.choosing = false; // the caps of the crowd may have opened the cards
    combat.hp = 0; combat.dead = true;
  });
  const ended = await page.waitForFunction(() => window.__audio.audio.played.game_over === 1 && window.__audio.audio.track === null, null, { timeout: 8000 }).then(() => true, () => false);
  check(`${label} the end: game over, music fades`, ended, ended ? '' : await page.evaluate(() => JSON.stringify({ n: window.__audio.audio.played.game_over, track: window.__audio.audio.track, dead: window.__dad.combat.dead, paused: window.__dad.game.paused })));
  const volumes = await page.evaluate(async () => {
    const { settings } = await import('/src/game/settings.js');
    Object.assign(settings, { music: 0, sounds: 0 });
  }).then(() => page.waitForTimeout(1500)).then(() => loudest(page));
  check(`${label} both volumes at zero: silence`, volumes < 0.0005, volumes.toFixed(5));
  check(`${label} no errors`, !errors.length, errors.slice(0, 3).join(' | '));
  await page.close();
};

const only = process.argv[2];
const RUNS = [['trout-lake', 'alex'], ['kitsilano', 'murat'], ['downtown', 'alex'], ['chinatown', 'murat'], ['gastown', 'alex'], ['granville', 'murat'], ['stanley', 'alex']].filter(([map]) => !only || only.split(',').includes(map));
for (let i = 0; i < RUNS.length; i += 2) await Promise.all(RUNS.slice(i, i + 2).map((r) => run(...r).catch((e) => check(r.join(), false, e.message))));
if (!only || only.split(',').includes('select')) {
  const { page, errors } = await open('select', () => window.__audio && document.querySelector('.dads'));
  await page.keyboard.press('KeyX');
  await page.waitForTimeout(1500);
  check('select screen: title music', await page.evaluate(() => window.__audio.audio.track) === 'music_title' && !errors.length, errors[0]);
}
await browser.close();
await server.close();
console.log(failed ? `${failed} failed` : 'all good');
process.exit(failed ? 1 : 0);
