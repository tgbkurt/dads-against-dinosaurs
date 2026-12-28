import * as THREE from 'three';

// Uniforms shared by several materials; updated once per frame.
export const shared = {
  uTime: { value: 0 },
  uMirror: { value: null }, // wet ground reflection
  uMirrorMatrix: { value: new THREE.Matrix4() },
  uMirrorOn: { value: 0 },
  uCut: { value: 0 }, // building cutaway opening 0..1
  uCutCenter: { value: new THREE.Vector2(0.5, 0.5) }, // character's screen position 0..1
  uCutDepth: { value: 30 },
  uResolution: { value: new THREE.Vector2(1, 1) },
};

export const NO_MIRROR_LAYER = 1; // objects that stay out of the reflection
