// Ground reflection: the scene mirrored at y=0 and drawn into a small texture (map version of WetMirror).
import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { shared } from '../scene/uniforms.js';
import { gfx } from './look.js';
import { quality, useQuality } from './quality.js';

const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const target = new THREE.Vector3();
const flip = (v) => v.set(v.x, -v.y, v.z);

export function Mirror() {
  const scale = useQuality().mirrorScale;
  const size = useThree((s) => s.size);
  const eye = useMemo(() => new THREE.PerspectiveCamera(), []); // sees layer 0 only, so the ground stays out
  const rt = useMemo(() => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), []);
  useEffect(() => { rt.setSize(Math.ceil(size.width * scale), Math.ceil(size.height * scale)); gfx.uMirrorOn.value = 0; }, [rt, size, scale]);
  useEffect(() => {
    gfx.uMirror.value = rt.texture;
    return () => { gfx.uMirrorOn.value = 0; rt.dispose(); };
  }, [rt]);

  useFrame(({ gl, scene, camera }) => {
    const every = quality().mirror;
    if (!every) { gfx.uMirrorOn.value = 0; return; }
    if (gfx.uMirrorOn.value && gfx.frame % every) return; // the matrix is kept, so a skipped frame still lines up
    camera.getWorldDirection(target).add(camera.position);
    eye.position.copy(camera.position);
    flip(eye.position);
    eye.up.set(0, -1, 0);
    eye.lookAt(flip(target));
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.updateMatrixWorld();
    gfx.uMirrorMatrix.value.copy(bias).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);

    const cut = shared.uCut.value, auto = gl.shadowMap.autoUpdate;
    shared.uCut.value = 0;
    gl.shadowMap.autoUpdate = false; // shadows update in the main render
    gfx.uMirrorOn.value = 0; // never read the target being written
    gl.setRenderTarget(rt);
    gl.clear();
    gl.render(scene, eye);
    gl.setRenderTarget(null);
    gl.shadowMap.autoUpdate = auto;
    shared.uCut.value = cut;
    gfx.uMirrorOn.value = 1;
  }, -1);
  return null;
}
