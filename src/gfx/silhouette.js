// Keeps characters readable in the dark: a cold rim on dinosaurs, a warm one on the dad, plus a little
// of their own colour. Characters are recognised by their skeleton, so their components stay untouched.
// Big smooth bodies would be washed out by it, and are easy to see anyway: they get much less.
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { gfx } from './look.js';

const DINO = new THREE.Color('#9cc8ff').multiplyScalar(2.1), DAD = new THREE.Color('#ffd09a').multiplyScalar(0.5);
const done = new WeakSet(), box = new THREE.Box3(), size = new THREE.Vector3();

function rim(material, color, own) {
  if (done.has(material) || !material.isMeshStandardMaterial) return;
  done.add(material);
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uRim = { value: color };
    shader.uniforms.uOwn = { value: own };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform float uOwn;')
      .replace('#include <opaque_fragment>', /* glsl */ `
        float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        float above = 0.35 + 0.65 * saturate(inverseTransformDirection(normal, viewMatrix).y + 0.35); // light from the sky, not from below
        outgoingLight += diffuseColor.rgb * uOwn + uRim * pow(edge, 1.8) * above;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${key}-rim`;
  material.needsUpdate = true;
}

export function Silhouettes() {
  const scene = useThree((s) => s.scene);
  const seen = useRef(new WeakSet());
  useFrame(() => {
    if (gfx.frame % 20 !== 1) return;
    for (const child of scene.children) {
      if (seen.current.has(child)) continue;
      let skinned = false;
      child.traverse((o) => { skinned ||= !!o.isSkinnedMesh; });
      if (!skinned) continue;
      seen.current.add(child);
      const dad = !!child.getObjectByName('Muzzle');
      const { x, y, z } = box.setFromObject(child).getSize(size), k = dad ? 1 : Math.min(1, (3.5 / Math.max(x, y, z)) ** 2);
      const color = dad ? DAD : DINO.clone().multiplyScalar(k);
      child.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) rim(m, color, dad ? 0.16 : 0.5 * k); });
    }
  }, -7);
  return null;
}
