// Shadows that are sharp at contact and soften with distance. Shadow maps here are read with
// hardware comparison, so no raw depth is needed: a wide look checks for an occluder well
// above the receiver, and the blur radius grows if there is one.
import * as THREE from 'three';

export function installSoftShadows() {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  const start = chunk.indexOf('vec2 radius = shadowRadius * texelSize;');
  const end = chunk.indexOf(') * 0.2;', start) + ') * 0.2;'.length;
  if (start < 0 || end < start) throw new Error('three shadow code changed: update softShadows.js');
  THREE.ShaderChunk.shadowmap_pars_fragment = `${chunk.slice(0, start)}
    float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
    float high = 0.0;
    for ( int i = 0; i < 5; i ++ ) high += 1.0 - texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 5, phi ) * texelSize * shadowRadius * 6.0, shadowCoord.z - 0.03 ) );
    vec2 radius = texelSize * shadowRadius * mix( 1.0, 5.0, high * 0.2 );
    shadow = 0.0;
    for ( int i = 0; i < 9; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 9, phi ) * radius, shadowCoord.z ) );
    shadow /= 9.0;${chunk.slice(end)}`;
}
