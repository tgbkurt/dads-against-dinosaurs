// Small things that grow or lie where one kind of ground meets another: dune grass, reeds, pebbles, rocks, and snow
// heaped at the boards of the rink. They have no colliders, so they stay off the route, the flags and the gates.
import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { MAP } from '../level/maps/index.js';
import { propUrl } from '../level/maps/props.js';
import { seeded } from '../level/random.js';
import { edgeOf, insideSoft, SAND } from './edges.js';
import { shoreDistance } from './shore.js';

const NAMES = ['DuneGrass_A', 'DuneGrass_B', 'Reeds_A', 'Reeds_B', 'PebblePatch', 'ShoreRock_A', 'ShoreRock_B', 'SnowHeap_Straight', 'SnowHeap_Corner'];
const files = NAMES.map((n) => propUrl(`DAD_ENV_GRM_DTL_Edge_${n}`));

function nearRoute(x, z, gap) {
  for (const { points, width } of MAP.paths) {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], dx = points[i][0] - ax, dz = points[i][1] - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      if (Math.hypot(x - ax - dx * t, z - az - dz * t) < width / 2 + gap) return true;
    }
  }
  return false;
}

/** [model, x, z, turn, size] for the whole map. */
function spots() {
  const rng = seeded(131), list = [];
  const boxes = [...MAP.boxes, ...MAP.gates, ...MAP.props.filter((p) => p.w < 100).map((p) => ({ x: p.cx, z: p.cz, w: p.w, d: p.d }))];
  const taken = (x, z) => boxes.some((b) => Math.abs(x - b.x) < b.w / 2 + 0.7 && Math.abs(z - b.z) < b.d / 2 + 0.7)
    || MAP.zones.some((q) => Math.hypot(x - q.x, z - q.z) < q.r + 0.8) || Math.hypot(x - MAP.spawn[0], z - MAP.spawn[2]) < 5 || nearRoute(x, z, 0.6);
  const beaches = MAP.flats.filter((f) => f.color === '#e3cd92' && edgeOf(f.color) === 'soft');
  const lake = MAP.waters.some((w) => w.rx), coast = edgeOf('#e3cd92') === 'shore';
  const paved = MAP.flats.filter((f) => edgeOf(f.color) === 'worn');
  const pick = (a, b) => (rng() < 0.5 ? a : b);
  if (lake || coast) {
    const end = (MAP.half ?? 70) - 2;
    for (let gx = -end; gx < end; gx += 1.3) {
      for (let gz = -end; gz < end; gz += 1.3) {
        const x = gx + rng() * 1.3, z = gz + rng() * 1.3, r = rng();
        const water = shoreDistance(x, z);
        const sand = beaches.length ? Math.max(...beaches.map((f) => insideSoft(f, x, z))) : -99;
        const clump = Math.sin(x * 0.45 + z * 0.2) + Math.sin(z * 0.38 - x * 0.15); // stands in groups, not in a row
        let name = null;
        if (coast) {
          if (Math.abs(water - SAND) < 1.2 && r < 0.2 + 0.2 * clump) name = pick('DuneGrass_A', 'DuneGrass_B');
          else if (water > 0.6 && water < 3 && r < 0.025) name = 'PebblePatch';
          else if (water > -0.4 && water < 1.2 && r > 0.975) name = pick('ShoreRock_A', 'ShoreRock_B');
        } else if (water < 2.2) {
          if (sand > -3) name = water > 0.3 && r < 0.04 ? 'PebblePatch' : null; // the bathing beach stays open
          else if (water > -1.3 && water < -0.1 && clump > 0.5 && r < 0.55) name = pick('Reeds_A', 'Reeds_B');
          else if (water > 0 && r < 0.1) name = 'PebblePatch';
          else if (water > -0.3 && water < 1.2 && r > 0.95) name = pick('ShoreRock_A', 'ShoreRock_B');
        } else if (Math.abs(sand) < 1.1 && r < 0.16 + 0.14 * clump) name = pick('DuneGrass_A', 'DuneGrass_B');
        if (name && !taken(x, z) && !paved.some((f) => insideSoft(f, x, z) > -0.3)) list.push([name, x, z, rng() * 6.283, 0.8 + rng() * 0.5]);
      }
    }
  }
  // snow pushed against the long boards, with gaps, and into the four corners; the short sides are the way in
  for (const f of MAP.flats) {
    if (edgeOf(f.color) !== 'ice') continue;
    const hx = f.w / 2 - 0.95, hz = f.d / 2 - 0.7, quarter = Math.PI / 2;
    [[1, -1], [-1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => list.push(['SnowHeap_Corner', f.x + sx * (hx - 0.6), f.z + sz * (hz - 0.6), i * quarter, 1]));
    for (const sx of [-1, 1]) {
      for (let z = -hz + 2.7; z < hz - 2.6; z += 3) if (rng() < 0.75) list.push(['SnowHeap_Straight', f.x + sx * hx, f.z + z, sx * quarter, 1]);
    }
  }
  return list;
}

export function EdgeProps() {
  const models = useGLTF(files);
  const group = useMemo(() => {
    const g = new THREE.Group(), o = new THREE.Object3D(), all = Map.groupBy(spots(), ([name]) => name);
    NAMES.forEach((name, i) => {
      const list = all.get(name);
      if (!list) return;
      models[i].scene.updateMatrixWorld(true);
      models[i].scene.traverse((part) => {
        if (!part.isMesh) return;
        const m = new THREE.InstancedMesh(part.geometry.clone().applyMatrix4(part.matrixWorld), part.material, list.length);
        list.forEach(([, x, z, turn, size], n) => {
          o.position.set(x, 0.02, z);
          o.rotation.y = turn;
          o.scale.setScalar(size);
          o.updateMatrix();
          m.setMatrixAt(n, o.matrix);
        });
        m.receiveShadow = true;
        m.castShadow = /Reeds|Dune/.test(name);
        m.computeBoundingSphere();
        g.add(m);
      });
    });
    return g;
  }, [models]);
  useEffect(() => () => group.children.forEach((m) => { m.geometry.dispose(); m.dispose(); }), [group]);
  return <primitive object={group} />;
}
