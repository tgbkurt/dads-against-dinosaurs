// The first time a kind of mark shows on a dinosaur, one line says what it is worth. Once per kind, ever: what has
// been said is kept in a cookie (like the save in game/meta.js, so it holds when the game starts on another port).
import { useRef } from 'react';
import { enemies } from '../../game/combat.js';
import { game } from '../../game/state.js';
import { follow, pixels } from './screen.js';

const HINTS = {
  boom: 'Shoot the bomber to blow up its pack',
  calling: 'Stop the caller before help comes',
  open: 'Hit the salesman while he’s open',
};
const SECONDS = 4.5;
const KEY = 'dad_hints';

const seen = new Set((document.cookie.split('; ').find((c) => c.startsWith(`${KEY}=`))?.slice(KEY.length + 1) ?? '').split('.'));
function remember(mark) {
  seen.add(mark);
  document.cookie = `${KEY}=${[...seen].filter((m) => HINTS[m]).join('.')}; max-age=34560000; path=/; samesite=strict`;
}

const onScreen = (e) => {
  const [x, y] = pixels(e.x, 1, e.z);
  return x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight;
};

// Drawn ten times a second with the rest of the fight HUD.
// A boss is marked 'open' too, but the boss bar says so itself: that tip is only about the salesman (pachy).
export function MarkHint() {
  const shown = useRef(null); // {mark, until}
  if (shown.current && game.time >= shown.current.until) shown.current = null;
  if (!shown.current) {
    follow();
    const e = enemies.find((q) => q.active && HINTS[q.mark] && (q.mark !== 'open' || q.type === 'pachy') && !seen.has(q.mark) && onScreen(q));
    if (e) { shown.current = { mark: e.mark, until: game.time + SECONDS }; remember(e.mark); }
  }
  if (!shown.current) return null;
  return <div className="tip" role="status" key={shown.current.mark}><b>Tip</b>{HINTS[shown.current.mark]}</div>;
}
