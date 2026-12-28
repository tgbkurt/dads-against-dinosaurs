// What the player sees at the edge of a map. The wall that stops him is still the invisible one at
// +-HALF (builder.js); these pieces stand with their inner face on that line, so he bumps into something.
// The camera looks from +X/+Z: the south and east edges stay low, the north and west edges may be tall.
import { HALF } from './builder.js';
import { PROPS } from './props.js';

// outward direction of each edge, and whether the edge runs along X
const SIDES = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };

export function borders(map) {
  const rng = map.rng;
  const pick = (list) => list[Math.floor(rng() * list.length)];

  // Places a model at `t` along the edge, `out` metres beyond the line (measured to its inner face).
  // `long` says which of the model's own axes should run along the edge.
  function put(side, name, t, out = 0, { long = 'x', scale = 1, flip = false, ...options } = {}) {
    const [ox, oz] = SIDES[side];
    const alongX = ox === 0;
    let rot = (long === 'x') === alongX ? 0 : 90;
    if (flip) rot += 180;
    const [x0, x1, z0, z1] = PROPS[name].box;
    const a = (rot * Math.PI) / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    const mx = ((x0 + x1) / 2) * scale, mz = ((z0 + z1) / 2) * scale;
    const offX = mx * c + mz * s, offZ = mz * c - mx * s; // centre of the model from its origin
    const w = (x1 - x0) * scale, d = (z1 - z0) * scale;
    const depth = (alongX ? (s ? w : d) : (s ? d : w));
    const line = HALF + out + depth / 2;
    const cx = alongX ? t : ox * line, cz = alongX ? oz * line : t;
    map.prop(name, cx - offX, cz - offZ, { rot, scale, solid: false, ...options });
  }

  // calls `each(t)` every `step` metres between `from` and `to`, pieces centred in their slot
  const run = (from, to, step, each) => {
    const n = Math.max(1, Math.round((to - from) / step));
    for (let i = 0; i < n; i++) each(from + ((to - from) * (i + 0.5)) / n, i);
  };

  return {
    // low brick wall, for streets and yards
    wall(side, from, to) {
      run(from, to, 6.2, (t, i) => put(side, `dtlWallAlleyBrick${'ACB'[i % 3]}`, t));
    },
    // picket fence with shrubs behind it, for gardens and houses
    fence(side, from, to) {
      run(from, to, 3, (t, i) => put(side, i % 7 === 4 ? 'fenceBroken' : 'fence', t, 0, { scale: 1.5 }));
      run(from, to, 7, (t) => put(side, 'bushSet', t + (rng() - 0.5) * 2, 0.8, { scale: 1.1 }));
    },
    // thick shrubs, for parks
    hedge(side, from, to) {
      run(from, to, 3, (t) => put(side, 'dtlBorderHedge', t));
      run(from, to, 8, (t) => put(side, 'bushSet', t + (rng() - 0.5) * 3, 0.9, { scale: 0.9 + rng() * 0.4 }));
    },
    // dense forest behind the shrubs; north and west only, the trees are tall
    woods(side, from, to) {
      this.hedge(side, from, to);
      run(from, to, 3.6, (t, i) => put(side, i % 3 === 0 ? 'broadleaf' : 'pine', t + (rng() - 0.5), 1 + rng() * 1.5, { scale: 1 + rng() * 0.4 }));
      run(from, to, 4.5, (t) => put(side, pick(['pine', 'pine', 'cedars']), t + (rng() - 0.5) * 2, 5 + rng() * 4, { scale: 1.1 + rng() * 0.4 }));
    },
    // a second row of buildings beyond the line; north and west only
    town(side, from, to, names, step = 8, out = 3) {
      run(from, to, step, (t, i) => put(side, names[i % names.length], t, out));
    },
    // cars left behind and clutter just beyond a low edge
    clutter(side, from, to) {
      run(from, to, 11, (t, i) => {
        if (i % 3 === 2) put(side, 'crates', t, 2);
        else put(side, pick(['sedan', 'hatchback', 'wagon']), t + (rng() - 0.5) * 3, 1.8 + rng(), { long: 'z' });
      });
    },
    // street lamps just inside a low edge, so it can be read at night
    lamps(side, from, to, model) {
      const [ox, oz] = SIDES[side];
      run(from, to, 22, (t) => map.lamp(ox ? ox * (HALF - 0.6) : t, ox ? t : oz * (HALF - 0.6), model));
    },
    // road closed: barricades with sandbags at the ends, a wreck pushed across behind (a bus on the far edges), cones.
    // `color` carries the road on past the barricade.
    blockade(side, from, to, color) {
      const [ox, oz] = SIDES[side];
      if (color) {
        if (ox === 0) map.flat(from, Math.min(oz * HALF, oz * (HALF + 24)), to, Math.max(oz * HALF, oz * (HALF + 24)), color);
        else map.flat(Math.min(ox * HALF, ox * (HALF + 24)), from, Math.max(ox * HALF, ox * (HALF + 24)), to, color);
      }
      const pieces = Math.round((to - from) / 3);
      run(from, to, 3, (t, i) => put(side, pieces > 2 && (i === 0 || i === pieces - 1) ? 'dtlBorderSandbags' : 'dtlBorderBarricade', t));
      const middle = (from + to) / 2;
      const wreck = pick(['sedan', 'wagon', 'minivan']), shift = (rng() - 0.5) * 2;
      const far = side === 'north' || side === 'west'; // tall things only where they cannot hide the player
      if (far) put(side, 'dtlBorderBus', middle, 1);
      else put(side, wreck, middle + shift, 1.3, { long: 'z', scale: 1.25 });
      // a work light on the barricade, so a closed road is seen from a distance
      map.prop('floodlight', ox ? ox * (HALF - 0.8) : from + 0.9, ox ? from + 0.9 : oz * (HALF - 0.8), { rot: ox ? (ox > 0 ? 270 : 90) : (oz > 0 ? 180 : 0), scale: 1.5, solid: false });
      if (to - from > 7 && !far) put(side, pick(['hatchback', 'sedan']), from + 2.2, 4.2, { long: 'z', flip: true });
      for (const t of [from + 1.2, middle + 1.6, to - 1]) {
        const inner = HALF - 1 - rng() * 0.6;
        map.prop('cone', ox ? ox * inner : t, ox ? t : oz * inner, { solid: false, scale: 1.3 });
      }
      const lamp = HALF - 0.6;
      map.lamp(ox ? ox * lamp : to - 0.4, ox ? to - 0.4 : oz * lamp, 'lampBroken');
    },
  };
}
