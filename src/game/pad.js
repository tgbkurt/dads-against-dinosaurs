// Gamepads (the browser's Gamepad API, "standard" layout: Xbox and most others).
//   left stick: walk       right stick: point the gun       (the gun fires by itself)
//   A, LB, LT: dash        X, RB, RT: special               Start: settings / pause    View: map
//   In menus: d-pad or left stick to choose, A to press, B to go back.
// A second player holds Y for a second to join, and again to leave. The pad player one is using cannot join.
import { controls, press, screenAngle, toWorld, useDevice } from './input.js';
import { coop, lead, partner } from './dads.js';
import { game } from './state.js';
import { settings } from './settings.js';
import { progress, UPGRADES } from './progress.js';
import { joinCoop, leaveCoop } from './coop.js';
import { menuOpen, menuPad } from './padmenu.js';

export const DEAD = 0.22, AIM_DEAD = 0.35, JOIN_HOLD = 1;
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VIEW = 8, START = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;
const DASH = [A, LB, LT], SPECIAL = [X, RB, RT];
const KEPT = 'dad:coop'; // the second player stays through "Play again" and a change of map

/** For the screens: how many pads are there, who holds which, and how far a join or leave has got (0 to 1). */
export const padStatus = { count: 0, one: null, two: null, joining: 0 };

const before = new Map(); // pad index -> buttons held last frame
const heldY = new Map(); // pad index -> seconds
// two: the second player's pad, {id, index, one: player one's index}; wanted: the same, kept from before a reload or an unplug
let last = null, two = null, wanted = null;

/** A stick with its dead zone taken out: {x, y, size 0..1}; y is up. */
export function stick(x = 0, y = 0, dead = DEAD) {
  const size = Math.hypot(x, y);
  if (size <= dead) return { x: 0, y: 0, size: 0 };
  const out = Math.min(1, (size - dead) / (1 - dead));
  return { x: (x / size) * out, y: (-y / size) * out, size: out };
}

const read = (pad) => ({
  index: pad.index, id: pad.id,
  held: pad.buttons.map((b) => b.pressed || b.value > 0.5),
  move: stick(pad.axes[0], pad.axes[1]),
  aim: stick(pad.axes[2], pad.axes[3], AIM_DEAD),
});

const touched = (p) => p.held.some(Boolean) || p.move.size > 0.3 || p.aim.size > 0;

const turnOfTwo = () => progress.choices && progress.turn === partner;
// a flag reward is for both, every other card screen is one player's
const ownCards = () => progress.choices && !UPGRADES[progress.choices[0]].reward;

/** One look at all pads. `list`: what navigator.getGamepads() gives; `dt` in seconds. */
export function updatePads(list, dt) {
  const pads = [...list].filter((p) => p && p.connected !== false).map(read);
  padStatus.count = pads.length;
  const find = (i) => pads.find((p) => p.index === i) ?? null;

  // unplugged
  if (padStatus.two !== null && !find(padStatus.two)) { padStatus.two = null; wanted = two; leaveCoop(); remember({ ...wanted, one: padStatus.one }); }
  if (padStatus.one !== null && !find(padStatus.one)) {
    padStatus.one = null;
    if (controls.device === 'pad') { useDevice('keys'); if (!menuOpen()) key('Escape'); } // the game waits for him
  }
  // a second player who was here before comes back with the same pad
  if (wanted && !coop.on) {
    const back = comingBack(pads);
    if (back === false) { wanted = null; remember(null); } // no telling which one it was: hold Y again
    else if (back && back.index !== padStatus.one && touched(back) && join(back)) wanted = null;
  }

  // player one is whoever touches a pad that is not player two's
  for (const p of pads) {
    if (p.index === padStatus.two) continue;
    const newPress = p.held.some((on, i) => on && i !== Y && !before.get(p.index)?.[i]);
    if (padStatus.one === null || (p.index !== padStatus.one && (newPress || p.move.size > 0.5))) {
      if (touched(p) && !(p.held[Y] && padStatus.one === null && controls.device === 'keys')) padStatus.one = p.index;
    }
    if (p.index === padStatus.one && (newPress || p.move.size > 0 || p.aim.size > 0)) useDevice('pad');
  }

  // holding Y: join or leave
  padStatus.joining = 0;
  for (const p of pads) {
    const mine = p.index === padStatus.one && controls.device === 'pad';
    if (!p.held[Y] || mine || (coop.on && p.index !== padStatus.two) || !partner) { heldY.delete(p.index); continue; }
    const t = (heldY.get(p.index) ?? 0) + dt;
    heldY.set(p.index, t);
    padStatus.joining = Math.max(padStatus.joining, Math.min(1, t / JOIN_HOLD));
    if (t >= JOIN_HOLD && t - dt < JOIN_HOLD) { // once per hold
      if (coop.on) { padStatus.two = null; remember(null); leaveCoop(); }
      else join(p);
    }
  }

  const one = find(padStatus.one), other = find(padStatus.two);
  const pressed = (p) => p.held.map((on, i) => on && !before.get(p.index)?.[i]);

  if (menuOpen()) {
    // the second player's cards are his to pick; everything else belongs to whoever presses
    for (const p of pads) {
      if (coop.on && ownCards() && p !== (turnOfTwo() ? other : one)) continue;
      const hit = pressed(p);
      const dir = hit[UP] ? 'up' : hit[DOWN] ? 'down' : hit[LEFT] ? 'left' : hit[RIGHT] ? 'right' : null;
      // Overtime is player one's to call, though either pad may pick the flag's reward
      const notHis = coop.on && p !== one && globalThis.document?.querySelector('.overtime.pad-focus');
      menuPad({ dir, stick: p.move, ok: hit[A] && !notHis, back: hit[B], start: hit[START], view: hit[VIEW], tab: hit[LB] ? -1 : hit[RB] ? 1 : 0 }, dt, p.index);
    }
    Object.assign(controls.stick, { x: 0, y: 0 });
    if (other) partner.input.move.set(0, 0, 0);
  } else {
    if (one) play(one, pressed(one));
    else Object.assign(controls.stick, { x: 0, y: 0 });
    if (other) second(other, pressed(other));
  }
  for (const p of pads) before.set(p.index, p.held);
  if (padStatus.two !== null && padStatus.one !== null && two.one !== padStatus.one) { two.one = padStatus.one; remember(two); }
}

/**
 * The pad that was player two, among those there now. Controllers of one model share an id, so the place it
 * had counts first. null: not there yet. false: several could be it.
 */
function comingBack(pads) {
  const same = pads.filter((p) => p.id === wanted.id && p.index !== padStatus.one);
  const there = same.find((p) => p.index === wanted.index);
  if (there) return there;
  if (same.length > 1) return false;
  return same[0] && same[0].index !== wanted.one ? same[0] : null;
}

function join(p) {
  if (!joinCoop()) return false;
  padStatus.two = p.index;
  if (padStatus.one === p.index) padStatus.one = null;
  two = { id: p.id, index: p.index, one: padStatus.one };
  remember(two);
  return true;
}

function remember(pad) {
  try { if (pad) sessionStorage.setItem(KEPT, JSON.stringify(pad)); else sessionStorage.removeItem(KEPT); } catch { /* only for this run then */ }
}

/** The keys the pad stands in for: the screens already listen to them. */
function key(code) {
  if (globalThis.KeyboardEvent) window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true }));
}

function play(p, hit) {
  if (controls.device !== 'pad') { Object.assign(controls.stick, { x: 0, y: 0 }); return; }
  const s = controls.stick;
  s.x = p.move.x;
  s.y = p.move.y;
  if (p.aim.size > 0) { s.aim = screenAngle(p.aim.x, p.aim.y); s.aimAt = game.time; }
  if (DASH.some((b) => hit[b])) press('dash');
  if (SPECIAL.some((b) => hit[b])) press('ability');
  if (hit[START]) key('Escape');
  if (hit[VIEW]) key('KeyM');
}

const aimTwo = { angle: null, at: -10 };
function second(p, hit) {
  const { input, body } = partner;
  toWorld(p.move.x, p.move.y, input.move);
  if (p.aim.size > 0) { aimTwo.angle = screenAngle(p.aim.x, p.aim.y); aimTwo.at = game.time; }
  const walking = input.move.lengthSq() > 0 ? Math.atan2(input.move.x, input.move.z) : null;
  const held = aimTwo.angle !== null && game.time - aimTwo.at < 0.5;
  input.angle = !settings.manualAim ? null : held ? aimTwo.angle : walking ?? aimTwo.angle ?? body.heading;
  if (DASH.some((b) => hit[b])) input.press('dash');
  if (SPECIAL.some((b) => hit[b])) input.press('ability');
  if (hit[START]) key('Escape');
  if (hit[VIEW]) key('KeyM');
}

/** Looks at the pads every frame, also while a menu has the game stopped. */
export function startPads() {
  if (!globalThis.navigator?.getGamepads) return;
  try { wanted = JSON.parse(sessionStorage.getItem(KEPT)); } catch { /* nothing to come back to */ }
  const tick = (now) => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.1, last === null ? 0 : (now - last) / 1000);
    last = now;
    let list = [];
    try { list = navigator.getGamepads(); } catch { return; } // blocked by the browser
    updatePads(list, dt);
  };
  requestAnimationFrame(tick);
}
if (import.meta.env?.DEV && globalThis.window) window.__pad = { padStatus, coop, controls, lead, partner, progress }; // read by the automated tests
