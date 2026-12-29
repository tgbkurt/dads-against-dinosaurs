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

const VERSION = 2; // 2: the mouse aims unless switched off; the old default saved before that does not count
try {
  const { version, ...saved } = JSON.parse(localStorage.getItem(KEY)) ?? {};
  if (version !== VERSION) delete saved.manualAim;
  Object.assign(settings, saved);
} catch { /* no storage, for example in Node */ }
// ?aim=auto or ?aim=mouse for this visit, used by the tests
const asked = new URLSearchParams(globalThis.window?.location?.search ?? '').get('aim');
if (asked) settings.manualAim = asked !== 'auto';

export function setSetting(name, value) {
  if (name in CHOICES) settings[name] = CHOICES[name].includes(value) ? value : CHOICES[name][0];
  else settings[name] = name in LEAST ? Math.min(1, Math.max(LEAST[name], Number(value) || 0)) : !!value;
  try { localStorage.setItem(KEY, JSON.stringify({ ...settings, version: VERSION })); } catch { /* it still applies to this run */ }
}
