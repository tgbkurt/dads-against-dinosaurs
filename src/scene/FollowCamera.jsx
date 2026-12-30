import { useLayoutEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMERA } from '../config.js';
import { game } from '../game/state.js';
import { dads, players, viewCentre } from '../game/dads.js';
import { aimsByHand, mouse } from '../game/input.js';
import { isBlocked } from '../game/physics.js';
import { isHidden } from '../game/occluders.js';
import { NO_MIRROR_LAYER, shared } from './uniforms.js';

const pitch = THREE.MathUtils.degToRad(CAMERA.pitchDeg);
const yaw = THREE.MathUtils.degToRad(CAMERA.yawDeg);
const OFFSET = new THREE.Vector3(
  Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch),
).multiplyScalar(CAMERA.distance);

const velocity = new THREE.Vector2();
const chest = new THREE.Vector3(), shoulder = new THREE.Vector3(), probe = new THREE.Vector3();
const projected = new THREE.Vector3();

// Critically damped spring: smooth follow without overshoot.
function smoothDamp(current, target, axis, dt) {
  const omega = 2 / CAMERA.followTime;
  const x = omega * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (velocity[axis] + omega * change) * dt;
  velocity[axis] = (velocity[axis] - omega * temp) * decay;
  return target + (change + temp) * decay;
}

/** Locked camera: rotation and height are set once, after that only X and Z slide. */
export function FollowCamera() {
  const camera = useThree((s) => s.camera);

  useLayoutEffect(() => {
    const { position } = game.player;
    game.cameraFocus.set(position.x, 0, position.z);
    camera.position.copy(game.cameraFocus).add(OFFSET);
    camera.rotation.set(-pitch, yaw, 0, 'YXZ');
    camera.layers.enable(NO_MIRROR_LAYER);
    camera.updateMatrixWorld();
  }, [camera]);

  useFrame(({ gl }, delta) => {
    const dt = Math.min(delta, 0.1);
    const { position } = game.player;
    const centre = viewCentre(), focus = game.cameraFocus; // between the two in co-op; the camera never turns or zooms
    focus.x = smoothDamp(focus.x, centre.x, 'x', dt);
    focus.z = smoothDamp(focus.z, centre.z, 'y', dt);
    camera.position.x = focus.x + OFFSET.x;
    camera.position.z = focus.z + OFFSET.z;
    camera.updateMatrixWorld();

    // Aiming by hand: where the mouse meets the height of the gun, seen from the dad.
    if (aimsByHand() && mouse.seen) {
      projected.set(mouse.x, mouse.y, 0.5).unproject(camera).sub(camera.position);
      const k = (1.1 - camera.position.y) / projected.y;
      const x = camera.position.x + projected.x * k - position.x, z = camera.position.z + projected.z * k - position.z;
      if (game.mouseAngle === null || Math.hypot(x, z) > 0.5) game.mouseAngle = Math.atan2(x, z); // right on top of him it would jump about
    } else game.mouseAngle = null;

    // If the character is behind a building, open the cutaway smoothly.
    // Both sides of his body are checked too: at a corner the line from his chest can just miss the building.
    // A side that lies inside a wall next to him does not count.
    // There is one hole: in co-op it opens for whichever of the two is hidden, player one first.
    let want = 0;
    for (const d of players()) {
      probe.copy(d.body.position).setY(d.body.position.y + 1.1);
      let hidden = isBlocked(probe, camera.position) || isHidden(probe, camera.position);
      for (const side of [-0.6, 0.6]) {
        if (hidden) break;
        shoulder.set(probe.x + side * Math.cos(yaw), probe.y, probe.z - side * Math.sin(yaw));
        hidden = !isBlocked(probe, shoulder) && isHidden(shoulder, camera.position);
      }
      if (d === dads[0] || hidden) chest.copy(probe);
      if (hidden) { want = 1; break; }
    }
    shared.uCut.value += (want - shared.uCut.value) * (1 - Math.exp(-dt * 9));
    projected.copy(chest).project(camera);
    shared.uCutCenter.value.set(projected.x * 0.5 + 0.5, projected.y * 0.5 + 0.5);
    shared.uCutDepth.value = -chest.applyMatrix4(camera.matrixWorldInverse).z;
    gl.getDrawingBufferSize(shared.uResolution.value);
  }, -8);
  return null;
}
