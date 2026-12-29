// A path as one bent ribbon instead of straight pieces with corners. aSide: metres from its middle, half width.
import * as THREE from 'three';

const BEND = 4.5; // a corner starts to bend this far before it, metres
const Y = 0.24;

function smooth(points) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], [cx, cz] = points[i + 1];
    const before = Math.hypot(ax - bx, az - bz), after = Math.hypot(cx - bx, cz - bz);
    const s = Math.min(BEND, before * 0.45) / before, e = Math.min(BEND, after * 0.45) / after;
    const p = [bx + (ax - bx) * s, bz + (az - bz) * s], q = [bx + (cx - bx) * e, bz + (cz - bz) * e];
    for (let n = 0; n <= 6; n++) {
      const t = n / 6, u = 1 - t;
      out.push([u * u * p[0] + 2 * u * t * bx + t * t * q[0], u * u * p[1] + 2 * u * t * bz + t * t * q[1]]);
    }
  }
  out.push(points.at(-1));
  return out;
}

// where the route turns back on itself, one ribbon ends and the next begins
function runs(points) {
  const all = [[points[0]]];
  for (let i = 1; i < points.length; i++) {
    all.at(-1).push(points[i]);
    if (i + 1 === points.length) break;
    const ax = points[i][0] - points[i - 1][0], az = points[i][1] - points[i - 1][1], bx = points[i + 1][0] - points[i][0], bz = points[i + 1][1] - points[i][1];
    if (ax * bx + az * bz < -0.8 * Math.hypot(ax, az) * Math.hypot(bx, bz)) all.push([points[i]]);
  }
  return all;
}

export function ribbon(points, width) {
  const half = width / 2, parts = [];
  let lift = 0;
  const cap = ([x, z]) => {
    const g = new THREE.CircleGeometry(half, 20), p = g.attributes.position;
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [Math.hypot(p.getX(i), p.getY(i)), half]).flat(), 2));
    parts.push(g.rotateX(-Math.PI / 2).translate(x, Y - 0.005, z));
  };
  for (const run of runs(points)) {
    const line = smooth(run), position = [], side = [], normal = [], index = [];
    line.forEach(([x, z], i) => {
      const [ax, az] = line[Math.max(0, i - 1)], [bx, bz] = line[Math.min(line.length - 1, i + 1)];
      const l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
      lift += 0.0003;
      position.push(x + nx * half, Y + lift, z + nz * half, x - nx * half, Y + lift, z - nz * half);
      side.push(half, half, -half, half);
      normal.push(0, 1, 0, 0, 1, 0);
      const a = i * 2;
      if (i) index.push(a - 2, a, a - 1, a - 1, a, a + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 2));
    g.setIndex(index);
    parts.push(g);
    cap(run[0]);
    cap(run.at(-1));
  }
  return parts;
}
