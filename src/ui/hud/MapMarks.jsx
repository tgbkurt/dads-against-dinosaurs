// What the minimap and the map screen share: the painted maps, hedges, closed barricades and stashes nobody has taken yet.
// Everything here goes inside an svg whose units are metres.
import { gates, rewards } from '../../game/gates.js';
import { barricades } from '../../game/waves.js';
import { HALF } from '../../level/maps/builder.js';
import { MAP } from '../../level/maps/index.js';

const PAINTED = ['trout-lake', 'kitsilano', 'downtown', 'chinatown', 'gastown', 'granville', 'stanley']; // maps with a painted picture; any other is drawn from the map data

/** The painted map, exactly as big as the map itself; null if there is none. Goes inside the turned group. */
export const mapPicture = (map) => PAINTED.includes(map.id) && <image href={`/assets/ui/maps/${map.id}.webp`} x={-HALF} y={-HALF} width={2 * HALF} height={2 * HALF} />;

const THICK = 3; // metres at least, the real barricades are too thin to see

/** `turn` places things on the turned map; `size` makes the marks bigger where a metre is few pixels. */
export function MapMarks({ turn, size = 1 }) {
  return (
    <>
      <g transform="rotate(45)">
        {(MAP?.walls ?? []).map((w, i) => {
          const wide = Math.max(w.w, 1.6 * size), deep = Math.max(w.d, 1.6 * size);
          return <rect key={i} x={w.x - wide / 2} y={w.z - deep / 2} width={wide} height={deep} fill="#10240f" stroke="#9fbf8a" strokeWidth={0.3 * size} />;
        })}
        {barricades.map((b, i) => {
          const w = Math.max(b.w, 1.8 * size), d = Math.max(b.d, 1.8 * size), down = b.state === 'wrecked';
          return <rect key={`b${i}`} x={b.x - w / 2} y={b.z - d / 2} width={w} height={d} fill={down ? '#160b08' : b.state === 'damaged' ? '#ff7a1a' : '#ffc53d'} stroke={down ? '#ff3b2f' : '#160b08'} strokeWidth={(down ? 0.6 : 0.3) * size} />;
        })}
        {gates.filter((g) => !g.open).map((g) => {
          const w = Math.max(g.w, THICK * size), d = Math.max(g.d, THICK * size);
          return <rect key={g.id} className="gate" x={g.x - w / 2} y={g.z - d / 2} width={w} height={d} fill="#ff4a26" stroke="#fff3df" strokeWidth={0.7 * size} />;
        })}
      </g>
      {rewards.filter((r) => !r.taken).map((r) => {
        const [x, y] = turn(r.x, r.z);
        return <Crate key={r.id} transform={`translate(${x} ${y}) scale(${size})`} guarded={r.guarded} />;
      })}
    </>
  );
}

/** A stash: a crate with a gold lid, outlined in red while a gang guards it. */
export function Crate({ guarded, ...props }) {
  return (
    <g className="stash" {...props}>
      <rect x="-3.4" y="-2.8" width="6.8" height="5.6" rx="0.6" fill="#8a4f1f" stroke={guarded ? '#ff4a26' : '#fff3df'} strokeWidth="1" />
      <rect x="-2.9" y="-2.3" width="5.8" height="1.9" fill="#ffc53d" />
      <rect x="-0.7" y="-1.1" width="1.4" height="1.7" fill="#2a0d05" />
    </g>
  );
}
