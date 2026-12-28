import { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { game } from '../game/state.js';
import { seeded } from '../level/random.js';
import { CAMERA } from '../config.js';
import { NO_MIRROR_LAYER, shared } from './uniforms.js';

const BOX = new THREE.Vector3(46, 20, 46);

/** Rain volume that wraps around the camera focus; it moves entirely on the GPU. */
export function Rain({ count = 4200 }) {
  const { geometry, material } = useMemo(() => {
    const rng = seeded(5);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, rng), 4));
    g.instanceCount = count;
    const yaw = THREE.MathUtils.degToRad(CAMERA.yawDeg);
    const mt = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: {
        uTime: shared.uTime, uFocus: { value: game.cameraFocus }, uBox: { value: BOX },
        uRight: { value: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)) },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; uniform float uTime; uniform vec3 uFocus, uBox, uRight; varying float vA;
        void main() {
          vec3 fall = vec3(-2.2, -17.0 - aSeed.w * 6.0, 1.0);
          vec3 p = aSeed.xyz * uBox + fall * uTime;
          vec3 base = vec3(uFocus.x, 0.0, uFocus.z) - uBox * vec3(0.5, 0.0, 0.5);
          p = base + mod(p - base, uBox);
          p += uRight * position.x * 0.016 - normalize(fall) * position.y * (0.55 + aSeed.w * 0.5);
          vA = (0.35 + 0.65 * aSeed.w) * position.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(vec3(0.55, 0.68, 0.85) * vA * 0.42, 1.0); }',
    });
    return { geometry: g, material: mt };
  }, [count]);

  useFrame(() => {
    shared.uTime.value = game.time;
  }, -8);

  return <mesh geometry={geometry} material={material} frustumCulled={false} layers={NO_MIRROR_LAYER} />;
}
