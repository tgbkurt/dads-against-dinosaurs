import * as THREE from 'three';
import { CAMERA, INPUT } from '../config.js';
import { setSetting, settings } from './settings.js';

// The player walks and points the gun; it fires by itself (combat.js).
//  - Keyboard: WASD or arrow keys, aligned to the screen (W = up on screen).
//  - Space or Shift dashes, E or Q uses the dad's ability (skills.js).
//  - Mouse: the dad points the gun at it, whichever way he walks. There is no click to shoot.
//  - Touch: the first point touched becomes the centre of a virtual joystick; the dad aims by himself.
export const pointer = { held: false, touch: false, id: null, x: 0, y: 0, ox: 0, oy: 0 };
export const mouse = { x: 0, y: 0, seen: false }; // -1 to 1 across the screen
let fingers = globalThis.window?.matchMedia?.('(pointer: coarse)').matches ?? false; // played by touch: there is no mouse to aim with
/** True if the player points the gun, false if the dad picks his own targets. */
export const aimsByHand = () => settings.manualAim && !fingers;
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
  if (!dx && !dy) return out;
  input.moved = true;
  return out.addScaledVector(screenRight, dx).addScaledVector(screenUp, dy).normalize();
}
