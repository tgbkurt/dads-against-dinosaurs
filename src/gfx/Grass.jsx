// Tufts of wet grass on open lawn, so grass has a silhouette instead of being a flat painted plane. Drawn in squares: off-screen ones are skipped.
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { MAP } from '../level/maps/index.js';
import { seeded } from '../level/random.js';
import { gfx } from './look.js';
import { kindOf } from './ground.js';
import { edgeOf, insideSoft, SAND } from './edges.js';
import { shoreDistance } from './shore.js';

const HALF = (MAP?.half ?? 70) + 4, AREA = (HALF / 74) ** 2, MAX = 26000 * AREA, SQUARE = 18.5;

// One tuft: five bent blades, darker at the root. Normals point up so it takes the light like the lawn around it.
function tuft() {
  const position = [], tip = [], rng = seeded(7);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + rng() * 0.6, lean = 0.1 + rng() * 0.2, h = 0.2 + rng() * 0.2, w = 0.032;
    const ox = Math.cos(a) * 0.07, oz = Math.sin(a) * 0.07, sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
    position.push(ox - sx, 0, oz - sz, ox + sx, 0, oz + sz, ox + Math.cos(a) * lean, h, oz + Math.sin(a) * lean);
    tip.push(0, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  return g;
}

// Is this spot open lawn? Later pieces of ground lie on top of earlier ones.
function lawn(map) {
  const inside = (f, x, z, pad) => (f.rx ? ((x - f.x) / (f.rx + pad)) ** 2 + ((z - f.z) / (f.rz + pad)) ** 2 < 1 : Math.abs(x - f.x) < f.w / 2 + pad && Math.abs(z - f.z) < f.d / 2 + pad);
  const base = kindOf(map.ground).kind === 1;
  const solid = [...map.boxes.map((b) => ({ x: b.x, z: b.z, w: b.w, d: b.d })), ...map.props.filter((p) => p.w).map((p) => ({ x: p.cx, z: p.cz, w: p.w, d: p.d }))];
  return (x, z) => {
    let grass = base;
    for (const f of map.flats) {
      const edge = edgeOf(f.color);
      // tufts reach a little over an uneven edge
      if (edge === 'soft' ? insideSoft(f, x, z) > 0.4 : inside(f, x, z, 0.15) && !(edge === 'shore' && shoreDistance(x, z) > SAND - 0.4)) grass = kindOf(f.color).kind === 1;
    }
    if (!grass || map.waters.some((w) => inside(w, x, z, 0.6)) || solid.some((s) => inside(s, x, z, 0))) return false;
    for (const { points, width } of map.paths) {
      for (let i = 1; i < points.length; i++) {
        const [ax, az] = points[i - 1], dx = points[i][0] - ax, dz = points[i][1] - az;
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        if (Math.hypot(x - ax - dx * t, z - az - dz * t) < width / 2 - 0.15) return false;
      }
    }
    return true;
  };
}

export function Grass() {
  const group = useMemo(() => {
    const open = lawn(MAP), rng = seeded(97), spots = [];
    // clumps of different size, bare ground in between
    for (let tries = 0; tries < 9000 * AREA && spots.length < MAX; tries++) {
      const cx = (rng() * 2 - 1) * HALF, cz = (rng() * 2 - 1) * HALF, n = 1 + Math.floor(rng() ** 2 * 11), spread = 0.25 + n * 0.09;
      for (let i = 0; i < n; i++) {
        const x = cx + (rng() + rng() - 1) * spread * 1.6, z = cz + (rng() + rng() - 1) * spread * 1.6;
        if (open(x, z)) spots.push([x, z]);
      }
    }
    if (!spots.length) return null;
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = gfx.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'attribute float aTip; uniform float uTime; varying float vTip;\nvoid main() {')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vTip = aTip;
          vec2 at = instanceMatrix[3].xz;
          transformed.xz += aTip * vec2(sin(uTime * 1.7 + at.x * 0.6 + at.y * 0.4), cos(uTime * 1.3 + at.y * 0.7)) * 0.045;`)
        // both sides of a blade are lit like the ground
        .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n transformedNormal = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'varying float vTip;\nvoid main() {')
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.35 + 1.0 * vTip;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    };
    material.customProgramCacheKey = () => 'grass';
    const squares = Map.groupBy(spots, ([x, z]) => `${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`);
    const g = new THREE.Group(), blades = tuft();
    const o = new THREE.Object3D(), c = new THREE.Color();
    for (const list of squares.values()) {
      const m = new THREE.InstancedMesh(blades, material, list.length);
      list.forEach(([x, z], i) => {
        const dry = rng();
        o.position.set(x, 0, z);
        o.rotation.y = rng() * 6.283;
        o.scale.setScalar(0.7 + rng() * 0.75);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        m.setColorAt(i, dry > 0.8 ? c.setRGB(0.21, 0.16, 0.07) : c.setRGB(0.055 + dry * 0.06, 0.12 + dry * 0.05, 0.035));
      });
      m.receiveShadow = true;
      m.computeBoundingSphere();
      g.add(m);
    }
    return g;
  }, []);
  useEffect(() => () => group?.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); m.dispose(); }), [group]);
  return group && <primitive object={group} />;
}
