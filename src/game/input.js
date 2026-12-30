import * as THREE from 'three';
import { CAMERA, INPUT } from '../config.js';
import { setSetting, settings } from './settings.js';
import { game } from './state.js';

// The player walks and points the gun; it fires by itself (combat.js).
//  - Gamepad (pad.js): left stick walks, right stick points the gun. Whatever was touched last counts.
//  - Keyboard: WASD or arrow keys, aligned to the screen (W = up on screen).
//  - Space or Shift dashes, E or Q uses the dad's ability (skills.js).
//  - Mouse: the dad points the gun at it, whichever way he walks. There is no click to shoot.
//  - Touch: the first point touched becomes the centre of a virtual joystick; the dad aims by himself.
export const pointer = { held: false, touch: false, id: null, x: 0, y: 0, ox: 0, oy: 0 };
export const mouse = { x: 0, y: 0, seen: false }; // -1 to 1 across the screen
let fingers = globalThis.window?.matchMedia?.('(pointer: coarse)').matches ?? false; // played by touch: there is no mouse to aim with
/** True if the player points the gun, false if the dad picks his own targets. */
export const aimsByHand = () => settings.manualAim && !fingers;

/** What player one is playing with, and where his sticks are (written by pad.js): x right, y up, -1 to 1. */
export const controls = { device: 'keys', stick: { x: 0, y: 0, aim: null, aimAt: -10 } };
export const AIM_KEEP = 0.5; // seconds the gun stays put after the right stick is let go
export function useDevice(device) {
  if (device === 'pad') fingers = false;
  if (controls.device === device) return;
  controls.device = device;
  if (device === 'keys') Object.assign(controls.stick, { x: 0, y: 0, aim: null, aimAt: -10 });
  globalThis.window?.dispatchEvent?.(new Event('dad:device'));
}
export const input = { moved: false }; // the player has moved at least once: the hint can go

// By key position, not by letter, so that it works on every keyboard layout.
const KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const pressed = new Map(); // code -> press order

// T switches between automatic aim and the mouse.
const ACTIONS = { Space: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'ability', KeyQ: 'ability' };
const asked = {}; // action -> when it was asked for
const BUFFER = 150; // ms: pressing a moment too early still counts

/** Asks for a dash or the ability: called by the keys and by the buttons on the screen. */
export const press = (action) => { asked[action] = performance.now(); };
/** True once for every press. */
export function take(action) {
  if (!(performance.now() - asked[action] < BUFFER)) return false;
  delete asked[action];
  return true;
}

const yaw = THREE.MathUtils.degToRad(CAMERA.yawDeg);
const screenRight = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
const screenUp = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
let order = 0;

export const groundPoint = new THREE.Vector3(); // only read by the old mouse marker, which never shows any more

export function attachPointer(el) {
  const release = () => {
    pointer.held = false;
    pointer.id = null;
  };
  const down = (e) => {
    if (e.pointerType === 'touch') fingers = true;
    if (pointer.held || e.pointerType === 'mouse') return;
    el.setPointerCapture?.(e.pointerId);
    Object.assign(pointer, {
      held: true, touch: true, id: e.pointerId,
      x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY,
    });
  };
  const point = (e) => {
    fingers = e.pointerType === 'touch';
    if (e.pointerType === 'mouse' && Math.hypot(e.movementX ?? 9, e.movementY ?? 9) > 2) useDevice('keys'); // a nudged desk does not count
    if (e.pointerType === 'mouse') Object.assign(mouse, { x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2, seen: true });
  };
  const move = (e) => {
    if (e.pointerId !== pointer.id) return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  };
  const up = (e) => {
    if (e.pointerId === pointer.id) release();
  };
  const block = (e) => e.preventDefault();
  const keyDown = (e) => {
    if (e.isTrusted && (ACTIONS[e.code] || KEYS[e.code])) useDevice('keys'); // not the keys the pad stands in for
    if (ACTIONS[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('button, a, input')) {
      e.preventDefault(); // Space would scroll the page
      if (!e.repeat) press(ACTIONS[e.code]);
      return;
    }
    if (e.code === 'KeyT' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) { setSetting('manualAim', !settings.manualAim, false); return; }
    if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); // arrows would scroll the page
    if (!e.repeat || !pressed.has(e.code)) pressed.set(e.code, ++order);
  };
  const keyUp = (e) => pressed.delete(e.code);
  const letGo = () => { release(); pressed.clear(); }; // the key-up is lost when the window loses focus

  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', block);
  window.addEventListener('pointermove', point); // on the window: panels lie over the canvas
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', letGo);
  return () => {
    letGo();
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
    el.removeEventListener('contextmenu', block);
    window.removeEventListener('pointermove', point);
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
    window.removeEventListener('blur', letGo);
  };
}

// With two opposite keys down, the one pressed last wins, so a quick change of direction never stalls.
function axis(i) {
  let value = 0, latest = 0;
  for (const [code, at] of pressed) if (KEYS[code][i] && at > latest) { latest = at; value = KEYS[code][i]; }
  return value;
}

/** Writes the wanted walking direction (unit vector or zero) into `out`. */
export function readMoveDirection(out) {
  let dx = axis(0), dy = axis(1);
  if (!dx && !dy && pointer.held) {
    dx = pointer.x - pointer.ox;
    dy = pointer.oy - pointer.y;
    if (Math.hypot(dx, dy) < INPUT.stickDeadZone) dx = dy = 0;
  }
  out.set(0, 0, 0);
  if (dx || dy) {
    input.moved = true;
    return toWorld(dx, dy, out).normalize();
  }
  const { x, y } = controls.stick;
  if (!x && !y) return out;
  input.moved = true;
  return toWorld(x, y, out); // a little tilt walks slowly
}

/** A direction on screen (x right, y up) as a direction on the ground. */
export const toWorld = (x, y, out) => out.set(0, 0, 0).addScaledVector(screenRight, x).addScaledVector(screenUp, y);
const facing = new THREE.Vector3();
export function screenAngle(x, y) {
  toWorld(x, y, facing);
  return Math.atan2(facing.x, facing.z);
}

/** Where player one points the gun: null if the dad aims by himself. `move`: the way he walks. */
export function wantedAngle(move, heading) {
  if (!aimsByHand()) return null;
  const walking = move.lengthSq() > 0 ? Math.atan2(move.x, move.z) : null;
  if (controls.device === 'pad') {
    const { aim, aimAt } = controls.stick;
    if (aim !== null && game.time - aimAt < AIM_KEEP) return aim;
    return walking ?? aim ?? heading;
  }
  return game.mouseAngle ?? walking ?? heading; // until the mouse has moved for the first time he points where he walks
}
