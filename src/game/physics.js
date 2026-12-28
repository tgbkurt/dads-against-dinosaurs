import RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER } from '../config.js';

export const STEP = 1 / 60;
const PLAYER_GROUP = 0x0001;
const WORLD_GROUP = 0x0002;
const groups = (member, filter) => (member << 16) | filter;

let world;
const walkers = []; // one per dad: {body, collider, controller, fall, side}

/** `spots`: where the other walkers start, [x, z] each; the first one starts at the spawn point. */
export async function initPhysics(colliders, spots = []) {
  await RAPIER.init();
  world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = STEP;

  for (const c of colliders) {
    const desc = c.r !== undefined
      ? RAPIER.ColliderDesc.cylinder(c.hy, c.r)
      : RAPIER.ColliderDesc.cuboid(c.hx, c.hy, c.hz);
    desc.setTranslation(c.x, c.y, c.z).setCollisionGroups(groups(WORLD_GROUP, 0xffff));
    if (c.rot) desc.setRotation({ x: 0, y: Math.sin(c.rot / 2), z: 0, w: Math.cos(c.rot / 2) });
    world.createCollider(desc);
  }

  const [x, y, z] = PLAYER.spawn;
  walkers.length = 0;
  for (const [sx, sz] of [[x, z], ...spots]) { // they walk through each other
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(sx, y + centerHeight + 0.05, sz),
    );
    const collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(PLAYER.halfHeight, PLAYER.radius)
        .setCollisionGroups(groups(PLAYER_GROUP, WORLD_GROUP)),
      body,
    );
    const controller = world.createCharacterController(0.02);
    controller.enableAutostep(0.3, 0.15, true); // so that he can step onto the kerb
    controller.enableSnapToGround(0.3);
    controller.setSlideEnabled(true);
    walkers.push({ body, collider, controller, fall: 0, side: 1 });
  }
  world.step();
}

/** Adds a wall while the game runs and returns the function that takes it away. */
export function addWall({ x, y, z, hx, hy, hz }) {
  const wall = world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setCollisionGroups(groups(WORLD_GROUP, 0xffff)));
  return () => world.removeCollider(wall, false);
}

const centerHeight = PLAYER.halfHeight + PLAYER.radius;

function tryMove({ controller, collider, fall }, vx, vz) {
  controller.computeColliderMovement(collider, { x: vx * STEP, y: fall * STEP, z: vz * STEP }, undefined, groups(PLAYER_GROUP, WORLD_GROUP));
  return controller.computedMovement();
}

// Which side leads around whatever blocks the way (-1, 1), or 0 for a wide wall.
// The probe floats above kerb height, so steps do not count as obstacles.
const FLOAT = 0.35, NO_TURN = { x: 0, y: 0, z: 0, w: 1 };
let probe;
function free({ body }, x, z, vx, vz, far) {
  probe ??= new RAPIER.Capsule(PLAYER.halfHeight - FLOAT / 2, PLAYER.radius - 0.03);
  return !world.castShape({ x, y: body.translation().y + FLOAT / 2, z }, NO_TURN, { x: vx, y: 0, z: vz }, probe, 0, far, true, undefined, groups(PLAYER_GROUP, WORLD_GROUP));
}
function wayAround(who, dx, dz) {
  const p = who.body.translation();
  for (let s = 0.25; s <= 1.5; s += 0.25) {
    for (const side of [who.side, -who.side]) {
      const ox = -dz * side, oz = dx * side;
      if (free(who, p.x, p.z, ox, oz, s) && free(who, p.x + ox * s, p.z + oz * s, dx, dz, 0.8)) return (who.side = side);
    }
  }
  return 0;
}

/**
 * Moves one walker by one fixed step; `stepWorld` completes it for all of them. He slides along walls;
 * when a post, a car corner or a door frame stops him almost completely, he steps around it.
 */
export function stepWalker(i, velocity) {
  const who = walkers[i], { body, controller } = who;
  who.fall = controller.computedGrounded() ? -1 : who.fall - 9.81 * STEP;
  const { x: vx, z: vz } = velocity, speed = Math.hypot(vx, vz);
  let move = tryMove(who, vx, vz);
  const share = speed > 1 ? Math.hypot(move.x, move.z) / (speed * STEP) : 1;
  if (share < 0.98) {
    const dx = vx / speed, dz = vz / speed, at = body.translation();
    // On flat ground the controller now and then reports a block that is not there: keep walking.
    if (free(who, at.x, at.z, dx, dz, speed * STEP + 0.06)) move = { x: vx * STEP, y: 0, z: vz * STEP };
    else if (share < 0.45) {
      const side = wayAround(who, dx, dz);
      if (side) move = tryMove(who, (dx * 0.25 - dz * side * 0.95) * speed, (dz * 0.25 + dx * side * 0.95) * speed);
    }
  }
  const p = body.translation();
  const next = { x: p.x + move.x, y: p.y + move.y, z: p.z + move.z };
  // The controller can sink into the ground a little on every step until he is stuck in it: put him back on top.
  const floor = world.castRay(new RAPIER.Ray(next, { x: 0, y: -1, z: 0 }), centerHeight + 0.02, true, undefined, groups(PLAYER_GROUP, WORLD_GROUP), undefined, body);
  if (floor) { next.y += centerHeight + 0.02 - floor.timeOfImpact; who.fall = 0; }
  body.setNextKinematicTranslation(next);
}
export const stepWorld = () => world.step();

/** The first walker on his own, for scripts/walk-check.mjs. */
export function stepPlayer(velocity, feet) {
  stepWalker(0, velocity);
  stepWorld();
  return readFeet(feet);
}

/** Puts a walker somewhere else at once. */
export function placeWalker(i, x, z) {
  const { body } = walkers[i], { y } = walkers[0].body.translation();
  body.setTranslation({ x, y: y + 0.05, z }, true);
  walkers[i].fall = 0;
}

export function readFeet(feet, i = 0) {
  const p = walkers[i].body.translation();
  return feet.set(p.x, p.y - centerHeight - 0.02, p.z);
}

/** Is there an obstacle such as a building between `from` and `to`? */
export function isBlocked(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dy, dz);
  const ray = new RAPIER.Ray(from, { x: dx / len, y: dy / len, z: dz / len });
  return world.castRay(ray, len, true, undefined, groups(PLAYER_GROUP, WORLD_GROUP), undefined, walkers[0].body) !== null;
}
