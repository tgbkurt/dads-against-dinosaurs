import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { PLAYER, QUALITY } from '../config.js';
import { START } from '../gfx/quality.js';
import { game } from '../game/state.js';
import { turn, wrap } from '../game/aim.js';
import { dads, lead } from '../game/dads.js';
import { readMoveDirection, wantedAngle } from '../game/input.js';
import { moveDads, placeDads } from '../game/move.js';
import { STEP } from '../game/physics.js';
import { gfx } from '../gfx/look.js';
import { NEEDS_DAD } from '../ui/DadSelect.jsx';
import { painted, preload, useBaked } from './models.js';

// The Leaf Blower takes the gun's place in Alex's hands for a moment while he uses it.
const BLOWING = 0.8; // seconds
preload('DAD_WPN_LeafBlower');
const orange = painted(0.3, 0.15, 0.5);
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

const model = (d) => `/assets/dads/${d.kind}.glb`;
const RUN_CLIP_SPEED = 3.85; // the Run clip was animated for this speed (m/s)
if (!NEEDS_DAD) for (const d of dads) useGLTF.preload(model(d), false); // the select screen shows no 3D model

/**
 * One dad, modelled in Blender (hank or jerry). The legs follow the walk and the upper body turns
 * to the target, so he can run one way and shoot another; running away from it, the legs step backwards.
 */
function Dad({ d }) {
  const { body: place, self, walk } = d;
  const root = useRef();
  const body = useRef();
  const aim = useRef();
  const runWeight = useRef(0);
  const lightTarget = useMemo(() => new THREE.Object3D(), []);
  const { scene, animations } = useGLTF(model(d), false);
  const { actions } = useAnimations(animations, body);
  const [muzzle, spine, chest] = useMemo(() => ['Muzzle', 'spine', 'chest'].map((name) => scene.getObjectByName(name)), [scene]);
  const legs = useRef({ yaw: place.heading, back: false });
  const gun = useMemo(() => scene.getObjectByName('Weapon'), [scene]);
  const blower = useRef();
  const leaves = useBaked('DAD_WPN_LeafBlower');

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

  // Visual: blends idle and run by real speed. No running against a wall.
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const { position, heading } = place, { current, previous } = walk;
    const speed = Math.hypot(current.x - previous.x, current.z - previous.z) / STEP;
    root.current.position.copy(position);
    aim.current.rotation.y = heading;
    const l = legs.current;
    if (!self.down && !game.paused) {
      if (speed > 0.6) {
        const way = Math.atan2(current.x - previous.x, current.z - previous.z), off = Math.abs(wrap(way - heading));
        l.back = l.back ? off > 1.4 : off > 1.9;
        l.yaw = turn(l.yaw, l.back ? way + Math.PI : way, 0.05, dt);
      } else { l.back = false; l.yaw = turn(l.yaw, heading, 0.09, dt); }
    }
    body.current.rotation.y = l.yaw;
    root.current.updateMatrixWorld();
    if (self.down) {
      if (!down.current) {
        down.current = true;
        for (const name of ['Idle', 'Run', 'Shoot', 'RunShoot']) actions[name].stop();
        actions.Die.reset().setEffectiveWeight(1).play();
      }
      return;
    }
    if (down.current) { // helped up again
      down.current = false;
      actions.Die.fadeOut(0.25);
      for (const name of ['Idle', 'Run', 'Shoot', 'RunShoot']) actions[name].reset().play();
    }
    runWeight.current += (Math.min(speed / (PLAYER.speed * 0.6), 1) - runWeight.current) * (1 - Math.exp(-dt * 12));
    shootWeight.current += ((self.shooting ? 1 : 0) - shootWeight.current) * (1 - Math.exp(-dt * 14));
    const run = runWeight.current, fire = shootWeight.current;
    const pace = Math.max(speed / RUN_CLIP_SPEED, 0.6) * (l.back ? -1 : 1);
    actions.Idle.setEffectiveWeight((1 - run) * (1 - fire));
    actions.Shoot.setEffectiveWeight((1 - run) * fire);
    actions.Run.setEffectiveWeight(run * (1 - fire)).setEffectiveTimeScale(pace);
    actions.RunShoot.setEffectiveWeight(run * fire).setEffectiveTimeScale(pace);
  }, -9);

  // After the animation (priority 0, subscribed after useAnimations): turn the upper body to the target and kick back.
  useFrame(() => {
    if (!self.down && spine && chest) {
      const twist = THREE.MathUtils.clamp(wrap(place.heading - legs.current.yaw), -1.9, 1.9);
      const kick = Math.max(0, 1 - (game.time - self.volley.at) / 0.14);
      side.set(Math.cos(place.heading), 0, -Math.sin(place.heading));
      turnBone(spine, UP, twist * 0.45);
      turnBone(chest, UP, twist * 0.55);
      if (kick > 0) turnBone(chest, side, -0.16 * kick * kick);
    }
    muzzle?.getWorldPosition(self.muzzle);
    const blowing = d.ability.id === 'blower' && !self.down && game.time - d.skills.abilityAt < BLOWING;
    if (gun) gun.visible = !blowing;
    blower.current.visible = blowing;
    if (blowing && gun) {
      gun.getWorldPosition(blower.current.position); // the hand that held the gun
      // held a little ahead of the hand, so that the body does not hide it from the camera
      const a = d.skills.abilityAngle;
      blower.current.position.x += Math.sin(a) * 0.35;
      blower.current.position.z += Math.cos(a) * 0.35;
      blower.current.position.y += 0.25;
      blower.current.rotation.y = d.skills.abilityAngle; // the nozzle goes where the wind goes
    }
  });

  return (
    <>
    <mesh ref={blower} scale={1.3} geometry={leaves} material={orange} visible={false} castShadow />
    <group ref={root}>
      <group ref={body}><primitive object={scene} /></group>
      <group ref={aim}>
      {d === lead && <>
      {/* under-barrel flashlight: shows from afar where the character is looking */}
      <spotLight ref={(l) => { gfx.torch = l; }} position={[-0.12, 1.35, 1.15]} target={lightTarget} color="#ffe2b0" intensity={260} distance={15} angle={0.5} penumbra={0.75} decay={1.6}
        castShadow={!QUALITY.low && !!START.torchShadow} shadow-mapSize={[512, 512]} shadow-bias={-0.004} shadow-camera-near={0.4} />
      <primitive object={lightTarget} position={[-0.12, 0.2, 6]} />
      </>}
      </group>
      {/* faint fill light that separates the character from the dark ground */}
      <pointLight position={[0.9, 2.6, 1.1]} color="#ffd9b0" intensity={9} distance={5} decay={1.6} />
    </group>
    </>
  );
}

/** Both dads. Moves them first, then draws them. */
export function Player() {
  useMemo(placeDads, []);
  useFrame((_, delta) => {
    if (game.paused) return;
    const dt = Math.min(delta, 0.1);
    game.time += dt;
    readMoveDirection(lead.input.move);
    lead.input.angle = wantedAngle(lead.input.move, lead.body.heading);
    moveDads(dt);
  }, -10);
  return dads.map((d) => <Dad key={d.kind} d={d} />);
}
