// Checks without a browser: which pad is player two after "Play again", the porch zapper with player one down,
// and when the gang message is said.  Usage: node scripts/fixes-test.mjs
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

globalThis.window = { location: { search: '?map=chinatown&dad=alex' }, dispatchEvent: () => {} };
const kept = new Map(); // sessionStorage: it stays through a reload
globalThis.sessionStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
globalThis.requestAnimationFrame = () => {};
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [] }, configurable: true });

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS ' : 'FAIL '} ${name} ${detail}`); };
/** Every call is a fresh page: modules start again, sessionStorage stays. */
async function page() {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
  const load = (name) => server.ssrLoadModule(`/src/${name}.js`);
  const pad = await load('game/pad');
  pad.startPads();
  return { ...pad, ...(await load('game/dads')), load, close: () => server.close() };
}

// two controllers of one model: the same id
const pad = (index, down = null) => ({ index, id: 'Xbox', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === down, value: i === down ? 1 : 0 })) });
const A = 0, Y = 3;
const run = (p, pads, seconds = 0.1) => { for (let t = 0; t < seconds; t += 0.1) p.updatePads(pads, 0.1); };

let p = await page();
run(p, [pad(0, A), pad(1)]);
run(p, [pad(0), pad(1, Y)], 1.3);
check('the second pad joins', p.coop.on && p.padStatus.two === 1);
await p.close();

p = await page();
run(p, [pad(0, A), pad(1)]);
check('after Play again, player one pressing A stays player one', !p.coop.on && p.padStatus.one === 0);
run(p, [pad(0), pad(1, A)]);
check('and player two is player two again', p.coop.on && p.padStatus.two === 1 && p.padStatus.one === 0);
await p.close();

p = await page(); // a browser that shows a pad only once it is pressed
run(p, [pad(0, A)]);
check('player one alone on the list is not taken for player two', !p.coop.on && p.padStatus.one === 0);
await p.close();

p = await page(); // plugged in again at other places
run(p, [pad(2, A), pad(3)]);
run(p, [pad(2), pad(3, A)]);
check('when it could be either, nobody joins by himself', !p.coop.on);
run(p, [pad(2, A), pad(3)]); // player one touches theirs again
run(p, [pad(2), pad(3, Y)], 1.3);
check('holding Y joins again', p.coop.on && p.padStatus.two === 3);
run(p, [pad(2)]);
run(p, [pad(2, A)]);
check('an unplugged second pad does not take player one with it', !p.coop.on && p.padStatus.one === 2);
run(p, [pad(2), pad(4, A)]);
check('it comes back at a new place', p.coop.on && p.padStatus.two === 4);
await p.close();

kept.clear();
p = await page();
const { game } = await p.load('game/state');
const { MAP } = await p.load('level/maps/index');
const { combat, enemies, resetCombat, updateCombat } = await p.load('game/combat');
const { resetFlags } = await p.load('game/flags');
const { dads } = await p.load('game/dads');
resetFlags(MAP);
resetCombat();
const step = () => { game.time += 1 / 30; updateCombat(1 / 30); };
const [one, two] = dads;

const gang = enemies.filter((e) => e.gang === 0);
const meet = (e) => { for (const d of dads) { d.body.position.set(e.x + 3, 0, e.z); d.self.hp = d.stats.maxHp; } for (let i = 0; i < 90 && e.state === 'wait'; i++) step(); };
meet(gang[0]);
check('a gang that wakes is announced', gang[0].state !== 'wait' && combat.message === 'The gang is awake!', combat.message);
combat.message = '';
gang[1].state = 'wait'; // shut off behind something for a while
meet(gang[1]);
check('one of them waking again is not', gang[1].state !== 'wait' && combat.message === '', combat.message);
const stray = gang[2];
Object.assign(stray, { gang: -1, state: 'wait' });
meet(stray);
check('nor is a stray', stray.state !== 'wait' && combat.message === '', combat.message);

for (const e of enemies) if (e !== stray) e.active = false;
one.self.down = true;
one.self.downAt = game.time;
two.body.position.set(stray.x + 2, 0, stray.z);
one.body.position.set(stray.x + 30, 0, stray.z);
stray.hp = 1000;
combat.arcs.length = 0;
combat.zapUntil = game.time + 5;
step();
check('the porch zapper goes on while player one is down', combat.arcs.length === 1 && stray.hp < 1000, `${combat.arcs.length} arcs`);
await p.close();

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
