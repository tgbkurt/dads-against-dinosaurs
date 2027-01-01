// Round minimap that follows the dad. The drawing is made once; only its position changes.
import { memo, useLayoutEffect, useRef } from 'react';
import { game } from '../../game/state.js';
import { MAP } from '../../level/maps/index.js';
import { HALF } from '../../level/maps/builder.js';
import { MapMarks, mapPicture } from './MapMarks.jsx';

// px of the whole map drawing: 420 (as .mini .disc svg in hud.css) for a 140 m map, and more for a bigger one, so
// that the disc shows as many metres round the dad on every map
const SIZE = (420 * HALF) / 70;
const FIT = SIZE === 420 ? undefined : { width: SIZE, height: SIZE, margin: `${-SIZE / 2}px 0 0 ${-SIZE / 2}px` };
const SCALE = SIZE / (2 * HALF * Math.SQRT2); // px per metre
const turn = (x, z) => [(x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2]; // same directions as on screen

const R = HALF * Math.SQRT2;
const VIEW = `${-R} ${-R} ${2 * R} ${2 * R}`;

const Drawing = memo(function Drawing({ raised, vanX, vanZ }) {
  const picture = mapPicture(MAP);
  const done = raised.split(' ');
  const rect = (r, fill, key) => <rect key={key} x={r.x - r.w / 2} y={r.z - r.d / 2} width={r.w} height={r.d} fill={fill} />;
  const flat = (r, fill, key) => (r.rx ? <ellipse key={key} cx={r.x} cy={r.z} rx={r.rx} ry={r.rz} fill={fill} /> : rect(r, fill, key));
  return (
    <svg viewBox={VIEW} style={FIT}>
      <g transform="rotate(45)">
        <rect x={-HALF} y={-HALF} width={2 * HALF} height={2 * HALF} fill={MAP.ground} />
        {picture || MAP.flats.map((f, i) => flat(f, f.color, `f${i}`))}
        {!picture && MAP.waters.map((w, i) => flat(w, '#4a92c0', `w${i}`))}
        {!picture && MAP.boxes.filter((b) => b.y === 0).map((b, i) => rect(b, '#2b2f38', `b${i}`))}
        {!picture && MAP.props.filter((p) => p.blocks && Math.max(p.w, p.d) >= 3).map((p, i) => (HALF > 70 && /^(pine|broadleaf|cedars)$/.test(p.name)
          ? <circle key={`p${i}`} cx={p.cx} cy={p.cz} r={1.4 * p.scale} fill="#2f5c36" />
          : rect({ x: p.cx, z: p.cz, w: p.w, d: p.d }, '#3d4450', `p${i}`)))}
        {MAP.paths.map((p, i) => <polyline key={i} points={p.points.map((q) => q.join(',')).join(' ')} fill="none" stroke="#fff" strokeWidth="1.2" strokeDasharray="3 2.4" opacity="0.8" />)}
        {MAP.zones.map((z) => <circle key={z.id} cx={z.x} cy={z.z} r="5" fill={done.includes(z.id) ? '#ffc53d' : '#160b08'} stroke={z.final ? '#ff4a26' : '#ffc53d'} strokeWidth="1.8" />)}
        {vanX !== undefined && <rect className="van" x={vanX - 7} y={vanZ - 4} width="14" height="8" rx="2" fill="#ffc53d" stroke="#fff" strokeWidth="1.8" />}
      </g>
    </svg>
  );
});

export function MiniMap({ raised, van, job, partner, onOpen, tag = 'M' }) {
  const board = useRef(), you = useRef(), mate = useRef();
  useLayoutEffect(() => {
    let raf;
    const follow = () => {
      raf = requestAnimationFrame(follow);
      const { position, heading } = game.player;
      const [x, y] = turn(position.x, position.z);
      board.current.style.transform = `translate(${-x * SCALE}px, ${-y * SCALE}px)`;
      const [dx, dy] = turn(Math.sin(heading), Math.cos(heading));
      you.current.style.transform = `rotate(${Math.atan2(dx, -dy)}rad)`;
      if (mate.current) {
        const [mx, my] = turn(partner.body.position.x, partner.body.position.z);
        mate.current.style.transform = `translate(${mx * SCALE}px, ${my * SCALE}px)`;
      }
    };
    follow();
    return () => cancelAnimationFrame(raf);
  }, [partner]);
  return (
    <button type="button" className="hud mini" aria-label="Open the map" onClick={(e) => { e.currentTarget.blur(); onOpen(); }}>
      <span className="disc"><span ref={board} style={{ position: 'absolute', inset: 0 }}><Drawing raised={raised} vanX={van?.x} vanZ={van?.z} /><svg viewBox={VIEW} style={FIT}><MapMarks turn={turn} size={1.3} /></svg>{job && <i className="job" style={{ transform: `translate(${turn(job.x, job.z).map((v) => `${v * SCALE}px`).join(', ')}) rotate(45deg)` }} />}{partner && <i ref={mate} className={`mate${partner.self.down ? ' down' : ''}`} />}</span></span>
      <svg ref={you} className="you" viewBox="0 0 18 20"><path d="M9 1L17 19L9 15L1 19Z" /></svg>
      <kbd>{tag}</kbd>
    </button>
  );
}
