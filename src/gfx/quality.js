// Graphics levels. The setting is `settings.graphics`: 'auto' (default), 'high', 'medium' or 'low'.
// Auto starts at a level that suits the graphics chip and only ever steps down, when the game stays slow; the browser
// remembers where it ended, except on strong chips. ?level=high|medium|low pins a level for this visit (?fx=high too),
// ?q=ao:0,dpr:1 overrides single values. ?fx=low is also the stripped picture for automated tests (QUALITY in config.js).
import { useSyncExternalStore } from 'react';
import { settings } from '../game/settings.js';

export const LEVELS = ['low', 'medium', 'high'];
// Up to `smaa` a change shows at once; from `lamps` on it counts from the next page load, because it would rebuild every shader mid-fight.
//   dpr: pixels drawn per CSS pixel at most; fog: steps, fogScale: its size is 1/n; mirror, spots, moonEvery: redrawn every n frames (mirror 0: off)
const TABLE = {
  high: { dpr: 1.5, ao: 1, fog: 14, fogScale: 2, mirror: 2, mirrorScale: 0.5, spots: 2, moonEvery: 1, rain: 1, tufts: 1, smaa: 1, lamps: 12, lampShadows: 2, torchShadow: 1, moon: 2048 },
  medium: { dpr: 1, ao: 1, fog: 9, fogScale: 3, mirror: 4, mirrorScale: 0.35, spots: 6, moonEvery: 2, rain: 0.6, tufts: 1, smaa: 1, lamps: 8, lampShadows: 0, torchShadow: 1, moon: 1024 },
  low: { dpr: 0.75, ao: 0, fog: 6, fogScale: 4, mirror: 0, mirrorScale: 0.35, spots: 6, moonEvery: 3, rain: 0.4, tufts: 0, smaa: 0, lamps: 5, lampShadows: 0, torchShadow: 0, moon: 1024 },
};
const params = new URLSearchParams(globalThis.window?.location?.search ?? '');
const wanted = params.get('level') ?? params.get('fx');
const pinned = LEVELS.includes(wanted) ? wanted : null;
const single = Object.fromEntries((params.get('q') ?? '').split(',').filter(Boolean).map((s) => s.split(':')).map(([k, n]) => [k, Number(n)]));

function chip() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch { return ''; }
}
function guess(name) {
  if (/swiftshader|llvmpipe|basic render|mali|adreno|powervr/i.test(name)) return 'low';
  if (/apple m\d+ (pro|max|ultra)/i.test(name)) return 'high';
  if (/apple|intel|iris|uhd|radeon\(tm\) graphics|vega \d+ graphics|radeon \d+m|geforce (mx|gt )/i.test(name)) return 'medium';
  return 'high';
}

const KEY = 'dad:graphics-auto';
const NAME = globalThis.document ? chip() : '';
const FIRST = guess(NAME);
let auto = FIRST;
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved?.chip === NAME && LEVELS.includes(saved.level)) auto = saved.level;
} catch { /* no storage */ }

export const levelName = () => pinned ?? (LEVELS.includes(settings.graphics) ? settings.graphics : auto);

let shown = null, told = null, values = null, eased = false;
/** The values in force right now. */
export function quality() {
  const name = levelName();
  if (name !== shown) {
    shown = name;
    eased = false;
    values = { ...TABLE[name], ...single };
  }
  return values;
}
/** What the page was loaded with. */
export const START = Object.freeze({ ...quality() });

const listeners = new Set();
const listen = (tell) => { listeners.add(tell); return () => listeners.delete(tell); };
/** For components that look different per level. */
export const useQuality = () => useSyncExternalStore(listen, quality);
/** Once per frame (Gfx.jsx): passes on a new level, whoever chose it. */
export function refreshQuality() {
  if (quality() === told) return;
  told = values;
  listeners.forEach((tell) => tell());
}
export const pixelRatio = () => Math.min(Math.max(1, window.devicePixelRatio || 1), quality().dpr);

/** A small saving nobody notices: reflection and lamp shadows are redrawn less often. */
export function ease() {
  if (eased || pinned) return;
  eased = true;
  if (values.mirror) values.mirror = Math.max(4, values.mirror);
  values.spots = Math.max(6, values.spots);
}

/** One level down, only when the level is chosen automatically. */
export function stepDown() {
  const i = LEVELS.indexOf(auto);
  if (pinned || LEVELS.includes(settings.graphics) || i < 1) return false;
  auto = LEVELS[i - 1];
  // a strong chip was probably busy with another program: next time it starts at full quality again
  if (FIRST !== 'high') try { localStorage.setItem(KEY, JSON.stringify({ chip: NAME, level: auto })); } catch { /* counts for this visit */ }
  return true;
}
