// The player's own settings; remembered by the browser.
const KEY = 'dad:settings';

export const settings = {
  effects: 1, // opacity of the dad's own effects, 0.2 to 1; enemy warnings always stay fully visible
  manualAim: false, // off: the gun picks its targets; on: it follows the mouse
  music: 0.7, // volume of the music, 0 to 1
  sounds: 0.8, // volume of all other sounds, 0 to 1
};
const LEAST = { effects: 0.2, music: 0, sounds: 0 }; // the settings that are a number up to 1

try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY))); } catch { /* no storage, for example in Node */ }

export function setSetting(name, value) {
  settings[name] = name in LEAST ? Math.min(1, Math.max(LEAST[name], Number(value) || 0)) : !!value;
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* it still applies to this run */ }
}
