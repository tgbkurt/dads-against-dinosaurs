// What the home page and the game's screens share: the switches, the choices in the address and the last ones.
// This file imports nothing, so that any screen can use it without an import cycle.

// Survive the wave at the Art Gallery: true puts it on the home page and the map screen.
export const WAVE_MODE_OPEN = true;
// The bigger Trout Lake, a test beside the normal one (not one of the levels): false takes it off both.
export const BIG_TROUT_LAKE_OPEN = true;
export const WAVE_ID = 'art-gallery';
export const BIG_ID = 'trout-lake-big';

const KEPT = 'dad:menu';
const params = () => new URLSearchParams(window.location.search);

// Who plays. 'one' is ?partner=0 (game/dads.js); 'two' has no mark in the address; 'players' is ?players=2, which only
// makes the game ask for player two until someone holds Y (CombatHud.jsx).
export const whoOf = (p) => (p.get('partner') === '0' ? 'one' : p.get('players') === '2' ? 'players' : 'two');

/** What the home page opens with: the address first, else what was played last. */
export function lastChoices() {
  const p = params();
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem(KEPT)) ?? {}; } catch { /* none, or damaged */ }
  const named = p.get('dad') ?? kept.dad;
  const here = ['dad', 'map', 'partner', 'players'].some((key) => p.has(key));
  return {
    dad: ['murat', 'jerry'].includes(named) ? 'murat' : 'alex',
    who: here ? whoOf(p) : kept.who ?? 'two',
    map: p.get('map') ?? kept.map ?? 'trout-lake',
  };
}

export function rememberChoices(choices) {
  try { localStorage.setItem(KEPT, JSON.stringify(choices)); } catch { /* the address still has them */ }
}

/** Writes the choices into the address, which opens the game. */
export function startRun({ dad, who, map }) {
  const p = params();
  for (const key of ['select', 'at', 'plan', 'partner', 'players']) p.delete(key);
  if (who === 'one') p.set('partner', '0');
  if (who === 'players') p.set('players', '2');
  else try { sessionStorage.removeItem('dad:coop'); } catch { /* nothing was kept then */ } // the second pad (game/pad.js)
  p.set('dad', dad);
  p.set('map', map);
  rememberChoices({ dad, who, map });
  window.location.search = p;
}

/** The address that leads back to the home page. */
export function mainMenuLink() {
  const p = params();
  for (const key of ['dad', 'at', 'plan']) p.delete(key);
  return `?${p}`;
}
