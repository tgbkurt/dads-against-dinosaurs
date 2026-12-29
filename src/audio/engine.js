// The sound player: loads the files, limits how many sounds play at once, places them left and right,
// and fades between music tracks. It knows nothing about the game (see watch.js).
import files from './files.json';
import { SOUNDS } from './sounds.js';

const VOICES = 26; // most effects at once; a more important sound takes the place of a lesser one
const FADE = 2.5; // seconds from one music track to the next
const url = (stem) => `/assets/sounds/${stem}.ogg`;

let ctx = null, out, musicBus, soundBus, loopBus;
const buffers = new Map(); // file -> promise of the decoded sound, or null if it cannot be played
const ready = new Map(); // file -> decoded sound
const voices = []; // playing now: {name, order, source, gain}
const lastAt = {}; // name -> when it last started
const lastPick = {};
export const audio = { played: {}, dropped: 0, loaded: 0, track: null, loops: {} }; // read by the automated test

const node = (value, to) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
const glide = (param, value, seconds) => { param.cancelScheduledValues(ctx.currentTime); param.setTargetAtTime(value, ctx.currentTime, seconds / 3); };

export const running = () => ctx?.state === 'running';
export const voicesNow = () => voices.length;

/** Browsers only allow sound after a key or click, so this is called from one. */
export function unlock() {
  if (!ctx) {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    ctx = new Context({ latencyHint: 'interactive' });
    out = ctx.createDynamicsCompressor(); // catches the peaks when a lot happens at once
    Object.assign(out.threshold, { value: -14 });
    out.ratio.value = 8;
    out.attack.value = 0.004;
    out.release.value = 0.2;
    out.connect(ctx.destination);
    musicBus = node(0, out);
    soundBus = node(0, out);
    loopBus = node(1, soundBus);
    if (import.meta.env.DEV) { audio.tap = ctx.createAnalyser(); audio.tap.fftSize = 8192; out.connect(audio.tap); }
  }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
}
/** No sound from a tab in the background. */
export function sleep(hidden) {
  if (!ctx) return;
  (hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
}

export function load(stem) {
  if (!buffers.has(stem)) {
    buffers.set(stem, fetch(url(stem)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((data) => ctx.decodeAudioData(data)).then((b) => { ready.set(stem, b); audio.loaded++; return b; })
      .catch(() => null)); // the game goes on without this sound
  }
  return buffers.get(stem);
}
/** Loads all effects a few at a time, so the game itself is not held up. */
export async function loadEffects() {
  if (!ctx) return;
  const list = Object.keys(SOUNDS).flatMap((name) => files[SOUNDS[name].file ?? name] ?? []);
  const next = async () => { while (list.length) await load(list.shift()); };
  await Promise.all([next(), next(), next(), next()]);
}

/** Volumes 0 to 1 from the settings; `quiet` is on while a menu is open. */
let volumes = '';
export function setVolumes(music, sounds, quiet) {
  const now = [music, sounds, quiet].join();
  if (!ctx || now === volumes) return;
  volumes = now;
  audio.quiet = quiet;
  glide(musicBus.gain, music * music * (quiet ? 0.45 : 1), 0.4); // squared: a slider then feels even to the ear
  glide(soundBus.gain, sounds * sounds, 0.1);
  glide(loopBus.gain, quiet ? 0.3 : 1, 0.4);
}

function free(order) {
  if (voices.length < VOICES) return true;
  let least = voices[0];
  for (const v of voices) if (v.order < least.order) least = v; // the oldest of the least important
  if (least.order > order) return false;
  least.end();
  return true;
}

/**
 * Plays one effect. `pan` -1 to 1 and `level` 0 to 1 come from where it happens; `rate` is pitch and speed;
 * `delay` in seconds. Returns false if it was left out because too much is playing already.
 */
export function play(name, { pan = 0, level = 1, rate = 1, delay = 0 } = {}) {
  const spec = SOUNDS[name];
  if (!running() || !spec || level < 0.03) return false;
  const now = ctx.currentTime;
  if (now - (lastAt[name] ?? -9) < (spec.gap ?? 0.04)) return false;
  let same = 0;
  for (const v of voices) if (v.name === name) same++;
  const order = spec.order ?? 1;
  if (same >= (spec.most ?? 3) || !free(order)) { audio.dropped++; return false; }

  const stems = files[spec.file ?? name];
  if (!stems) return false;
  let n = Math.floor(Math.random() * stems.length);
  if (stems.length > 1 && n === lastPick[name]) n = (n + 1) % stems.length; // never the same one twice in a row
  const buffer = ready.get(stems[n]);
  if (!buffer) return false; // not loaded yet
  lastPick[name] = n;
  lastAt[name] = now;

  const source = ctx.createBufferSource(), gain = ctx.createGain(), side = ctx.createStereoPanner();
  source.buffer = buffer;
  const vary = spec.vary ?? 0.06;
  source.playbackRate.value = rate * (spec.rate ?? 1) * (1 + (Math.random() * 2 - 1) * vary);
  gain.gain.value = (spec.gain ?? 0.5) * level;
  side.pan.value = pan;
  source.connect(gain).connect(side).connect(soundBus);
  const voice = {
    name, order,
    end: () => {
      voices.splice(voices.indexOf(voice), 1);
      source.onended = null;
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.015); // a hard stop would click
      source.stop(ctx.currentTime + 0.08);
    },
  };
  source.onended = () => voices.splice(voices.indexOf(voice), 1);
  voices.push(voice);
  source.start(now + delay);
  audio.played[name] = (audio.played[name] ?? 0) + 1;
  return true;
}

/** Cuts off an effect that is still playing, for one that stops with what it stands for. */
export function hush(name) {
  for (const v of voices.filter((q) => q.name === name)) v.end();
}

// ---- things that keep playing: one music track, and loops such as the rain or a car alarm ----
const loops = {}; // slot -> {stem, gain, source}

/** Puts `stem` in a slot, fading out what played there before; null empties the slot. */
export async function loop(slot, stem, level = 1, fade = FADE) {
  if (!ctx) return;
  const old = loops[slot];
  if ((old?.stem ?? null) === stem) {
    if (old && old.level !== level) { old.level = level; if (old.gain) glide(old.gain.gain, level, 0.3); }
    return;
  }
  const mine = stem ? { stem, level, gain: null, source: null } : null;
  loops[slot] = mine;
  if (slot === 'music') audio.track = stem; else audio.loops[slot] = stem;
  const stop = () => {
    if (!old?.source) return;
    glide(old.gain.gain, 0, fade);
    old.source.stop(ctx.currentTime + fade * 2);
    old.source = null;
    if (slot === 'music') { buffers.delete(old.stem); ready.delete(old.stem); } // a decoded track is about 30 MB
  };
  if (!mine) { stop(); return; }
  const buffer = await load(stem); // the old one plays on until the new one is ready
  stop();
  if (!buffer || loops[slot] !== mine) return;
  mine.gain = node(0, slot === 'music' ? musicBus : loopBus);
  mine.source = ctx.createBufferSource();
  mine.source.buffer = buffer;
  mine.source.loop = true;
  mine.source.connect(mine.gain);
  mine.source.start();
  glide(mine.gain.gain, mine.level, fade);
}
