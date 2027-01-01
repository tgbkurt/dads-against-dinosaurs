// Draws the dinosaurs. The logic lives in game/combat.js.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { game } from '../game/state.js';
import { BOSS_SLOW, CAMP_SPOTS, CHARGE, combat, DINOS, enemies, KILL, updateCombat } from '../game/combat.js';
import { settings } from '../game/settings.js';
import { ELITE } from '../game/world.js';
import { MAP } from '../level/maps/index.js';
import { Tag } from './Tag.jsx';
import { Shots } from './Shots.jsx';
import { SkillEffects } from './SkillEffects.jsx';
import { AimMarks, beat } from './AimMarks.jsx';

const url = (type) => `/assets/dinos/${DINOS[type].file}.glb`;

const WHITE = new THREE.Color(1.5, 1.35, 1.1), ICE = new THREE.Color(0.1, 0.42, 0.8), FUSE = new THREE.Color(1.6, 0.25, 0.05), EMBER = new THREE.Color(1.5, 0.5, 0.05), GOLD = new THREE.Color(0.75, 0.46, 0.06), PRIMED = new THREE.Color(1.3, 0.62, 0.04);

// In a big pack only the nearest dinosaurs get the full treatment: the others cast no shadow and move
// their bones every second frame. Bosses, elites and the big ones always count as near.
const FULL = 32;
const distances = [];
let frame = 0, reach = Infinity; // squared distance up to which a dinosaur counts as near
function findReach() {
  const { x, z } = game.player.position;
  frame++;
  distances.length = 0;
  for (const e of enemies) if (e.active) distances.push((e.x - x) ** 2 + (e.z - z) ** 2);
  reach = distances.length > FULL ? distances.sort((a, b) => a - b)[FULL] : Infinity;
}
const isNear = (e) => e.elite || (DINOS[e.type].base ?? DINOS[e.type].radius) > 0.65 || (e.x - game.player.position.x) ** 2 + (e.z - game.player.position.z) ** 2 < reach;

function Dino({ enemy, turn }) {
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
      skins.push({ mesh: o, material: o.material, emissive: o.material.emissive.clone(), intensity: o.material.emissiveIntensity });
    });
    const mixer = new THREE.AnimationMixer(model);
    const actions = Object.fromEntries(animations.map((clip) => [clip.name, mixer.clipAction(clip)]));
    for (const name of ['Attack', 'Die', 'Sweep', 'Slash', 'Slam']) {
      if (!actions[name]) continue;
      actions[name].setLoop(THREE.LoopOnce, 1);
      actions[name].clampWhenFinished = true;
    }
    return { model, mixer, actions, skins, playing: null, look: 0, near: true, owed: 0 };
  }, [scene, animations]);

  useFrame((_, delta) => {
    root.current.visible = enemy.active;
    // out of the scene while it is not needed: three.js would go on updating all its bones. The first
    // moments it stays in, so that silhouette.js finds it.
    const inside = enemy.active || frame < 90;
    if (inside !== (rig.model.parent !== null)) { if (inside) root.current.add(rig.model); else root.current.remove(rig.model); }
    if (!enemy.active || game.paused || combat.hold > 0) return;
    root.current.position.set(enemy.x, 0, enemy.z);
    root.current.rotation.y = enemy.facing;
    // when hit: a white flash and a short flinch
    const flash = Math.max(0, 1 - (game.time - enemy.hitAt) / 0.13);
    // going down: a hop as he is thrown back, and at the end he shrinks away
    const dying = enemy.state === 'die' && !spec.boss;
    if (dying) root.current.position.y = Math.sin(Math.min(1, enemy.t / 0.35) * Math.PI) * 0.8;
    const gone = dying ? Math.max(0, 1 - Math.max(0, enemy.t - spec.die - 0.45) / 0.35) : 1;
    root.current.scale.setScalar(spec.scale * gone * (enemy.elite ? ELITE.scale : 1) * (1 + (spec.boss ? 0.05 : 0.18) * flash));
    // a lunge: crouches, then hops down its lane
    const leap = enemy.state === 'lunge' ? spec.lunge : null;
    if (leap) {
      const flying = (enemy.t - leap.wind) / leap.time;
      if (flying < 0) root.current.scale.y *= 1 - 0.25 * Math.min(1, enemy.t / (leap.wind * 0.6));
      else root.current.position.y = Math.sin(Math.min(1, flying) * Math.PI) * 0.9;
    }
    const chill = game.time < enemy.chillUntil ? 0.6 : 0;
    const fuse = spec.blast && enemy.state === 'attack' ? 0.5 + 0.5 * Math.sin(enemy.t * enemy.t * 60) : 0; // blinks faster and faster
    const burn = game.time < enemy.burnUntil ? 0.35 + 0.2 * Math.sin(game.time * 23 + enemy.x) : 0;
    const open = enemy.state === 'vote' || enemy.mark === 'open' ? 0.4 + 0.2 * Math.sin(game.time * 9) : 0; // glows gold while he takes more damage
    const primed = enemy.mark === 'boom' ? 0.15 + 0.65 * beat(game.time) : 0; // a bomber worth shooting: his body beats
    const look = flash + chill * 10 + fuse * 100 + burn * 1000 + open * 1e7 + primed * 1e9 + (enemy.elite ? 1e5 : 0);
    if (look !== rig.look) {
      rig.look = look;
      const k = flash * (spec.boss ? 0.45 : 1);
      for (const { material, emissive, intensity } of rig.skins) {
        material.emissive.copy(emissive).multiplyScalar(intensity).lerp(GOLD, Math.max(enemy.elite ? 0.55 : 0, open)).lerp(PRIMED, primed).lerp(ICE, chill).lerp(EMBER, burn).lerp(FUSE, fuse).lerp(WHITE, k);
        material.emissiveIntensity = look > 0 ? 1 : intensity;
        if (look === 0) material.emissive.copy(emissive);
      }
    }
    const near = isNear(enemy);
    if (near !== rig.near) { rig.near = near; for (const { mesh } of rig.skins) mesh.castShadow = near; }
    const charging = enemy.state === 'charge' && enemy.speed > 0;
    const want = charging ? 'Charge' : enemy.state === 'move' || enemy.state === 'roar' ? enemy.anim : { die: 'Die', attack: 'Attack', lunge: 'Attack' }[enemy.state] ?? (enemy.speed > 0.1 ? 'Run' : 'Idle');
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
    action.setEffectiveTimeScale(leap ? spec.hit / (leap.wind + leap.time * 0.6) : enemy.state === 'move' && enemy.rate !== null && enemy.rate !== undefined ? enemy.rate : charging ? CHARGE.speed / 4.1 / 1.6 : want === 'Run' ? Math.min(3, enemy.speed / (spec.run * spec.scale * (enemy.elite ? ELITE.scale : 1))) : want === 'Attack' && spec.boss ? 1 / BOSS_SLOW : want === 'Attack' && enemy.type === 'caller' ? action.getClip().duration / spec.attack : 1);
    rig.owed += Math.min(delta, 0.1);
    if (near || (frame + turn) % 2 === 0) { rig.mixer.update(rig.owed); rig.owed = 0; }
  }, -8.4);

  return <group ref={root} scale={spec.scale}><primitive object={rig.model} /></group>;
}

// The puff of dust where a dinosaur went down: a few motes flying outward.
const MOTES = 6;
const mote = new THREE.Object3D();
function Pops() {
  const ref = useRef();
  useFrame(() => {
    let n = 0;
    for (const p of combat.pops) {
      const k = Math.min(1, (game.time - p.at) / KILL.popSeconds);
      for (let i = 0; i < MOTES; i++) {
        const a = (i / MOTES) * Math.PI * 2 + p.x, out = p.size * (0.4 + 2 * k);
        mote.position.set(p.x + Math.sin(a) * out, 0.4 + p.size + Math.sin(k * Math.PI) * 0.5, p.z + Math.cos(a) * out);
        mote.scale.setScalar((0.1 + p.size * 0.18) * (1 - k));
        mote.updateMatrix();
        ref.current.setMatrixAt(n++, mote.matrix);
      }
    }
    ref.current.count = n;
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.material.opacity = 0.85 * settings.effects;
  }, -8.2);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, KILL.pops * MOTES]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#e8d3a8" transparent depthWrite={false} />
    </instancedMesh>
  );
}

// Tag above a waiting gang; gone once the gang wakes up.
function GangTag({ gang, spot }) {
  const ref = useRef();
  useFrame(() => { ref.current.visible = enemies.some((e) => e.active && e.gang === gang && e.state === 'wait'); });
  return <group ref={ref}><Tag text="Gang" position={[spot.x, 3, spot.z]} background="rgba(150, 30, 22, 0.9)" /></group>;
}

export function Dinos() {
  useFrame((_, delta) => { updateCombat(Math.min(delta, 0.1)); findReach(); }, -8.5);
  useEffect(() => () => { combat.shots.length = 0; }, []);
  return (
    <>
      {enemies.map((e, i) => <Dino key={i} enemy={e} turn={i} />)}
      {[...MAP.gangs, ...CAMP_SPOTS].map((spot, i) => <GangTag key={i} gang={i} spot={spot} />)}
      <Shots />
      <Pops />
      <SkillEffects />
      <AimMarks />
    </>
  );
}
