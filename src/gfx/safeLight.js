// One overflowing pixel is enough to turn the whole screen white: a lamp mirrored in a puddle can exceed what a
// half-float buffer holds, and bloom then spreads that "infinity" everywhere. Every material is capped here.
import * as THREE from 'three';

export function installSafeLight() {
  if (THREE.ShaderChunk.opaque_fragment.includes('SAFE_LIGHT')) return;
  THREE.ShaderChunk.opaque_fragment = `
    #define SAFE_LIGHT
    outgoingLight = clamp(outgoingLight, 0.0, 24.0); // on the GPU this also turns an invalid number into 0
    ${THREE.ShaderChunk.opaque_fragment}`;
}
