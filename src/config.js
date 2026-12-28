// The game's settings. The camera values are locked by design:
// no code changes them while the game runs.
export const CAMERA = Object.freeze({
  pitchDeg: 50, // downward tilt
  yawDeg: 45, // isometric horizontal angle
  fov: 38,
  distance: 36, // sets the size of the character on screen
  followTime: 0.22, // how softly it follows (seconds)
});

import { MAP } from './level/maps/index.js';

const params = new URLSearchParams(window.location.search);
const at = import.meta.env.DEV && params.get('at')?.split(',').map(Number); // while developing, start elsewhere with ?at=x,z

export const PLAYER = Object.freeze({
  speed: 6.6, // m/s
  accelTime: 0.045, // short: he starts, stops and turns at once
  turnTime: 0.07,
  aimTime: 0.035, // the gun swings to its target
  radius: 0.36,
  halfHeight: 0.54,
  spawn: at ? [at[0], 0.2, at[1]] : MAP?.spawn ?? [1.5, 0, 3],
});

export const INPUT = Object.freeze({
  stickRadius: 60, // px
  stickDeadZone: 10, // px
});

// ?dad=murat plays the other dad; without it the select screen opens.
// Names shown to the player are Alex (striped shirt) and Murat (beard); the model files keep their old names.
const murat = ['murat', 'jerry'].includes(params.get('dad'));
export const DAD = murat ? 'jerry' : 'hank';
export const DAD_NAME = murat ? 'Murat' : 'Alex';

export const QUALITY = Object.freeze({
  low: params.get('fx') === 'low', // for weak machines and automated tests
});
