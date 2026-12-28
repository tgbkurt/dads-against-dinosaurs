import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { shared } from './uniforms.js';

// Mirrors the scene at the y=0 plane and draws it into a half-resolution texture.
// The ground material reads this texture (see materials.js / wetMaterial).
const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const forward = new THREE.Vector3();
const target = new THREE.Vector3();
const flipY = (v) => v.set(v.x, -v.y, v.z);

export function WetMirror() {
  const size = useThree((s) => s.size);
  const mirrorCamera = useMemo(() => new THREE.PerspectiveCamera(), []);
  const rt = useMemo(() => new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  }), []);

  useEffect(() => {
    rt.setSize(Math.ceil(size.width / 2), Math.ceil(size.height / 2));
  }, [rt, size]);

  useEffect(() => {
    shared.uMirror.value = rt.texture;
    return () => {
      shared.uMirrorOn.value = 0;
      rt.dispose();
    };
  }, [rt]);

  useFrame(({ gl, scene, camera }) => {
    camera.getWorldDirection(forward);
    target.copy(camera.position).add(forward);
    mirrorCamera.position.copy(flipY(camera.position.clone()));
    mirrorCamera.up.set(0, -1, 0);
    mirrorCamera.lookAt(flipY(target));
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirrorCamera.updateMatrixWorld();
    shared.uMirrorMatrix.value.copy(bias).multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);

    const cut = shared.uCut.value;
    const autoShadow = gl.shadowMap.autoUpdate;
    shared.uCut.value = 0;
    gl.shadowMap.autoUpdate = false;
    gl.setRenderTarget(rt);
    gl.clear();
    gl.render(scene, mirrorCamera);
    gl.setRenderTarget(null);
    gl.shadowMap.autoUpdate = autoShadow;
    shared.uCut.value = cut;
    shared.uMirrorOn.value = 1;
  }, -1);
  return null;
}
