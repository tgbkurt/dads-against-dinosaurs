// Round minimap that follows the dad. The drawing is made once; only its position changes.
import { memo, useLayoutEffect, useRef } from 'react';
import { game } from '../../game/state.js';
import { MAP } from '../../level/maps/index.js';
import { HALF } from '../../level/maps/builder.js';

const SIZE = 420; // px of the whole map drawing, same as .mini .disc svg in hud.css
const SCALE = SIZE / (2 * HALF * Math.SQRT2); // px per metre
const turn = (x, z) => [(x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2]; // same directions as on screen

const Drawing = memo(function Drawing({ raised }) {
  const R = HALF * Math.SQRT2;
  const done = raised.split(' ');
  const rect = (r, fill, key) => <rect key={key} x={r.x - r.w / 2} y={r.z - r.d / 2} width={r.w} height={r.d} fill={fill} />;
  const flat = (r, fill, key) => (r.rx ? <ellipse key={key} cx={r.x} cy={r.z} rx={r.rx} ry={r.rz} fill={fill} /> : rect(r, fill, key));
  return (
    <svg viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`}>
      <g transform="rotate(45)">
        <rect x={-HALF} y={-HALF} width={2 * HALF} height={2 * HALF} fill={MAP.ground} />
        {MAP.flats.map((f, i) => flat(f, f.color, `f${i}`))}
        {MAP.waters.map((w, i) => flat(w, '#4a92c0', `w${i}`))}
        {MAP.boxes.filter((b) => b.y === 0).map((b, i) => rect(b, '#2b2f38', `b${i}`))}
        {MAP.props.filter((p) => p.blocks && Math.max(p.w, p.d) >= 3).map((p, i) => rect({ x: p.cx, z: p.cz, w: p.w, d: p.d }, '#3d4450', `p${i}`))}
        {MAP.paths.map((p, i) => <polyline key={i} points={p.points.map((q) => q.join(',')).join(' ')} fill="none" stroke="#fff" strokeWidth="1.2" strokeDasharray="3 2.4" opacity="0.8" />)}
        {MAP.zones.map((z) => <circle key={z.id} cx={z.x} cy={z.z} r="5" fill={done.includes(z.id) ? '#ffc53d' : '#160b08'} stroke={z.final ? '#ff4a26' : '#ffc53d'} strokeWidth="1.8" />)}
      </g>
    </svg>
  );
});

export function MiniMap({ raised, onOpen }) {
  const board = useRef(), you = useRef();
  useLayoutEffect(() => {
    let raf;
    const follow = () => {
      raf = requestAnimationFrame(follow);
      const { position, heading } = game.player;
      const [x, y] = turn(position.x, position.z);
      board.current.style.transform = `translate(${-x * SCALE}px, ${-y * SCALE}px)`;
      const [dx, dy] = turn(Math.sin(heading), Math.cos(heading));
      you.current.style.transform = `rotate(${Math.atan2(dx, -dy)}rad)`;
    };
    follow();
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <button type="button" className="hud mini" aria-label="Open the map" onClick={(e) => { e.currentTarget.blur(); onOpen(); }}>
      <span className="disc"><span ref={board} style={{ position: 'absolute', inset: 0 }}><Drawing raised={raised} /></span></span>
      <svg ref={you} className="you" viewBox="0 0 18 20"><path d="M9 1L17 19L9 15L1 19Z" /></svg>
      <kbd>M</kbd>
    </button>
  );
}
