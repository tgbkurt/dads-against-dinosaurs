// Gamepads and two players, in plain Node with made-up pads: node scripts/coop-test.mjs
import { createServer } from 'vite';
globalThis.window = { location: { search: '?map=trout-lake&dad=alex' } };
const server = await createServer({ root: process.cwd(), configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
const load = (name) => server.ssrLoadModule(`/src/${name}.js`);
const { game } = await load('game/state');
const { MAP } = await load('level/maps/index');
const C = await load('game/combat');
const P = await load('game/progress');
const { coop, dads, players, viewCentre } = await load('game/dads');
const { updatePads, padStatus } = await load('game/pad');
const { controls, readMoveDirection, wantedAngle, take } = await load('game/input');
const { tether, leaveCoop, APART } = await load('game/coop');
const { resetFlags, updateFlags } = await load('game/flags');
const { leash } = await load('game/move');
const [one, two] = dads;
const { combat, progress = P.progress } = C;

let passed = 0, failed = 0;
const check = (name, ok, extra = '') => { if (ok) passed++; else failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

const pad = (index, { axes = [0, 0, 0, 0], buttons = [] } = {}) => ({ index, id: `Xbox ${index}`, connected: true, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i), value: buttons.includes(i) ? 1 : 0 })) });
const frames = (list, seconds = 1 / 60) => { for (let t = 0; t < seconds - 1e-9; t += 1 / 60) { game.time += 1 / 60; updatePads(list, 1 / 60); } };
const fresh = () => { resetFlags(MAP); C.resetCombat(); };
fresh();

// ---- one player ----
frames([pad(0)]);
check('a pad lying there changes nothing', controls.device === 'keys' && padStatus.one === null);
frames([pad(0, { axes: [1, 0, 0, 0] })]);
const move = readMoveDirection(one.input.move);
check('left stick walks to the right of the screen', controls.device === 'pad' && move.x > 0.6 && move.z < -0.6, `${move.x.toFixed(2)} ${move.z.toFixed(2)}`);
frames([pad(0, { axes: [0.1, 0.1, 0, 0] })]);
check('a stick that does not rest at zero stands still', readMoveDirection(one.input.move).length() === 0);
frames([pad(0, { axes: [0, 0, 0, -1] })]);
const up = Math.atan2(-Math.SQRT1_2, -Math.SQRT1_2);
check('right stick points the gun', Math.abs(wantedAngle(readMoveDirection(one.input.move), 1) - up) < 0.01);
frames([pad(0, { axes: [1, 0, 0, 0] })], 1);
const along = readMoveDirection(one.input.move);
check('without the right stick he points where he walks', Math.abs(wantedAngle(along, 1) - Math.atan2(along.x, along.z)) < 0.01);
frames([pad(0)]);
frames([pad(0, { buttons: [0] })]);
check('A dashes', take('dash'));
frames([pad(0)]); frames([pad(0, { buttons: [2] })]);
check('X is the special', take('ability'));
frames([pad(0, { buttons: [2] })], 0.5);
check('a held button counts once', !take('ability'));
frames([]);
check('unplugged: keyboard again', controls.device === 'keys' && padStatus.one === null);

// ---- joining ----
fresh();
frames([pad(0, { buttons: [3] })], 0.5);
check('a short press of Y does not join', !coop.on);
frames([pad(0)]);
frames([pad(0, { buttons: [3] })], 1.1);
check('holding Y joins the second player', coop.on && padStatus.two === 0 && players().length === 2);
frames([pad(0, { buttons: [3] })], 1);
check('still holding does not throw him out again', coop.on);
frames([pad(0, { axes: [-1, 0, 0, 0] })]);
check('his stick walks the second dad', two.input.move.x < -0.6 && controls.device === 'keys', two.input.move.x.toFixed(2));
frames([pad(0)]); frames([pad(0, { buttons: [0] })]);
check('his A dashes the second dad only', two.input.take('dash') && !take('dash'));
frames([]);
check('unplugged: the computer takes him back', !coop.on && two.input.angle === null && two.input.move.length() === 0);
frames([pad(0, { axes: [1, 0, 0, 0] })]);
check('plugged in again: he is back', coop.on && padStatus.two === 0);
frames([pad(0)]); frames([pad(0, { buttons: [3] })], 1.1);
check('holding Y again leaves', !coop.on && padStatus.two === null);
frames([pad(0)]);

// two pads
frames([pad(0, { axes: [1, 0, 0, 0] }), pad(1)]);
frames([pad(0, { buttons: [3] }), pad(1)], 1.2);
check('player one cannot join with his own pad', !coop.on && padStatus.one === 0);
frames([pad(0), pad(1, { buttons: [3] })], 1.2);
check('a second pad joins', coop.on && padStatus.two === 1 && padStatus.one === 0);
frames([pad(0, { axes: [0, -1, 0, 0] }), pad(1, { axes: [0, 1, 0, 0] })]);
const mine = readMoveDirection(one.input.move);
check('each pad walks its own dad', mine.x < -0.6 && two.input.move.x > 0.6);

// ---- staying on one screen ----
const right = [Math.SQRT1_2, -Math.SQRT1_2];
const place = (d, k) => d.body.position.set(right[0] * k, 0, right[1] * k);
place(one, 0); place(two, APART.across + 1);
two.body.velocity.set(right[0] * 6 - right[1] * 2, 0, right[1] * 6 + right[0] * 2);
tether(two, one);
const out = two.body.velocity.x * right[0] + two.body.velocity.z * right[1];
check('cannot walk further apart', Math.abs(out) < 1e-6 && two.body.velocity.length() > 1.9, out.toFixed(3));
two.body.velocity.set(-right[0] * 6, 0, -right[1] * 6);
tether(two, one);
check('can always walk back', two.body.velocity.length() > 5.9);
check('the camera looks between them', Math.abs(viewCentre().x - right[0] * (APART.across + 1) / 2) < 1e-6);
check('the computer does not fetch him back', leash(30) === null);

// ---- flags and cards ----
fresh();
const zone = MAP.zones.find((z) => !z.final);
one.body.position.set(zone.x + 20, 0, zone.z); two.body.position.set(zone.x, 0, zone.z);
for (const e of C.enemies) e.active = false;
for (let i = 0; i < 30; i++) updateFlags(MAP, 1 / 30);
check('the second player raises a flag too', game.flags[zone.id].progress > 0.9);

P.progress.xp = P.xpNeed(P.progress.level);
P.checkLevel();
check('level up: player one picks first', !!P.progress.choices && P.chooser() === one && game.choosing);
const first = P.progress.choices[0], before = Object.values(two.build.owned).length;
P.choose(first);
check('then the second player', !!P.progress.choices && P.chooser() === two && game.choosing && Object.values(two.build.owned).length === before);
const rerolls = [one.build.rerolls, two.build.rerolls];
P.reroll();
check('his reroll is his own', one.build.rerolls === rerolls[0] && two.build.rerolls === rerolls[1] - 1);
const second = P.progress.choices[0];
P.choose(second);
check('both have their card and the fight goes on', !P.progress.choices && !game.choosing && two.build.owned[second] === 1 && one.build.owned[first] >= 1);

// the pad during the second player's turn
P.progress.xp = P.xpNeed(P.progress.level);
P.checkLevel();
P.choose(P.progress.choices[0]);
const held = Object.values(two.build.owned).reduce((a, b) => a + b, 0);
leaveCoop();
check('he leaves with cards open: they are picked for him', !P.progress.choices && !game.choosing && Object.values(two.build.owned).reduce((a, b) => a + b, 0) > held);

// every role level, played through
for (let i = 0; i < 2; i++) { frames([pad(1, { buttons: [3] })], 1.2); frames([pad(1)]); if (coop.on) break; }
while (P.progress.level < 8) {
  P.progress.xp = P.xpNeed(P.progress.level);
  P.checkLevel();
  while (P.progress.choices) P.choose(P.progress.choices[0]);
}
check('each gets his own role', coop.on && !!one.build.subclass && !!two.build.subclass, `${one.build.subclass} ${two.build.subclass}`);

console.log(`${passed} passed, ${failed} failed`);
await server.close();
process.exit(failed ? 1 : 0);
