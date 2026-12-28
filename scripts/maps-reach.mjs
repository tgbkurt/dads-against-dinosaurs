// Quick check without a browser: can the map be finished from the spawn?
//   node scripts/maps-reach.mjs
// Gates (map.gate) start closed and open with their flag; every choice of the grouped gates is tried.
// Flags, gangs, rewards, route points and the way back to the minivan must all be reachable.
globalThis.window = { location: { search: '' } };
const { MAPS } = await import('../src/level/maps/index.js');
const STEP = 0.5, key = (i, j) => i + ',' + j;
let failed = 0;

function flood(map, from, closed) {
  const blocked = (x, z) => map.colliders.some((c) => {
    if (c.y - c.hy > 1 || c.y + c.hy < 0.3) return false; // ground and overhead pieces
    const dx = Math.abs(x - c.x), dz = Math.abs(z - c.z);
    return c.r !== undefined ? Math.hypot(dx, dz) < c.r + 0.35 : dx < c.hx + 0.35 && dz < c.hz + 0.35;
  }) || closed.some((g) => Math.abs(x - g.x) < g.w / 2 + 0.35 && Math.abs(z - g.z) < g.d / 2 + 0.35);
  const start = [Math.round(from[0] / STEP), Math.round(from[1] / STEP)];
  const seen = new Set([key(...start)]), queue = [start];
  while (queue.length) {
    const [i, j] = queue.pop();
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (seen.has(key(a, b)) || Math.abs(a * STEP) > 70 || Math.abs(b * STEP) > 70 || blocked(a * STEP, b * STEP)) continue;
      seen.add(key(a, b));
      queue.push([a, b]);
    }
  }
  return (p) => seen.has(key(Math.round(p.x / STEP), Math.round(p.z / STEP)));
}

for (const map of MAPS) {
  const gates = map.gates ?? [];
  const groups = [...new Set(gates.map((g) => g.group).filter(Boolean))];
  const choices = groups.reduce((list, g) => list.flatMap((c) => gates.filter((q) => q.group === g).map((q) => [...c, q.id])), [[]]);
  const problems = new Set();
  for (const choice of choices) { // the grouped gates that are closed in this run
    const raised = new Set();
    const closed = () => gates.filter((g) => (g.group ? choice.includes(g.id) : !raised.has(g.opens)));
    let can = flood(map, [map.spawn[0], map.spawn[2]], closed());
    for (let more = true; more;) {
      const next = map.zones.find((z) => !raised.has(z.id) && can(z) && (!z.final || map.zones.every((q) => q === z || raised.has(q.id))));
      more = !!next;
      if (next) { raised.add(next.id); can = flood(map, [next.x, next.z], closed()); }
    }
    const van = map.escape ?? map.spawn;
    for (const z of map.zones) if (!raised.has(z.id)) problems.add('flag ' + z.id);
    if (!can({ x: van[0], z: van[2] })) problems.add('minivan');
    map.gangs.forEach((g, i) => { if (!can(g)) problems.add('gang ' + i); });
    for (const r of map.rewards ?? []) if (!can(r)) problems.add('reward ' + r.id);
    for (const p of map.paths) for (const [x, z] of p.points) if (!can({ x, z })) problems.add(`route ${x},${z}`);
  }
  if (problems.size) failed++;
  console.log(map.id, problems.size ? 'UNREACHABLE: ' + [...problems].join(', ') : `ok${gates.length ? ` (${gates.length} gates, ${choices.length} variants)` : ''}`);
}
process.exit(failed ? 1 : 0);
