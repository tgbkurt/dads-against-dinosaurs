// Kill and flag-stand sounds, checked in plain Node: the real watcher and player run against a stand-in for Web Audio.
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

await server.close();
console.log(failed ? `${failed} failed` : 'all good');
process.exit(failed ? 1 : 0);