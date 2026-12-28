// Draws the dinosaurs. The logic lives in game/combat.js.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { game } from '../game/state.js';
import { BOSS_SLOW, combat, DINOS, enemies, updateCombat } from '../game/combat.js';
import { MAP } from '../level/maps/index.js';
import { Tag } from './Tag.jsx';
import { Shots } from './Shots.jsx';

const url = (type) => `/assets/dinos/${DINOS[type].file}.glb`;

const WHITE = new THREE.Color(1.5, 1.35, 1.1);

function Dino({ enemy }) {
  const spec = DINOS[enemy.type];
  const { scene, animations } = useGLTF(url(enemy.type), false);
  const root = useRef();
  const rig = useMemo(() => {
    const model = clone(scene);
    const skins = []; // own copies, so that only the one that was hit flashes
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
      o.material = o.material.clone();
      skins.push({ material: o.material, emissive: o.material.emissive.clone(), intensity: o.material.emissiveIntensity });
    });
    const mixer = new THREE.AnimationMixer(model);
    const actions = Object.fromEntries(animations.map((clip) => [clip.name, mixer.clipAction(clip)]));
    for (const name of ['Attack', 'Die']) {
      actions[name].setLoop(THREE.LoopOnce, 1);
      actions[name].clampWhenFinished = true;
    }
    return { model, mixer, actions, skins, playing: null, flash: 0 };
  }, [scene, animations]);

  useFrame((_, delta) => {
    root.current.visible = enemy.active;
    if (!enemy.active || game.paused) return;
    root.current.position.set(enemy.x, 0, enemy.z);
    root.current.rotation.y = enemy.facing;
    // when hit: a white flash and a short flinch
    const flash = Math.max(0, 1 - (game.time - enemy.hitAt) / 0.13);
    root.current.scale.setScalar(spec.scale * (1 + (spec.boss ? 0.05 : 0.18) * flash));
    if (flash !== rig.flash) {
      rig.flash = flash;
      const k = flash * (spec.boss ? 0.45 : 1);
      for (const { material, emissive, intensity } of rig.skins) {
        material.emissive.copy(emissive).multiplyScalar(intensity).lerp(WHITE, k);
        material.emissiveIntensity = k > 0 ? 1 : intensity;
        if (k === 0) material.emissive.copy(emissive);
      }
    }
    const want = { die: 'Die', attack: 'Attack' }[enemy.state] ?? (enemy.speed > 0.1 ? 'Run' : 'Idle');
    const action = rig.actions[want];
    // new attack or respawn: the clip starts over
    if (rig.playing !== want || (enemy.t < rig.last && (want === 'Attack' || want === 'Die'))) {
      const previous = rig.actions[rig.playing];
      action.reset().play();
      if (previous && previous !== action) action.crossFadeFrom(previous, 0.12, false);
      if (want === 'Idle') action.time = Math.random() * action.getClip().duration;
      rig.playing = want;
    }
    rig.last = enemy.t;
    action.setEffectiveTimeScale(want === 'Run' ? enemy.speed / (spec.run * spec.scale) : want === 'Attack' && spec.boss ? 1 / BOSS_SLOW : 1);
    rig.mixer.update(Math.min(delta, 0.1));
  }, -8.4);

  return <group ref={root} scale={spec.scale}><primitive object={rig.model} /></group>;
}

// Tag above a waiting gang; gone once the gang wakes up.
function GangTag({ gang, spot }) {
  const ref = useRef();
  useFrame(() => { ref.current.visible = enemies.some((e) => e.active && e.gang === gang && e.state === 'wait'); });
  return <group ref={ref}><Tag text="Gang" position={[spot.x, 3, spot.z]} background="rgba(150, 30, 22, 0.9)" /></group>;
}

export function Dinos() {
  useFrame((_, delta) => updateCombat(Math.min(delta, 0.1)), -8.5);
  useEffect(() => () => { combat.shots.length = 0; }, []);
  return (
    <>
      {enemies.map((e, i) => <Dino key={i} enemy={e} />)}
      {MAP.gangs.map((spot, i) => <GangTag key={i} gang={i} spot={spot} />)}
      <Shots />
    </>
  );
}
