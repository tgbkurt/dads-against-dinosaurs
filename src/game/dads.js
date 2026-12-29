// The two dads. The one the player picked leads; the other fights beside him and is driven by the computer
// (partner.js) until a second player takes over. Both have the same shape, so everything in the game can
// go through `dads`. This file imports no game logic: the lead's parts are filled in by progress.js,
// skills.js and combat.js, which also export them under their old names (stats, progress, skills, combat).
import * as THREE from 'three';
import { DAD } from '../config.js';
import { MAP } from '../level/maps/index.js';
import { game } from './state.js';

const NAMES = { hank: 'Alex', jerry: 'Murat' };
const BUFFER = 0.15; // seconds: pressing a moment too early still counts

/** What a dad wants to do. Whoever drives him only writes here. */
const newInput = () => {
  const asked = {};
  return {
    move: new THREE.Vector3(), // walking direction, length 0 to 1
    rush: 1, // walking speed factor, used to catch up
    angle: null, // where he points the gun; null: he turns to a target of his own choice
    prefer: null, // (e) => number, added to a dinosaur's score when the gun picks: lower is shot first
    warp: null, // {x, z}: put him there at once; only for the partner, and only when he is lost (move.js)
    press(action) { asked[action] = game.time; }, // 'dash' or 'ability'
    take(action) { // true once for every press
      if (!(game.time - asked[action] < BUFFER)) return false;
      delete asked[action];
      return true;
    },
  };
};

const newDad = (kind, body) => ({
  kind, // name of his model and gun: hank is Alex, jerry is Murat
  name: NAMES[kind],
  body, // {position, velocity, heading}
  walk: { previous: new THREE.Vector3(), current: new THREE.Vector3() }, // the last two physics steps
  input: newInput(),
  stats: {}, // what his cards add up to
  build: {}, // {owned, subclass, banished, last}: his cards
  skills: {}, // dash and ability
  ability: null, // his entry in ABILITIES
  self: {}, // health and everything his weapons are doing
});

/** The part of `self` both dads have. down: out of the fight until the other one helps him up. */
export const freshSelf = () => ({
  hp: 100, maxHp: 100, hurtAt: -10, hurtBy: {},
  down: false, downAt: -10, upAt: -10, revive: 0, // revive: 0 to 1 while he is helped up
  aimAt: null, // whom he turns to while nobody points the gun for him
  target: null, targetAt: 0, // whom the gun fires at: always inside its range and cone
  shooting: false, cooldown: 0, muzzle: new THREE.Vector3(), shots: [],
  volley: { at: -1, angle: 0, hits: [] }, // the last shot fired, for drawing the bullets
  sandals: [], // {x, z}
  grillAt: 0, grillRadius: 0, nextGrill: 0, // last grill burst
  jokeAt: 0, jokeRadius: 0, joke: '', nextJoke: 0,
});

export const lead = newDad(DAD, game.player);
// ?partner=0 plays alone
export const partner = MAP && new URLSearchParams(window.location.search).get('partner') !== '0'
  ? newDad(DAD === 'hank' ? 'jerry' : 'hank', { position: new THREE.Vector3(), velocity: new THREE.Vector3(), heading: Math.PI / 4 })
  : null;
export const dads = partner ? [lead, partner] : [lead];

export const distanceTo = (d, x, z) => Math.hypot(d.body.position.x - x, d.body.position.z - z);
