// Small 2D geometry helpers for the data-prep step. Points are [x, z].

export function area(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i], [x2, z2] = ring[(i + 1) % ring.length];
    a += x1 * z2 - x2 * z1;
  }
  return Math.abs(a) / 2;
}

export function centroid(ring) {
  return [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
}

export function inside([x, z], ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

export function distToLine([px, pz], line) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(px - ax - t * dx, pz - az - t * dz));
  }
  return best;
}

// Sutherland-Hodgman clip of a ring against the board rectangle.
export function clipPolygon(ring, b) {
  const sides = [
    [0, b.minX, 1], [0, b.maxX, -1], [1, b.minZ, 1], [1, b.maxZ, -1],
  ];
  let out = ring;
  for (const [axis, limit, dir] of sides) {
    const next = [];
    const ok = (p) => (p[axis] - limit) * dir >= 0;
    const cut = (p, q) => {
      const t = (limit - p[axis]) / (q[axis] - p[axis]);
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    };
    for (let i = 0; i < out.length; i++) {
      const p = out[i], q = out[(i + 1) % out.length];
      if (ok(p)) next.push(p);
      if (ok(p) !== ok(q)) next.push(cut(p, q));
    }
    out = next;
    if (!out.length) break;
  }
  return out;
}

// Splits a polyline into the parts that lie on the board.
export function clipLine(line, b) {
  const parts = [];
  let cur = [];
  const ok = ([x, z]) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;
  for (const p of line) {
    if (ok(p)) cur.push(p);
    else if (cur.length) { parts.push(cur); cur = []; }
  }
  if (cur.length) parts.push(cur);
  return parts.filter((p) => p.length > 1);
}

export function densify(line, step) {
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  return out;
}

// Evenly spaced points along a polyline.
export function resample(line, step) {
  const out = [line[0]];
  let left = step;
  for (let i = 1; i < line.length; i++) {
    let [ax, az] = line[i - 1];
    const [bx, bz] = line[i];
    let d = Math.hypot(bx - ax, bz - az);
    while (d >= left) {
      const t = left / d;
      ax += (bx - ax) * t; az += (bz - az) * t;
      out.push([ax, az]);
      d -= left; left = step;
    }
    left -= d;
  }
  return out;
}

// Douglas-Peucker; rings keep at least three corners.
export function simplify(pts, tol, ring) {
  if (pts.length < 4) return pts;
  const dp = (seg) => {
    if (seg.length < 3) return seg;
    let worst = 0, at = 0;
    for (let i = 1; i < seg.length - 1; i++) {
      const d = distToLine(seg[i], [seg[0], seg.at(-1)]);
      if (d > worst) { worst = d; at = i; }
    }
    if (worst <= tol) return [seg[0], seg.at(-1)];
    return [...dp(seg.slice(0, at + 1)).slice(0, -1), ...dp(seg.slice(at))];
  };
  if (!ring) return dp(pts);
  const half = Math.floor(pts.length / 2);
  const out = [...dp(pts.slice(0, half + 1)).slice(0, -1), ...dp([...pts.slice(half), pts[0]]).slice(0, -1)];
  return out.length >= 3 ? out : pts;
}
