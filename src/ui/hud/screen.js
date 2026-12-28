// Where a place in the game is on the screen: a copy of the game camera that needs no canvas.
import * as THREE from 'three';
import { CAMERA } from '../../config.js';
import { game } from '../../game/state.js';

export const pitch = THREE.MathUtils.degToRad(CAMERA.pitchDeg), yaw = THREE.MathUtils.degToRad(CAMERA.yawDeg);
const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 1, 400);
camera.rotation.set(-pitch, yaw, 0, 'YXZ');
const offset = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(CAMERA.distance);
const v = new THREE.Vector3();

/** Call it before `project`, once a frame. */
export function follow() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  camera.position.copy(game.cameraFocus).add(offset);
  camera.updateMatrixWorld();
}

/** x and y run from -1 to 1 (y up) while the place is on the screen; z above 1 is behind the camera. */
export const project = (x, y, z) => v.set(x, y, z).project(camera);
/** The same in pixels from the top left. */
export function pixels(x, y, z) {
  project(x, y, z);
  return [((v.x + 1) / 2) * window.innerWidth, ((1 - v.y) / 2) * window.innerHeight];
}
