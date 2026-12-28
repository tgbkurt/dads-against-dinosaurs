// Bullets you can see: Alex's pellets fan out, Murat's bolt flies straight through. Also the flash at the
// muzzle and at every hit, and a bigger pop when a dinosaur goes down. The damage itself is instant (combat.js).
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { game } from '../game/state.js';
import { freeLine } from '../game/combat.js';
import { dads } from '../game/dads.js';
import { settings } from '../game/settings.js';

const MAX = 64;
const LOOK = {
  pellet: { color: new THREE.Color(5.5, 3.1, 0.9), width: 0.055, length: 1.3, speed: 62 },
  bolt: { color: new THREE.Color(0.7, 3.4, 5.5), width: 0.12, length: 3.2, speed: 85 },
};
// Kept low: brighter colours bloom into a white ball that hides the dad and the dinosaur.
const POP = { hit: new THREE.Color(2.4, 0.95, 0.16), bolt: new THREE.Color(0.25, 1.3, 2.4), kill: new THREE.Color(2.6, 1.25, 0.25) };
const dummy = new THREE.Object3D();
const from = new THREE.Vector3(), to = new THREE.Vector3();

export const Shots = () => dads.map((d) => <DadShots key={d.kind} d={d} />);

function DadShots({ d: { stats, self, body } }) {
  const bullets = useRef(), pops = useRef();
  const [streak, spark, material] = useMemo(() => [
    new THREE.OctahedronGeometry(1, 0).scale(1, 1, 0.5).translate(0, 0, -0.5), // tip in front, tail behind
    star(),
    new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false, transparent: true }),
  ], []);
  const state = useRef({ last: -1, flying: [], pops: [] });

  useFrame(() => {
    material.opacity = settings.effects;
    const s = state.current, now = game.time, { volley, muzzle } = self;
    if (volley.at > s.last) {
      s.last = volley.at;
      const kind = stats.line ? 'bolt' : 'pellet', look = LOOK[kind];
      const fly = (x, y, z) => {
        to.set(x, y, z);
        const dist = muzzle.distanceTo(to);
        if (dist > 0.3) s.flying.push({ look, x: muzzle.x, y: muzzle.y, z: muzzle.z, dx: (x - muzzle.x) / dist, dy: (y - muzzle.y) / dist, dz: (z - muzzle.z) / dist, dist, at: now });
      };
      const { position } = body;
      const reach = (angle, y = 0.7) => { const d = freeLine(position.x, position.z, angle, stats.range); fly(position.x + Math.sin(angle) * d, y, position.z + Math.cos(angle) * d); };
      if (stats.line) reach(volley.angle, muzzle.y * 0.8);
      else {
        for (const h of volley.hits) fly(h.x, h.y, h.z);
        const half = Math.min(0.5, (stats.angle * Math.PI) / 180);
        for (let i = 0; i < 6; i++) reach(volley.angle + (((i + Math.random()) / 6) * 2 - 1) * half);
      }
      s.pops.push({ x: muzzle.x, y: muzzle.y, z: muzzle.z, size: 0.2, life: 0.05, at: now, color: stats.line ? POP.bolt : POP.hit });
      for (const h of volley.hits) {
        const at = now + Math.hypot(h.x - muzzle.x, h.z - muzzle.z) / look.speed; // when the bullet gets there
        s.pops.push({ x: h.x, y: h.y + 0.15, z: h.z, size: h.killed ? 0.4 + h.big * 0.5 : 0.3, life: h.killed ? 0.14 : 0.08, at, color: h.killed ? POP.kill : stats.line ? POP.bolt : POP.hit });
      }
    }

    s.flying = s.flying.filter((b) => (now - b.at) * b.look.speed < b.dist + b.look.length).slice(-MAX);
    s.flying.forEach((b, i) => {
      const travelled = (now - b.at) * b.look.speed + 1; // already out of the barrel in the first frame
      const head = Math.min(b.dist, travelled), tail = Math.max(0, travelled - b.look.length);
      from.set(b.x + b.dx * head, b.y + b.dy * head, b.z + b.dz * head);
      dummy.position.copy(from);
      dummy.lookAt(from.x + b.dx, from.y + b.dy, from.z + b.dz);
      dummy.scale.set(b.look.width, b.look.width, Math.max(0.01, head - tail));
      dummy.updateMatrix();
      bullets.current.setMatrixAt(i, dummy.matrix);
      bullets.current.setColorAt(i, b.look.color);
    });
    finish(bullets.current, s.flying.length);

    s.pops = s.pops.filter((p) => now < p.at + p.life).slice(-MAX);
    let n = 0;
    for (const p of s.pops) {
      if (now < p.at) continue;
      const k = (now - p.at) / p.life;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.x, p.z, 0);
      dummy.scale.setScalar(p.size * (1 - k * k));
      dummy.updateMatrix();
      pops.current.setMatrixAt(n, dummy.matrix);
      pops.current.setColorAt(n++, p.color);
    }
    finish(pops.current, n);
  }, -4);

  return (
    <>
      <instancedMesh ref={bullets} args={[streak, material, MAX]} frustumCulled={false} />
      <instancedMesh ref={pops} args={[spark, material, MAX]} frustumCulled={false} />
    </>
  );
}

/** A small six-pointed spark. */
function star() {
  const g = new THREE.OctahedronGeometry(1, 1), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) < 0.9) p.setXYZ(i, v.x * 0.36, v.y * 0.36, v.z * 0.36);
  }
  return g;
}

function finish(mesh, count) {
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}
