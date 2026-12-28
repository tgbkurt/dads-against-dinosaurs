import * as THREE from 'three';

// Values that change every frame stay out of React state; the systems read and write this object.
export const game = {
  time: 0,
  player: {
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    heading: Math.PI / 4, // where the gun points, in radians around the Y axis
  },
  mouseAngle: null, // direction from the dad to the mouse on the ground (FollowCamera.jsx)
  cameraFocus: new THREE.Vector3(),
  menu: false, // map screen is open
  choosing: false, // level-up cards are open
  get paused() { return this.menu || this.choosing; },
  set paused(open) { this.menu = open; },
};
