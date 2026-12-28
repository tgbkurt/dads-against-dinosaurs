// Sound and music. main.jsx calls startAudio once; everything else happens by watching the game.
import { settings } from '../game/settings.js';
import { game } from '../game/state.js';
import { audio, load, loadEffects, loop, running, setVolumes, sleep, unlock, voicesNow } from './engine.js';
import { MUSIC } from './sounds.js';
import { watchGame } from './watch.js';

const GESTURES = ['pointerdown', 'pointerup', 'keydown'];

/** `select` is true on the dad select screen, which only has the title music. */
export function startAudio({ select = false } = {}) {
  let loaded = false;
  const gesture = () => {
    unlock();
    if (!loaded) { loaded = true; if (!select) loadEffects(); }
  };
  for (const type of GESTURES) window.addEventListener(type, gesture, { capture: true, passive: true }); // stays: a phone can stop the sound again
  document.addEventListener('visibilitychange', () => sleep(document.hidden));

  const frame = () => {
    requestAnimationFrame(frame);
    setVolumes(settings.music, settings.sounds, !select && game.paused && !(game.menu && document.querySelector('.settings'))); // full volume while the sliders are open
    if (select) loop('music', MUSIC.title.stem, MUSIC.title.level, 1);
    else watchGame();
  };
  requestAnimationFrame(frame);
  if (import.meta.env.DEV) window.__audio = { audio, load, running, voicesNow };
}
