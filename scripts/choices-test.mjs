// Aiming as a choice without a browser: the bomber's pack, the caller's call, the salesman's miss, who the second
// dad leaves alone, and a flag that a few small dinosaurs only slow. Usage: npm run test:choices
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

globalThis.window = { location: { search: '?map=chinatown&dad=alex&aim=auto' } };
const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const load = (name) => server.ssrLoadModule(`/src/${name}.js`);
const { game } = await load('game/state');
const { MAP } = await load('level/maps/index');
const C = await load('game/combat');
const { resetFlags } = await load('game/flags');
const { dads, lead } = await load('game/dads');
const { combat, enemies, spawn, CHOICE, DINOS, DRAG, CHARGE } = C;
const { progress } = await load('game/progress');
const unpause = () => { progress.choices = null; game.choosing = false; game.paused = false; }; // no card screens here
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };

resetFlags(MAP);
C.resetCombat();
const zone = MAP.zones[0];
const clearAll = () => { for (const e of enemies) e.active = false; combat.queue.length = 0; combat.waiting.length = 0; };
const place = (d, x, z) => { d.body.position.set(x, 0, z); d.body.heading = 0; }; // heading 0: looks towards +z
// time goes on with nobody firing by himself and nobody taking damage
const step = (seconds) => {
  for (let n = 0; n < Math.round(seconds * 30); n++) {
    game.time += 1 / 30;
    unpause();
    for (const d of dads) { d.self.hp = d.stats.maxHp; d.self.cooldown = 1; }
    C.updateCombat(1 / 30);
  }
};
const at = (type, dx, dz) => spawn(type, zone.x + dx, zone.z + dz);
const home = () => { game.player.position.set(zone.x, 0, zone.z); place(dads[1], zone.x + 1, zone.z); for (const d of dads) d.stats.damage = lead.stats.damage; };
game.time = 100;
combat.trickleAt = Infinity;

// bomber: shot down among its pack
home(); clearAll();
const bomber = at('bomber', 0, 7), pack = [at('compy', 1, 7), at('compy', -1, 7.5), at('raptor', 0, 9), at('compy', 2, 8.5)];
for (const e of [bomber, ...pack]) e.stun = 5;
step(0.1);
check('a bomber among its pack is marked', bomber.mark === 'boom', String(bomber.mark));
C.hit(bomber, 999);
check('shot down, it takes its pack with it', pack.every((e) => e.state === 'die'), pack.map((e) => e.state).join(' '));

// caller: enough damage cuts the call off, too little does not
home(); clearAll();
let caller = at('caller', 0, 9);
step(0.3);
check('a calling caller is marked', caller.mark === 'calling', `${caller.state} ${caller.mark}`);
C.hit(caller, DINOS.caller.hp * CHOICE.call.deny + 1);
check('damage cuts the call off', caller.state === 'chase' && caller.stun > 0 && caller.next > game.time, `${caller.state} ${caller.stun}`);
step(DINOS.caller.hit + 0.5);
check('and nobody comes', enemies.filter((e) => e.active && e.type === 'compy').length === 0);
clearAll(); caller = at('caller', 0, 9);
step(DINOS.caller.hit + 0.5);
check('left alone, it brings more', enemies.filter((e) => e.active && e.type === 'compy').length === CHOICE.call.more);

// salesman: a charge that hits nobody leaves him open
home(); clearAll();
const pachy = at('pachy', 0, 6);
pachy.next = 0;
step(0.2);
check('the salesman charges', pachy.state === 'charge', pachy.state);
for (const d of dads) place(d, zone.x + 6 + d.body.position.x - zone.x, zone.z); // both step out of the lane
for (let n = 0; n < 90 && pachy.state === 'charge'; n++) step(1 / 30);
check('after a miss he is open and marked', pachy.mark === 'open' || game.time < pachy.openUntil, `${pachy.mark}`);
step(1 / 30);
const before = pachy.hp;
C.hit(pachy, 10);
check('and takes double damage', Math.abs(before - pachy.hp - 10 * CHOICE.miss.weak) < 0.01, `${before - pachy.hp}`);

// the second dad: not while the player has had no time to take it
home(); clearAll();
const other = dads[1];
other.input.angle = null;
const mine = at('bomber', 0, -5); // behind the player, outside his cone
mine.stun = 60;
const fire = () => { game.time += 1 / 30; unpause(); for (const d of dads) { d.self.hp = d.stats.maxHp; d.self.cooldown = d === lead ? 1 : 0; } lead.input.angle = 0; C.updateCombat(1 / 30); };
for (let n = 0; n < 30; n++) fire();
check('the second dad leaves it to the player', other.self.aimAt !== mine, `${mine.hp}`);
for (let n = 0; n < 30 * (CHOICE.leave + 0.5); n++) fire();
check('and takes it if the player does not', other.self.aimAt === mine);
home(); clearAll();
const quiet = at('caller', 0, -5);
quiet.stun = 60;
for (let n = 0; n < 30; n++) fire();
check('a caller that is not calling is fair game', other.self.aimAt === quiet);
lead.input.angle = null;

// never more than two of the three at once
home(); clearAll();
game.flags[zone.id].raised = true;
step(1.5);
const side = [1, 0];
for (const type of ['bomber', 'caller', 'pachy', 'bomber']) combat.queue.push({ type, zone, side, at: game.time });
step(0.5);
const out = () => enemies.filter((e) => e.active && e.state !== 'die' && ['bomber', 'caller', 'pachy'].includes(e.type)).length;
check('two come, the rest wait', out() === CHOICE.most && combat.waiting.length === 2, `${out()} out, ${combat.waiting.length} waiting`);
for (const e of enemies) e.active = false;
step(4);
check('they come when there is room', combat.waiting.length === 0 && out() === 2, `${out()} out, ${combat.waiting.length} waiting`);

// the flag: stopped by the small ones at the first flag, only slowed at later ones
home(); clearAll();
game.flags[zone.id].raised = false;
combat.stand[zone.id] = { n: 1, next: 3, since: game.time, chunks: [[], [], []] };
at('compy', 1, 0);
check('at the first flag one in the ring stops it', C.flow(zone) === 0);
combat.stand[zone.id].n = 2;
check('later a small one only slows it', C.flow(zone) === DRAG.rate);
clearAll();
at('raptor', 1, 0);
check('a raptor too, with a partner as alone', !!dads[1] && C.flow(zone) === DRAG.rate, `hp ${DINOS.raptor.hp}, small below ${DRAG.small}`);
clearAll();
at('compy', 1, 0);
at('compy', 0, 1); at('compy', -1, 0);
check('three of them stop it', C.flow(zone) === 0);
combat.stand[zone.id].since = game.time - DRAG.long - 1;
check('unless the stand has dragged on', C.flow(zone) === DRAG.rate);
at('pachy', 0, -1);
check('a big one always stops it', C.flow(zone) === 0);

await server.close();
process.exit(failed ? 1 : 0);
