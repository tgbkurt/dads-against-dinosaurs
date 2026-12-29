// The player's own settings; remembered by the browser.
const KEY = 'dad:settings';

export const settings = {
  effects: 1, // opacity of the dad's own effects, 0.2 to 1; enemy warnings always stay fully visible
  manualAim: true, // on: the dad points where the mouse is; off: he picks his targets. Touch screens always work as if off (input.js)
  music: 0.7, // volume of the music, 0 to 1
  sounds: 0.8, // volume of all other sounds, 0 to 1
  graphics: 'auto', // auto, high, medium or low: see src/gfx/quality.js
};
const CHOICES = { graphics: ['auto', 'high', 'medium', 'low'] };
const LEAST = { effects: 0.2, music: 0, sounds: 0 }; // the settings that are a number up to 1

// 2 and 3: the mouse aims unless it is switched off in the settings screen; automatic aim saved before that (by the
// old default, or by a T pressed by accident next to WASD) does not count
const VERSION = 3;
try {
  const { version, ...saved } = JSON.parse(localStorage.getItem(KEY)) ?? {};
  if (version !== VERSION) delete saved.manualAim;
  Object.assign(settings, saved);
} catch { /* no storage, for example in Node */ }
// ?aim=auto or ?aim=mouse for this visit, used by the tests
const asked = new URLSearchParams(globalThis.window?.location?.search ?? '').get('aim');
if (asked) settings.manualAim = asked !== 'auto';
let keptAim = settings.manualAim; // what is remembered: the T key only lasts for this visit

export function setSetting(name, value, keep = true) {
  if (name in CHOICES) settings[name] = CHOICES[name].includes(value) ? value : CHOICES[name][0];
  else settings[name] = name in LEAST ? Math.min(1, Math.max(LEAST[name], Number(value) || 0)) : !!value;
  if (name === 'manualAim' && keep) keptAim = settings.manualAim;
  try { localStorage.setItem(KEY, JSON.stringify({ ...settings, manualAim: keptAim, version: VERSION })); } catch { /* it still applies to this run */ }
}
