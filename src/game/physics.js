import RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER } from '../config.js';

export const STEP = 1 / 60;
const PLAYER_GROUP = 0x0001;
const WORLD_GROUP = 0x0002;
const groups = (member, filter) => (member << 16) | filter;

let world;
let body;
let collider;
let controller;
let verticalSpeed = 0;

export async function initPhysics(colliders) {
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
  body = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + centerHeight + 0.05, z),
  );
  collider = world.createCollider(
    RAPIER.ColliderDesc.capsule(PLAYER.halfHeight, PLAYER.radius)
      .setCollisionGroups(groups(PLAYER_GROUP, WORLD_GROUP)),
    body,
  );
  controller = world.createCharacterController(0.02);
  controller.enableAutostep(0.3, 0.15, true); // so that he can step onto the kerb
  controller.enableSnapToGround(0.3);
  controller.setSlideEnabled(true);
  world.step();
}

/** Adds a wall while the game runs and returns the function that takes it away. */
export function addWall({ x, y, z, hx, hy, hz }) {
  const wall = world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setCollisionGroups(groups(WORLD_GROUP, 0xffff)));
  return () => world.removeCollider(wall, false);
}

const centerHeight = PLAYER.halfHeight + PLAYER.radius;

function tryMove(vx, vz) {
  controller.computeColliderMovement(collider, { x: vx * STEP, y: verticalSpeed * STEP, z: vz * STEP }, undefined, groups(PLAYER_GROUP, WORLD_GROUP));
  return controller.computedMovement();
}

// Which side leads around whatever blocks the way (-1, 1), or 0 for a wide wall.
// The probe floats above kerb height, so steps do not count as obstacles.
const FLOAT = 0.35, NO_TURN = { x: 0, y: 0, z: 0, w: 1 };
let probe;
let lastSide = 1;
function free(x, z, vx, vz, far) {
  probe ??= new RAPIER.Capsule(PLAYER.halfHeight - FLOAT / 2, PLAYER.radius - 0.03);
  return !world.castShape({ x, y: body.translation().y + FLOAT / 2, z }, NO_TURN, { x: vx, y: 0, z: vz }, probe, 0, far, true, undefined, groups(PLAYER_GROUP, WORLD_GROUP));
}
function wayAround(dx, dz) {
  const p = body.translation();
  for (let s = 0.25; s <= 1.5; s += 0.25) {
    for (const side of [lastSide, -lastSide]) {
      const ox = -dz * side, oz = dx * side;
      if (free(p.x, p.z, ox, oz, s) && free(p.x + ox * s, p.z + oz * s, dx, dz, 0.8)) return (lastSide = side);
    }
  }
  return 0;
}

/**
 * Moves the character by one fixed step and writes the foot position into `feet`. He slides along walls;
 * when a post, a car corner or a door frame stops him almost completely, he steps around it.
 */
export function stepPlayer(velocity, feet) {
  verticalSpeed = controller.computedGrounded() ? -1 : verticalSpeed - 9.81 * STEP;
  const { x: vx, z: vz } = velocity, speed = Math.hypot(vx, vz);
  let move = tryMove(vx, vz);
  const share = speed > 1 ? Math.hypot(move.x, move.z) / (speed * STEP) : 1;
  if (share < 0.98) {
    const dx = vx / speed, dz = vz / speed, at = body.translation();
    // On flat ground the controller now and then reports a block that is not there: keep walking.
    if (free(at.x, at.z, dx, dz, speed * STEP + 0.06)) move = { x: vx * STEP, y: 0, z: vz * STEP };
    else if (share < 0.45) {
      const side = wayAround(dx, dz);
      if (side) move = tryMove((dx * 0.25 - dz * side * 0.95) * speed, (dz * 0.25 + dx * side * 0.95) * speed);
    }
  }
  const p = body.translation();
  const next = { x: p.x + move.x, y: p.y + move.y, z: p.z + move.z };
  // The controller can sink into the ground a little on every step until he is stuck in it: put him back on top.
  const floor = world.castRay(new RAPIER.Ray(next, { x: 0, y: -1, z: 0 }), centerHeight + 0.02, true, undefined, groups(PLAYER_GROUP, WORLD_GROUP), undefined, body);
  if (floor) { next.y += centerHeight + 0.02 - floor.timeOfImpact; verticalSpeed = 0; }
  body.setNextKinematicTranslation(next);
  world.step();
  return readFeet(feet);
}

export function readFeet(feet) {
  const p = body.translation();
  return feet.set(p.x, p.y - centerHeight - 0.02, p.z);
}

/** Is there an obstacle such as a building between `from` and `to`? */
export function isBlocked(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dy, dz);
  const ray = new RAPIER.Ray(from, { x: dx / len, y: dy / len, z: dz / len });
  return world.castRay(ray, len, true, undefined, groups(PLAYER_GROUP, WORLD_GROUP), undefined, body) !== null;
}
