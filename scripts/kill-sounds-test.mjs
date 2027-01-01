// Kill, flag-stand, aim-target and boss sounds, checked in plain Node: the real watcher and player run against a stand-in for Web Audio.
// Usage: node scripts/kill-sounds-test.mjs
import { createServer } from 'vite';

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };

const playing = [];
const param = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime() {} });
const node = (more) => ({ connect: (to) => to, ...more });
class FakeAudio {
  state = 'running'; currentTime = 0; destination = node();
  createGain() { return node({ gain: param() }); }
  createStereoPanner() { return node({ pan: param() }); }
  createAnalyser() { return node({}); }
  createDynamicsCompressor() { ctx = this; return node({ threshold: param(), ratio: param(), attack: param(), release: param() }); }
  createBufferSource() { const s = node({ playbackRate: param(), start: () => playing.push({ s, until: this.currentTime + 0.15 }), stop() {} }); return s; }
  decodeAudioData() { return Promise.resolve({}); }
  resume() { return Promise.resolve(); }
}
let ctx;
globalThis.window = { location: { search: '?map=trout-lake&dad=alex' }, AudioContext: FakeAudio };
globalThis.document = { hidden: false, cookie: '', querySelector: () => null };
globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });

const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
const load = (path) => server.ssrLoadModule(path);
const engine = await load('/src/audio/engine.js');
const { watchGame } = await load('/src/audio/watch.js');
const { combat } = await load('/src/game/combat.js');
const { game } = await load('/src/game/state.js');
const { MAP } = await load('/src/level/maps/index.js');
game.flags ??= {};
for (const zone of MAP.zones) game.flags[zone.id] ??= { progress: 0, raised: false, locked: false }; // the scene does this in the game
engine.unlock();
await engine.loadEffects();

const { played } = engine.audio;
const tick = (seconds = 1 / 60) => {
  ctx.currentTime += seconds; game.time += seconds;
  for (let i = playing.length - 1; i >= 0; i--) if (ctx.currentTime >= playing[i].until) playing.splice(i, 1)[0].s.onended?.();
  watchGame();
};
const { x, z } = game.player.position;
const count = (name) => played[name] ?? 0;
const pop = (dx = 2) => { const p = { x: x + dx, z, at: game.time, size: 0.4 }; combat.pops.push(p); return p; };

tick();
pop(); tick(); tick();
check('an ordinary kill pops once', count('kill_pop') === 1 && count('kill_big') === 0, `${count('kill_pop')} pop, ${count('kill_big')} big`);

tick(0.5);
const big = pop(3);
combat.bigKill = { at: big.at, x: big.x, z: big.z, type: 'pachy', elite: false };
tick(); tick();
check('a big kill thuds once, without a pop', count('kill_big') === 1 && count('kill_pop') === 1, `${count('kill_big')} big, ${count('kill_pop')} pop`);

tick(0.5);
let before = count('kill_pop');
for (let i = 0; i < 30; i++) pop(1 + (i % 5));
tick();
check('thirty at once make one pop', count('kill_pop') - before === 1, `${count('kill_pop') - before}`);

combat.pops.length = 0; tick(0.5);
before = count('kill_pop');
for (let i = 0; i < 60; i++) { pop(); tick(); } // a second of one kill every frame
check('a stream of kills stays limited', count('kill_pop') - before >= 6 && count('kill_pop') - before <= 12, `${count('kill_pop') - before} pops for 60 kills in a second`);

combat.pops.length = 0; tick(0.5);
before = count('kill_pop');
pop(60); tick();
check('a kill far away is not heard', count('kill_pop') === before);

// a flag stand: surges, the zapper, the flag won while the reward cards pause the game
const zone = MAP.zones[0].id, { progress } = await load('/src/game/progress.js'), { dads } = await load('/src/game/dads.js');
combat.pops.length = 0;
combat.surge = { at: game.time + 2.5, zone, n: 1, of: 3, sides: [{ x: x + 20, z }] };
tick(); tick(2.5); tick();
check('a surge is announced once', count('surge') === 1, `${count('surge')}`);
combat.surge = { ...combat.surge, n: 2 }; tick(0.5);
check('the next surge is announced again', count('surge') === 2);

combat.zapUntil = game.time + 30;
before = count('zap');
for (let i = 0; i < 20; i++) combat.arcs.push({ x0: dads[0].body.position.x, z0: dads[0].body.position.z, x: x + 3, z, at: game.time });
tick();
check('zapper bolts snap, limited', count('zapper') === 1 && count('zap') === before, `${count('zapper')} snap`);
tick(0.5);
combat.arcs.push({ x0: x + 4, z0: z, x: x + 6, z, at: game.time }); tick();
check('a jump between dinosaurs keeps its own sound', count('zap') === before + 1);

tick(0.5);
const level = count('level_up');
game.flags[zone].raised = true;
progress.choices = ['aidkit', 'zapper', 'bonus']; game.choosing = true;
tick(); tick(); tick();
check('a won flag is heard although the cards pause the game', count('flag_won') === 1 && count('flag_raised') === 1, `${count('flag_won')} fanfare`);
check('no level-up sound on top of it', count('level_up') === level);

// the three worth aiming at
const { enemies, CHOICE } = await load('/src/game/combat.js');
const dino = (type, dx) => { const e = { type, active: true, state: 'chase', mark: null, x: x + dx, z, hitAt: -1, smackAt: -1, struck: false, stun: 0, burnUntil: 0 }; enemies.push(e); return e; };
game.choosing = false; progress.choices = null;
const bomber = dino('bomber', 3), caller = dino('caller', 4), pachy = dino('pachy', 5);
tick();
bomber.mark = 'boom'; tick(); bomber.mark = null; tick(0.3); bomber.mark = 'boom'; tick();
check('a marked bomber fizzes once, also if the mark flickers', count('fuse') === 1, `${count('fuse')}`);
let stopped = false;
caller.mark = 'calling'; tick();
const voice = playing.at(-1).s; playing.at(-1).until = ctx.currentTime + 2.6; voice.stop = () => { stopped = true; };
tick(1);
check('the call is heard while it lasts', count('caller') === 1 && !stopped);
caller.mark = null; combat.message = 'Call cut off!'; combat.messageUntil = game.time + 2; tick(); tick();
check('cut off: the call stops and chokes once', stopped && count('call_cut') === 1, `${count('call_cut')} choke`);
pachy.mark = 'open'; tick(); tick();
check('the open salesman rings once', count('open_bell') === 1);
tick(0.5);
combat.blasts.push({ x: x + 3, z, r: 2.4, at: game.time, kind: 'fire' }); tick(0.5);
const small = count('boom_pack');
combat.blasts.push({ x: x + 3, z, r: CHOICE.bomb.r, at: game.time, kind: 'fire' }); tick();
check('only the pack blast is the heavy one', small === 0 && count('boom_pack') === 1);

// a boss's big moves
combat.blasts.length = 0; combat.warnings.length = 0; combat.pops.length = 0;
const boss = { type: 'linda', active: true, state: 'chase', act: null, x: x + 6, z, speed: 0 };
combat.boss = boss; tick(3); tick(0.5); // the arrival roar has ended
let roars = count('linda_roar');
boss.state = 'roar'; tick(); tick();
check('a new phase roars once, in his own voice', count('linda_roar') - roars === 1);
boss.state = 'move';
for (const name of ['stomp', 'towels', 'rope', 'spill', 'charge', 'together', 'apart']) {
  tick(2); const was = count(`warn_${name}`);
  boss.act = { name }; tick(); tick();
  check(`warning: ${name}`, count(`warn_${name}`) - was === 1);
}
let steps = count('boss_step'), charges = count('warn_charge');
boss.act.name = 'rest'; tick(2);
tick(2); steps = count('boss_step'); boss.act = { name: 'march' }; for (let i = 0; i < 60; i++) tick();
check('march: a row of thuds', count('boss_step') - steps === 4, `${count('boss_step') - steps}`);
check('resting is silent', count('warn_charge') === charges);
tick(2);
let slams = count('boss_slam'); const fires = count('explosion');
combat.blasts.push({ x: x + 3, z, r: 2.4, at: game.time, kind: 'fire', boss: true }); tick();
check('the strike has its own blow', count('boss_slam') - slams === 1 && count('explosion') === fires);
combat.strikes = [{ tick: 7, done: true, w: { until: game.time + 2 } }]; tick(); await new Promise((r) => setTimeout(r, 50)); tick();
check('a patch simmers while it stays', engine.audio.loops.patch === 'patch');
tick(3);
check('and stops with it', !engine.audio.loops.patch);

// the BBQ tongs: many hits at once, few clicks
tick(0.5);
const clicks = count('sandal_smack'), bitten = Array.from({ length: 12 }, () => { const e = dino('raptor', 3); e.smackAt = -1; return e; });
tick();
for (const e of bitten) e.smackAt = game.time;
tick();
check('twelve tong hits at once make one click click', count('sandal_smack') - clicks === 1, `${count('sandal_smack') - clicks}`);

// Doug: his own voice, and a cue for every one of his moves
boss.type = 'doug'; boss.state = 'move'; boss.act = null; combat.boss = { ...boss }; tick(3); tick(0.5);
for (const name of ['sweep', 'spin', 'stomp', 'charge']) {
  tick(2); const had = count(`warn_${name}`);
  combat.boss.act = { name }; tick(); tick();
  check(`Doug: ${name}`, count(`warn_${name}`) - had === 1);
}
tick(2); combat.boss.state = 'roar'; combat.boss.act = null; const own = count('doug_roar'); tick(); tick();
check('Doug roars in his own voice', count('doug_roar') - own === 1);
const { SOUNDS } = await load('/src/audio/sounds.js');
check('none of Doug\'s sounds is borrowed', ['doug_roar', 'doug_attack', 'doug_die'].every((n) => !SOUNDS[n].file));

// Spino and Theri: voices, a cue for every move, and the right blow when it lands
for (const [type, moves] of [['spino', ['charge', 'sides', 'lanes']], ['theri', ['slash', 'prune', 'slam']]]) {
  combat.boss = { type, active: true, state: 'move', act: null, x: x + 6, z, speed: 0 }; const hello = count(`${type}_roar`);
  tick(3); check(`${type} arrives in his own voice`, count(`${type}_roar`) - hello === 1);
  for (const name of moves) {
    tick(3); const had = count(`warn_${name}`);
    combat.boss.act = { name }; tick(); tick();
    check(`${type}: ${name}`, count(`warn_${name}`) - had === 1);
    const blow = { sides: 'boss_tail', slash: 'boss_claw', prune: 'boss_claw', slam: 'boss_stick' }[name];
    if (!blow) continue;
    const n = count(blow); combat.blasts.push({ x: x + 3, z, r: 2.4, at: game.time, kind: 'fire', boss: true }); tick();
    check(`${type}: the ${name} lands as ${blow}`, count(blow) - n === 1);
  }
}
tick(3); combat.boss = { type: 'spino', active: true, state: 'move', act: { name: 'rest' }, x: x + 6, z, speed: 0 };
const crashes = count('boss_crash'); combat.blasts.push({ x: x + 6, z, r: 3, at: game.time, kind: 'fire', boss: true }); tick();
check('Spino crashes into the wall', count('boss_crash') - crashes === 1);
check('nothing of theirs is borrowed', ['spino', 'theri'].every((t) => ['roar', 'attack', 'die'].every((k) => !SOUNDS[`${t}_${k}`].file)));

// a lost or won fight takes its loops with it: the game no longer updates what set them off
const { world } = await load('/src/game/world.js');
combat.boss = null;
const fighting = () => {
  combat.dead = combat.won = false;
  world.job = { kind: 'alarm', x: x + 3, z };
  enemies.push({ active: true, state: 'chase', type: 'raptor', x: x + 3, z, burnUntil: game.time + 60, smackAt: 0 });
  combat.strikes = [{ tick: 4, done: true, w: { until: game.time + 60 } }];
  tick(); tick();
};
for (const end of ['dead', 'won']) {
  fighting();
  const { alarm, fire, patch } = engine.audio.loops;
  check(`alarm, fire and patch loop during the fight (${end})`, !!(alarm && fire && patch), `${alarm} ${fire} ${patch}`);
  combat[end] = true; tick(); tick();
  check(`none of them goes on once ${end}`, ['alarm', 'fire', 'patch'].every((slot) => !engine.audio.loops[slot]));
}

// Overtime: its surge is warned, and the end is heard whether it was won or lost, also with the cards open
combat.dead = combat.won = false; world.job = null; combat.strikes = []; enemies.length = 0; tick(3);
let n = count('surge');
combat.surge = { at: game.time + 2.5, zone: zone, n: 1, of: 1, sides: [{ x: x + 20, z }], overtime: true }; tick(); tick();
check('Overtime starts with the surge warning', count('surge') - n === 1);
for (const [won, name] of [[true, 'flag_won'], [false, 'ui_locked']]) {
  tick(3); n = count(name); game.paused = won; // a win opens the reward cards at once
  combat.overtimeResult = { won, zone, name: 'Dock', why: won ? null : 'left', at: game.time }; tick(); tick(); tick();
  check(`Overtime ${won ? 'won' : 'lost'} is heard once`, count(name) - n === 1, `${count(name) - n}`);
}
game.paused = false;

// the calm moments: an upgrade saved for later, and an area cleared
tick(5); n = count('saved');
progress.banked = 1; tick(); tick(); tick(1);
progress.banked = 0; tick(); // spent: silent
check('a saved upgrade is heard once', count('saved') - n === 1, `${count('saved') - n}`);
n = count('area_clear'); combat.clearedAt = game.time; tick(); tick();
check('a cleared area is heard once', count('area_clear') - n === 1, `${count('area_clear') - n}`);
tick(6); n = count('area_clear'); game.flags[zone].raised = false; tick(); game.flags[zone].raised = true; combat.clearedAt = game.time; tick(); tick();
check('no chime on top of a flag fanfare', count('area_clear') === n);

// the wave map: barricades, the rest between waves, a wave's late warning and the win without a minivan
const { barricades, SIEGE, waves } = await load('/src/game/waves.js');
combat.dead = combat.won = false; tick(5);
const post = { x: x + 4, z, w: 1, d: 3, hp: SIEGE.hp, state: 'whole', repair: 0, hitAt: -1 };
barricades.push(post); tick();
n = count('wood_hit'); for (let i = 0; i < 60; i++) { post.hitAt = game.time; tick(); }
check('a barricade hit every frame for a second knocks a few times', count('wood_hit') - n >= 2 && count('wood_hit') - n <= 4, `${count('wood_hit') - n}`);
tick(1); n = count('wood_down'); const knocks = count('wood_hit');
Object.assign(post, { state: 'wrecked', hp: 0, hitAt: game.time }); tick(); tick();
check('a wrecked section crashes once, without a knock', count('wood_down') - n === 1 && count('wood_hit') === knocks);
tick(1); n = count('mend');
for (let i = 1; i <= 120; i++) { post.repair = i / 130; tick(); }
check('repairing is hammering', count('mend') - n >= 3 && count('mend') - n <= 5, `${count('mend') - n}`);
n = count('mended'); Object.assign(post, { hp: SIEGE.hp, state: 'whole', repair: 0 }); tick(); tick();
check('a finished repair is heard once', count('mended') - n === 1);
tick(6); waves.state = 'fight'; tick(); n = count('area_clear'); MAP.mode = 'waves';
waves.state = 'rest'; tick(); combat.clearedAt = game.time + 0.01; tick(); tick();
check('the rest begins with one chime', count('area_clear') - n === 1, `${count('area_clear') - n}`);
tick(3); n = count('surge');
combat.surge = { at: game.time + 20, zone: null, n: 2, of: 10, sides: [{ x: -1, z: 0 }] }; tick(); tick(5);
check('no wave warning at the start of the rest', count('surge') === n);
tick(13); tick(); tick();
check('the warning sounds just before the wave', count('surge') - n === 1);
tick(3); n = count('van_door'); const fanfare = count('flag_won'); combat.won = true; tick(); tick();
check('the night is won with a fanfare, not a minivan', count('flag_won') - fanfare === 1 && count('van_door') === n);
const { MUSIC, BACKGROUND } = await load('/src/audio/sounds.js'), { readdirSync } = await import('node:fs');
for (const [kind, table] of [['music', MUSIC], ['background', BACKGROUND]]) {
  const stem = table['art-gallery']?.stem;
  check(`Art Gallery has ${kind}`, !!stem && readdirSync('public/assets/sounds').some((f) => f.startsWith(stem)), stem);
}

await server.close();
console.log(failed ? `${failed} failed` : 'all good');
process.exit(failed ? 1 : 0);