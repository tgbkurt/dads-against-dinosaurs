import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

await RAPIER.init();
const scene = new THREE.Scene();
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
world.step();
console.log(`smoke ok: three r${THREE.REVISION}, rapier world stepped, scene children=${scene.children.length}`);
world.free();
