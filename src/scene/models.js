// Small models that the game draws itself (pickups, tongs, tools and props), as one geometry each.
// Their material colours are written into the vertices, so that each one is a single draw.
// Note: files read this way must keep their normals for the web build (READ_BY_CODE in scripts/shrink-models.mjs).
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const modelUrl = (name) => `${import.meta.env.BASE_URL}assets/dad-models/${name}.glb`;

function bake(scene, pick) {
  const parts = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || !pick(o)) return;
    const from = o.geometry, out = new THREE.BufferGeometry(), count = from.attributes.position.count;
    for (const name of ['position', 'normal']) {
      const a = from.attributes[name], values = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) values.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); // also reads packed numbers
      out.setAttribute(name, new THREE.BufferAttribute(values, 3));
    }
    const colour = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) o.material.color.toArray(colour, i * 3);
    out.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    out.setIndex(from.index ? Array.from(from.index.array) : Array.from({ length: count }, (_, i) => i));
    out.applyMatrix4(o.matrixWorld);
    parts.push(out);
  });
  return mergeGeometries(parts);
}

const everything = () => true;
/** Is this mesh the named object of the model, or a part of it? */
export const part = (name) => (o) => o.name === name || o.parent.name === name;
export const without = (name) => (o) => !part(name)(o);

const made = new WeakMap(); // scene -> geometry per pick
/** The geometry of a model, or of the parts `pick` accepts. `key` names the pick. */
export function useBaked(name, key = 'all', pick = everything) {
  const { scene } = useGLTF(modelUrl(name));
  let cache = made.get(scene);
  if (!cache) made.set(scene, (cache = {}));
  return (cache[key] ??= bake(scene, pick));
}

/** A share of each part's own colour shines by itself, so that small things read on dark, wet ground. */
export function painted(glow, metalness, roughness) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, metalness, roughness });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vColor.rgb * ${glow.toFixed(3)};`);
  };
  material.customProgramCacheKey = () => `painted-${glow}`;
  return material;
}

export const preload = (...names) => names.forEach((name) => useGLTF.preload(modelUrl(name)));
