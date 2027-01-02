// Menus with a gamepad: moves the focus between the buttons of whatever screen is on top, presses them, goes back.
// It works on the page as it is, so a new screen needs nothing here but a line in SCREENS. The chosen button
// gets the class `pad-focus`.
const SCREENS = ['.meta', '.levelup', '.settings', '.plan', '.end', '.select']; // the first one found is on top
const ITEMS = 'button:not([disabled]), a[href], input:not([disabled])';
const WAIT = 0.6; // seconds a new screen ignores A: it is also the dash button, and it is being hammered
const REPEAT = 0.25; // seconds between steps while the stick is held

const doc = () => globalThis.document;
const screen = () => SCREENS.map((s) => doc()?.querySelector(s)).find(Boolean) ?? null;
export const menuOpen = () => !!screen();

let current = null, age = 0, seen = '', chosen = null, cool = 0, seenAt = 0;
// pads whose stick has been let go of on this screen: a stick still held from walking does not move the choice
const released = new Set();

const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };

function focus(el) {
  if (chosen !== el) chosen?.classList.remove('pad-focus');
  chosen = el;
  if (!el) return;
  el.classList.add('pad-focus');
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/** The closest item in a direction, seen from the chosen one. */
function step(items, from, dir) {
  const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const [x, y] = centre(from), [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  let best = null, near = Infinity;
  for (const el of items) {
    if (el === from) continue;
    const [u, v] = centre(el), along = (u - x) * dx + (v - y) * dy, aside = Math.abs((u - x) * dy) + Math.abs((v - y) * dx);
    if (along < 4) continue;
    // left and right stay in their row where there is something in it: a wrapped list would jump a line otherwise
    const row = dx && Math.abs(v - y) > from.getBoundingClientRect().height / 2 ? 10000 : 0;
    const score = along + aside * 2 + row;
    if (score < near) { near = score; best = el; }
  }
  return best;
}

const escape = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }));

/** `dir`: a d-pad press; `stick`: the left stick {x, y up, size}; ok/back/start/view: presses; `tab`: -1 LB, 1 RB. */
export function menuPad({ dir, stick, ok, back, start, view, tab }, dt, pad = 0) {
  const top = screen();
  if (!top) return;
  const items = [...top.querySelectorAll(ITEMS)].filter(visible);
  const now = performance.now() / 1000, what = items.map((el) => el.textContent).join('|');
  if (top !== current || (top.matches('.levelup') && what !== seen) || now - seenAt > 0.5) { // a new screen, or new cards
    if (top !== current || what !== seen) { age = now; released.clear(); }
    current = top;
  }
  seen = what;
  seenAt = now;
  // not the map screen's wave box: pressing A straight away should not leave the flag maps
  if (!items.includes(chosen)) focus(items.find((el) => el.matches('[data-pad-first]')) ?? items.find((el) => el.matches('.poster, .ribbon')) ?? items.find((el) => !el.closest('.wavebill')) ?? items[0] ?? null);
  else chosen.classList.add('pad-focus');

  cool -= dt;
  if (stick.size < 0.3) released.add(pad);
  if (!dir && released.has(pad) && stick.size > 0.6 && cool <= 0) dir = Math.abs(stick.x) > Math.abs(stick.y) ? (stick.x > 0 ? 'right' : 'left') : stick.y > 0 ? 'up' : 'down';
  if (stick.size < 0.3 && !dir) cool = 0;
  if (dir && chosen) {
    cool = REPEAT;
    if (chosen.type === 'range' && (dir === 'left' || dir === 'right')) slide(chosen, dir === 'right' ? 1 : -1);
    else focus(step(items, chosen, dir) ?? chosen);
  }
  if (ok && chosen && now - age > WAIT) chosen.click();
  // the home page: LB and RB step through its tabs, Start plays
  if (top.matches('.select') && now - age > WAIT) {
    if (tab) {
      const tabs = [...top.querySelectorAll('[data-tab]')];
      const next = tabs[Math.max(0, Math.min(tabs.length - 1, tabs.findIndex((el) => el.matches('.on')) + tab))];
      if (next && !next.matches('.on')) { next.click(); focus(next); }
    }
    if (start) top.querySelector('[data-play]')?.click();
  }
  if (back && !top.matches('.levelup, .end, .select')) escape();
  if ((start || view) && top.matches('.settings, .plan')) escape();
}

// React only hears of a slider's new value through the native setter and an input event.
function slide(input, by) {
  const next = Math.max(Number(input.min), Math.min(Number(input.max), Number(input.value) + by * (Number(input.step) || 1)));
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, String(next));
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

// A plain ring so that the choice shows; the screens may style `.pad-focus` as they like.
if (doc()) {
  const style = doc().createElement('style');
  style.textContent = ':where(.pad-focus) { outline: 4px solid #6fe3ff !important; outline-offset: 3px; }';
  doc().head.append(style);
}
