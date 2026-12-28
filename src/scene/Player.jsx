import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { DAD, PLAYER, QUALITY } from '../config.js';
import { game } from '../game/state.js';
import { aimPlayer, turn, wrap } from '../game/aim.js';
import { combat } from '../game/combat.js';
import { stats } from '../game/progress.js';
import { readMoveDirection } from '../game/input.js';
import { gfx } from '../gfx/look.js';
import { readFeet, STEP, stepPlayer } from '../game/physics.js';
import { footing } from '../game/world.js';
import { DASH, skills, updateDash } from '../game/skills.js';

const direction = new THREE.Vector3();
const previous = new THREE.Vector3();
const current = new THREE.Vector3();
let accumulator = 0;

const UP = new THREE.Vector3(0, 1, 0);
const side = new THREE.Vector3();
const spin = new THREE.Quaternion(), parent = new THREE.Quaternion();
/** Turns a bone around a world axis, on top of its animated pose. */
function turnBone(bone, axis, angle) {
  bone.parent.getWorldQuaternion(parent);
  spin.setFromAxisAngle(axis, angle).multiply(parent);
  bone.quaternion.premultiply(spin).premultiply(parent.invert());
  bone.updateMatrixWorld(true);
}

const MODEL = `/assets/dads/${DAD}.glb`;
const RUN_CLIP_SPEED = 3.85; // the Run clip was animated for this speed (m/s)
useGLTF.preload(MODEL, false);

/**
 * Player: the dad modelled in Blender (hank or jerry). The legs follow the walk and the upper body turns
 * to the target, so he can run one way and shoot another; running away from it, the legs step backwards.
 */
export function Player() {
  const root = useRef();
  const body = useRef();
  const aim = useRef();
  const runWeight = useRef(0);
  const lightTarget = useMemo(() => new THREE.Object3D(), []);
  const { scene, animations } = useGLTF(MODEL, false);
  const { actions } = useAnimations(animations, body);
  const [muzzle, spine, chest] = useMemo(() => ['Muzzle', 'spine', 'chest'].map((name) => scene.getObjectByName(name)), [scene]);
  const legs = useRef({ yaw: game.player.heading, back: false });

  useEffect(() => {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false; // the bounding box goes stale once the skeleton moves
    });
  }, [scene]);

  const shootWeight = useRef(0);
  const down = useRef(false);
  useEffect(() => {
    actions.Idle.reset().play();
    for (const name of ['Run', 'Shoot', 'RunShoot']) actions[name].reset().setEffectiveWeight(0).play();
    actions.Die.setLoop(THREE.LoopOnce, 1);
    actions.Die.clampWhenFinished = true;
  }, [actions]);

  useMemo(() => {
    readFeet(current);
    previous.copy(current);
    game.player.position.copy(current);
  }, []);

  // Simulation: fixed 60 Hz physics, interpolated to the drawn frame.
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const { player } = game;
    if (game.paused) return;
    game.time += dt;
    readMoveDirection(direction);
    if (combat.dead) direction.set(0, 0, 0);
    updateDash(direction);

    const pace = PLAYER.speed * stats.speed * footing(current.x, current.z);
    accumulator += dt;
    while (accumulator >= STEP) {
      const k = 1 - Math.exp(-STEP / PLAYER.accelTime);
      if (skills.dashLeft > 0) {
        skills.dashLeft -= STEP;
        const v = skills.dashLeft > 0 ? DASH.speed : PLAYER.speed; // comes out of it at running speed
        player.velocity.set(skills.dashX * v, 0, skills.dashZ * v);
      } else {
        player.velocity.x += (direction.x * pace - player.velocity.x) * k;
        player.velocity.z += (direction.z * pace - player.velocity.z) * k;
      }
      previous.copy(current);
      stepPlayer(player.velocity, current);
      accumulator -= STEP;
    }
    player.position.lerpVectors(previous, current, accumulator / STEP);

    if (!combat.dead) aimPlayer(direction, dt);
  }, -10);

  // Visual: blends idle and run by real speed. No running against a wall.
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const { position, heading } = game.player;
    const speed = Math.hypot(current.x - previous.x, current.z - previous.z) / STEP;
    root.current.position.copy(position);
    aim.current.rotation.y = heading;
    const l = legs.current;
    if (!combat.dead && !game.paused) {
      if (speed > 0.6) {
        const walk = Math.atan2(current.x - previous.x, current.z - previous.z), off = Math.abs(wrap(walk - heading));
        l.back = l.back ? off > 1.4 : off > 1.9;
        l.yaw = turn(l.yaw, l.back ? walk + Math.PI : walk, 0.05, dt);
      } else { l.back = false; l.yaw = turn(l.yaw, heading, 0.09, dt); }
    }
    body.current.rotation.y = l.yaw;
    root.current.updateMatrixWorld();
    if (combat.dead) {
      if (!down.current) {
        down.current = true;
        for (const name of ['Idle', 'Run', 'Shoot', 'RunShoot']) actions[name].stop();
        actions.Die.reset().setEffectiveWeight(1).play();
      }
      return;
    }
    runWeight.current += (Math.min(speed / (PLAYER.speed * 0.6), 1) - runWeight.current) * (1 - Math.exp(-dt * 12));
    shootWeight.current += ((combat.shooting ? 1 : 0) - shootWeight.current) * (1 - Math.exp(-dt * 14));
    const run = runWeight.current, fire = shootWeight.current;
    const pace = Math.max(speed / RUN_CLIP_SPEED, 0.6) * (l.back ? -1 : 1);
    actions.Idle.setEffectiveWeight((1 - run) * (1 - fire));
    actions.Shoot.setEffectiveWeight((1 - run) * fire);
    actions.Run.setEffectiveWeight(run * (1 - fire)).setEffectiveTimeScale(pace);
    actions.RunShoot.setEffectiveWeight(run * fire).setEffectiveTimeScale(pace);
  }, -9);

  // After the animation (priority 0, subscribed after useAnimations): turn the upper body to the target and kick back.
  useFrame(() => {
    if (!combat.dead && spine && chest) {
      const twist = THREE.MathUtils.clamp(wrap(game.player.heading - legs.current.yaw), -1.9, 1.9);
      const kick = Math.max(0, 1 - (game.time - combat.volley.at) / 0.14);
      side.set(Math.cos(game.player.heading), 0, -Math.sin(game.player.heading));
      turnBone(spine, UP, twist * 0.45);
      turnBone(chest, UP, twist * 0.55);
      if (kick > 0) turnBone(chest, side, -0.16 * kick * kick);
    }
    muzzle?.getWorldPosition(combat.muzzle);
  });

  return (
    <group ref={root}>
      <group ref={body}><primitive object={scene} /></group>
      <group ref={aim}>
      {/* under-barrel flashlight: shows from afar where the character is looking */}
      <spotLight ref={(l) => { gfx.torch = l; }} position={[-0.12, 1.35, 1.15]} target={lightTarget} color="#ffe2b0" intensity={260} distance={15} angle={0.5} penumbra={0.75} decay={1.6}
        castShadow={!QUALITY.low} shadow-mapSize={[512, 512]} shadow-bias={-0.004} shadow-camera-near={0.4} />
      <primitive object={lightTarget} position={[-0.12, 0.2, 6]} />
      </group>
      {/* faint fill light that separates the character from the dark ground */}
      <pointLight position={[0.9, 2.6, 1.1]} color="#ffd9b0" intensity={9} distance={5} decay={1.6} />
    </group>
  );
}
