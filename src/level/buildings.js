import { Batch } from './geometry.js';
import { seeded } from './random.js';
import { CURB } from './layout.js';

const LIT = ['#ffb45e', '#ffc986', '#ff9d42', '#ffe0b0', '#9fd0ff'];
const AWNINGS = ['#8c2f22', '#1f5a4a', '#24476b', '#a8752a'];
const STONE = '#8b8378';
const FRAME = '#2a2623';

/**
 * Splits one building into geometry groups by material.
 * The camera is locked, so only the two visible facades (+X and +Z) get detail.
 */
export function buildBuilding(b) {
  const rng = seeded(b.seed);
  const out = {
    brick: new Batch(2.4), trim: new Batch(1), roof: new Batch(4),
    glass: new Batch(1), lit: new Batch(1),
  };
  const y0 = CURB - 0.02;
  const shopH = 3.9;
  const top = b.h;

  out.brick.box(b.x, y0, b.z, b.w, top, b.d, b.color, ['px', 'nx', 'pz', 'nz']);

  // parapet, cornice and roof
  const roofY = y0 + top - 0.75;
  out.roof.quad(
    [[b.x - b.w / 2, roofY, b.z + b.d / 2], [b.x + b.w / 2, roofY, b.z + b.d / 2], [b.x + b.w / 2, roofY, b.z - b.d / 2], [b.x - b.w / 2, roofY, b.z - b.d / 2]],
    [0, 1, 0],
    [[0, 0], [b.w / 4, 0], [b.w / 4, b.d / 4], [0, b.d / 4]],
    '#5a5f66',
  );
  const t = 0.35;
  const cap = (x, z, w, d) => {
    out.brick.box(x, roofY, z, w, 0.78, d, b.color);
    out.trim.box(x, y0 + top, z, w + 0.18, 0.14, d + 0.18, STONE);
  };
  cap(b.x, b.z + b.d / 2 - t / 2, b.w, t);
  cap(b.x, b.z - b.d / 2 + t / 2, b.w, t);
  cap(b.x + b.w / 2 - t / 2, b.z, t, b.d - t * 2);
  cap(b.x - b.w / 2 + t / 2, b.z, t, b.d - t * 2);

  // rooftop: the most visible part from above
  const units = 2 + Math.floor((b.w * b.d) / 70);
  for (let i = 0; i < units; i++) {
    const ux = b.x + (rng() - 0.5) * (b.w - 4);
    const uz = b.z + (rng() - 0.5) * (b.d - 4);
    const kind = rng();
    if (kind < 0.45) { // air conditioner
      out.trim.box(ux, roofY, uz, 1.5, 0.95, 1.1, '#7d858c');
      out.trim.box(ux, roofY + 0.95, uz, 0.8, 0.1, 0.8, '#30353a');
    } else if (kind < 0.7) { // vent pipe
      out.trim.box(ux, roofY, uz, 0.35, 1.3, 0.35, '#8f979d');
      out.trim.box(ux, roofY + 1.3, uz, 0.55, 0.15, 0.55, '#5b6268');
    } else if (kind < 0.85) { // skylight
      out.trim.box(ux, roofY, uz, 2.2, 0.35, 1.5, FRAME);
      out.lit.quad([[ux - 1, roofY + 0.36, uz + 0.65], [ux + 1, roofY + 0.36, uz + 0.65], [ux + 1, roofY + 0.36, uz - 0.65], [ux - 1, roofY + 0.36, uz - 0.65]],
        [0, 1, 0], [[0, 0], [0.25, 0], [0.25, 1], [0, 1]], '#ffb45e', 0.55);
    } else { // stair hut
      out.brick.box(ux, roofY, uz, 2.6, 2.3, 2.2, b.color);
      out.trim.box(ux, roofY + 2.3, uz, 2.9, 0.12, 2.5, '#3a3f45');
    }
  }

  // The two visible facades. `at(s, y, o, sw, h, od)`: s runs along the facade, o sticks out of it.
  const facades = [
    {
      len: b.w, seedSign: true,
      box: (batch, s, y, o, sw, h, od, tint) => batch.box(b.x + s, y, b.z + b.d / 2 + o, sw, h, od, tint),
      pt: (s, y, o) => [b.x + s, y, b.z + b.d / 2 + o], n: [0, 0, 1],
    },
    {
      len: b.d, seedSign: false,
      box: (batch, s, y, o, sw, h, od, tint) => batch.box(b.x + b.w / 2 + o, y, b.z - s, od, h, sw, tint),
      pt: (s, y, o) => [b.x + b.w / 2 + o, y, b.z - s], n: [1, 0, 0],
    },
  ];

  const pane = (f, s, y, o, w, h, litChance, gain) => {
    const pts = [f.pt(s - w / 2, y, o), f.pt(s + w / 2, y, o), f.pt(s + w / 2, y + h, o), f.pt(s - w / 2, y + h, o)];
    if (rng() < litChance) {
      const k = Math.floor(rng() * 4) / 4;
      out.lit.quad(pts, f.n, [[k, 0], [k + 0.25, 0], [k + 0.25, 1], [k, 1]], LIT[Math.floor(rng() * LIT.length)], gain * (0.6 + rng() * 0.6));
    } else {
      out.glass.quad(pts, f.n, [[0, 0], [1, 0], [1, 1], [0, 1]], '#1a242e');
    }
  };

  for (const f of facades) {
    // upper floors
    const n = Math.max(2, Math.floor((f.len - 1) / 2.5));
    const step = (f.len - 1) / n;
    for (let floor = 1; floor < b.floors; floor++) {
      const y = y0 + 4.4 + (floor - 1) * 3.3 + 0.75;
      for (let i = 0; i < n; i++) {
        const s = -f.len / 2 + 0.5 + step * (i + 0.5);
        pane(f, s, y, 0.02, 1.2, 1.75, 0.3, 1.7);
        f.box(out.trim, s - 0.65, y, 0.05, 0.1, 1.75, 0.12, FRAME);
        f.box(out.trim, s + 0.65, y, 0.05, 0.1, 1.75, 0.12, FRAME);
        f.box(out.trim, s, y + 0.84, 0.05, 1.2, 0.07, 0.1, FRAME);
        f.box(out.trim, s, y - 0.14, 0.12, 1.6, 0.14, 0.26, STONE); // sill
        f.box(out.trim, s, y + 1.75, 0.08, 1.5, 0.24, 0.18, STONE); // lintel
      }
    }

    // ground floor shop windows
    f.box(out.trim, 0, y0 + shopH, 0.1, f.len, 0.32, 0.24, STONE);
    const bays = Math.max(1, Math.round(f.len / 4.6));
    const bay = f.len / bays;
    for (let i = 0; i < bays; i++) {
      const s = -f.len / 2 + bay * (i + 0.5);
      const open = rng() < 0.55;
      f.box(out.trim, s, y0, 0.08, bay - 0.7, 0.55, 0.16, '#33291f');
      pane(f, s - 0.55, y0 + 0.55, 0.03, bay - 2, 2.1, open ? 1 : 0, 2);
      f.box(out.trim, s - 0.55, y0 + 0.55, 0.06, 0.08, 2.1, 0.1, FRAME);
      f.box(out.trim, s + bay / 2 - 0.95, y0, 0.06, 1.05, 2.65, 0.14, '#3a2418'); // door
      pane(f, s + bay / 2 - 0.95, y0 + 1.2, 0.14, 0.7, 1.2, open ? 1 : 0, 1.4);
      f.box(out.trim, s - bay / 2 + 0.17, y0, 0.1, 0.34, shopH, 0.22, STONE); // column
      if (rng() < 0.6) { // awning
        const c = AWNINGS[Math.floor(rng() * AWNINGS.length)];
        const w = bay - 0.7, yt = y0 + 3.35, yb = y0 + 2.75, o = 1.25;
        const stripes = Math.round(w / 0.45);
        const slope = Math.hypot(0.6, o);
        const normal = [f.n[0] * (0.6 / slope), o / slope, f.n[2] * (0.6 / slope)];
        for (let k = 0; k < stripes; k++) {
          const l = s - w / 2 + (w * k) / stripes, r = l + w / stripes;
          const tint = k % 2 ? '#c9bfae' : c;
          out.trim.quad([f.pt(l, yb, o), f.pt(r, yb, o), f.pt(r, yt, 0.1), f.pt(l, yt, 0.1)], normal, [[0, 0], [1, 0], [1, 1], [0, 1]], tint);
          out.trim.quad([f.pt(l, yb - 0.25, o), f.pt(r, yb - 0.25, o), f.pt(r, yb, o), f.pt(l, yb, o)], f.n, [[0, 0], [1, 0], [1, 1], [0, 1]], tint);
        }
      }
    }
  }

  // fire escape: the signature of Gastown facades
  if (b.floors >= 3 && b.d > 9) {
    const f = facades[1];
    const s = (rng() - 0.5) * (f.len - 7);
    for (let floor = 1; floor < b.floors; floor++) {
      const y = y0 + 4.4 + (floor - 1) * 3.3 + 0.35;
      f.box(out.trim, s, y, 0.65, 4.2, 0.07, 1.2, '#1c1d20');
      f.box(out.trim, s, y + 0.95, 1.22, 4.2, 0.06, 0.06, '#1c1d20');
      for (let k = 0; k <= 6; k++) f.box(out.trim, s - 2.1 + k * 0.7, y, 1.22, 0.04, 0.98, 0.04, '#1c1d20');
      if (floor > 1) {
        for (let k = 0; k < 9; k++) f.box(out.trim, s - 1.4 + k * 0.33, y - 3.2 + k * 0.36, 0.75, 0.34, 0.05, 0.6, '#1c1d20');
      }
    }
  }
  return out;
}
