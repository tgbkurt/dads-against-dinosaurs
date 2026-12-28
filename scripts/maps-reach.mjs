// Quick check without a browser: can every flag, gang and route point be walked to from the spawn?
//   node scripts/maps-reach.mjs
globalThis.window = { location: { search: '' } };
const { MAPS } = await import('../src/level/maps/index.js');
let failed = 0;
for (const map of MAPS) {
  const blocked = (x, z) => map.colliders.some((c) => {
    if (c.y - c.hy > 1 || c.y + c.hy < 0.3) return false; // ground and overhead pieces
    const dx = Math.abs(x - c.x), dz = Math.abs(z - c.z);
    return c.r !== undefined ? Math.hypot(dx, dz) < c.r + 0.35 : dx < c.hx + 0.35 && dz < c.hz + 0.35;
  });
  const STEP = 0.5, key = (i, j) => i + ',' + j;
  const start = [Math.round(map.spawn[0] / STEP), Math.round(map.spawn[2] / STEP)];
  const seen = new Set([key(...start)]), queue = [start];
  while (queue.length) {
    const [i, j] = queue.pop();
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (seen.has(key(a, b)) || Math.abs(a * STEP) > 70 || Math.abs(b * STEP) > 70 || blocked(a * STEP, b * STEP)) continue;
      seen.add(key(a, b));
      queue.push([a, b]);
    }
  }
  const lost = [...map.zones.map((z) => ['flag ' + z.id, z]), ...map.gangs.map((g, i) => ['gang ' + i, g]), ...map.paths.flatMap((p) => p.points.map(([x, z]) => [`route ${x},${z}`, { x, z }]))]
    .filter(([, p]) => !seen.has(key(Math.round(p.x / STEP), Math.round(p.z / STEP))));
  if (lost.length) failed++;
  console.log(map.id, lost.length ? 'UNREACHABLE: ' + lost.map(([n]) => n).join(', ') : 'ok');
}
process.exit(failed ? 1 : 0);
