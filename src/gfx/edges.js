// How each piece of ground ends. Only the drawing: colliders and the map screen keep the plain rectangles.
//   soft:  drawn GROW metres larger and cut in the shader along a rounded, uneven line (sand, dirt, lawn)
//   worn:  stays straight, but moss and mud creep in from the rim (paving)
//   shore: the sand strips of a beach end along one curve, SAND metres from the water, instead of in steps
//   ice:   the rink: rounded corners, skate scratches, frost, snow along the rim
import { MAP } from '../level/maps/index.js';
import { USE } from './look.js';

export const GROW = 2.5, SAND = 9.4;
const KINDS = {
  'trout-lake-big': { '#e3cd92': 'soft', '#c9b893': 'soft', '#c4935f': 'soft', '#7ba866': 'soft', '#8d8a85': 'worn', '#a9a59d': 'worn', '#cfe6f2': 'ice' },
  'trout-lake': { '#e3cd92': 'soft', '#c9b893': 'soft', '#c4935f': 'soft', '#7ba866': 'soft', '#8d8a85': 'worn', '#a9a59d': 'worn', '#cfe6f2': 'ice' },
  kitsilano: { '#f0ddaa': 'soft', '#e3cd92': 'shore', '#cfc6b4': 'worn' },
  chinatown: { '#b4ada0': 'worn', '#b7b2a8': 'worn' },
  downtown: { '#c9c3b6': 'worn', '#b7b2a8': 'worn' },
  gastown: { '#b7b2a8': 'worn', '#a9a59d': 'worn', '#80655e': 'worn' },
  'art-gallery': { '#b7b2a8': 'worn', '#c9c3b6': 'worn' },
  granville: { '#7ba866': 'soft', '#c9b893': 'soft', '#b7b2a8': 'worn', '#c9c3b6': 'worn', '#8d8a85': 'worn', '#a9a59d': 'worn' },
  stanley: { '#c4935f': 'soft', '#c9b893': 'soft', '#7ba866': 'soft', '#a9a59d': 'worn', '#c9c3b6': 'worn' },
};
export const edgeOf = (color) => (USE.edges && USE.wet ? KINDS[MAP?.id]?.[color] : undefined);

/** Metres inside the rounded outline of a soft piece, without the noise the shader adds. Same formula as in ground.js. */
export function insideSoft(f, x, z) {
  const dx = Math.abs(x - f.x), dz = Math.abs(z - f.z);
  if (f.rx) return (1 - Math.hypot(dx / f.rx, dz / f.rz)) * Math.min(f.rx, f.rz);
  const hx = f.w / 2, hz = f.d / 2, round = Math.min(hx, hz) * 0.7;
  const qx = dx - hx + round, qz = dz - hz + round;
  return round - Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - Math.min(Math.max(qx, qz), 0);
}
