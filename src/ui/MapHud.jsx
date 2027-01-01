// The screens that pause the game: the map (M, with the map picker) and the settings (Esc).
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { controls } from '../game/input.js';
import { game } from '../game/state.js';
import { MAP, MAPS } from '../level/maps/index.js';
import { HALF } from '../level/maps/builder.js';
import { combat } from '../game/combat.js';
import { dads } from '../game/dads.js';
import { world } from '../game/world.js';
import { Settings } from './Settings.jsx';
import { WAVES } from '../game/waves.js';
import { Crate, MapMarks, mapPicture } from './hud/MapMarks.jsx';
import { gates, rewards } from '../game/gates.js';
import { changeDadLink } from './DadSelect.jsx';

// Survive the wave at the Art Gallery: true puts it on this screen. Keep false until its test round has passed.
const WAVE_MODE_OPEN = true;
// The bigger Trout Lake, a test beside the normal one (not one of the levels): false takes it off this screen.
const BIG_TROUT_LAKE_OPEN = true;
const BIG_ID = 'trout-lake-big';

const link = (id) => {
  const p = new URLSearchParams(window.location.search);
  if (id) p.set('map', id); else p.delete('map');
  p.delete('at');
  return `?${p}`;
};

// The map is rotated by 45 degrees to match the directions on screen.
const turn = (x, z) => [(x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2];

export function Plan({ map, player, partner, van, job }) {
  const R = HALF * Math.SQRT2 + 4;
  const k = HALF / 70; // a bigger map has fewer pixels to the metre: its names and marks grow to match
  // the bigger map has no painted picture, so its trees are drawn as trees and not as buildings
  const leafy = (p) => HALF > 70 && /^(pine|broadleaf|cedars)$/.test(p.name);
  const picture = mapPicture(map);
  const rect = (r, fill, key, extra) => <rect key={key} x={r.x - r.w / 2} y={r.z - r.d / 2} width={r.w} height={r.d} fill={fill} {...extra} />;
  const flat = (r, fill, key) => (r.rx ? <ellipse key={key} cx={r.x} cy={r.z} rx={r.rx} ry={r.rz} fill={fill} /> : rect(r, fill, key));
  return (
    <svg viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} style={k === 1 ? undefined : { '--k': k }}>
      <defs>
        <pattern id="narrow" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1.1" height="2.4" fill="#ff4d35" opacity="0.75" />
        </pattern>
        <clipPath id="board"><rect x={-HALF} y={-HALF} width={2 * HALF} height={2 * HALF} /></clipPath>
      </defs>
      <g transform="rotate(45)" clipPath="url(#board)">
        <rect x={-HALF} y={-HALF} width={2 * HALF} height={2 * HALF} fill={map.ground} />
        {picture || map.flats.map((f, i) => flat(f, f.color, `f${i}`))}
        {!picture && map.waters.map((w, i) => flat(w, '#4a92c0', `w${i}`))}
        {!picture && map.trees.map((t, i) => <circle key={`t${i}`} cx={t.x} cy={t.z} r={1.4 * t.size} fill="#2f5c36" />)}
        {map.passages.map((p, i) => rect(p, 'url(#narrow)', `n${i}`))}
        {!picture && map.boxes.filter((b) => b.y === 0).map((b, i) => rect(b, '#2b2f38', `b${i}`))}
        {!picture && map.shapes.filter((s) => s.args[0] > 5).map((s, i) => <circle key={`s${i}`} cx={s.x} cy={s.z} r={s.args[0]} fill="#e9ecf1" />)}
        {!picture && map.props.filter(leafy).map((p, i) => <circle key={`l${i}`} cx={p.cx} cy={p.cz} r={1.4 * p.scale} fill="#2f5c36" />)}
        {!picture && map.props.filter((p) => p.blocks && !leafy(p) && Math.max(p.w, p.d) >= 3).map((p, i) => (p.r
          ? <circle key={`p${i}`} cx={p.x} cy={p.z} r={p.r} fill="#e9ecf1" />
          : rect({ x: p.cx, z: p.cz, w: p.w, d: p.d }, '#3d4450', `p${i}`)))}
        {map.zones.map((z) => <circle key={z.id} cx={z.x} cy={z.z} r={z.r * k} fill={z.kind === 'tight' ? '#ff6a4d' : '#ffd04a'} opacity="0.85" stroke="#fff" strokeWidth={0.8 * k} />)}
      </g>
      <g transform="rotate(45)">
        {map.paths.map((p, i) => <polyline key={i} points={p.points.map((q) => q.join(',')).join(' ')} fill="none" stroke="#fff" strokeWidth={1.3 * k} strokeDasharray={`${3 * k} ${2 * k}`} strokeLinejoin="round" />)}
        {map.raids.map((r, i) => (
          <g key={`r${i}`} transform={`translate(${r.x} ${r.z}) rotate(${(Math.atan2(r.dz, r.dx) * 180) / Math.PI})${k === 1 ? '' : ` scale(${k})`}`}>
            <path d="M-6 -1.4H0V-4L7 0L0 4V1.4H-6Z" fill="#ff3b2f" stroke="#fff" strokeWidth="0.5" />
          </g>
        ))}
      </g>
      {map.gangs.map((g) => { const [x, y] = turn(g.x, g.z); return <g key={`g${g.x},${g.z}`}><path d={`M${x} ${y - 3.6 * k}l${3.6 * k} ${3.6 * k}l${-3.6 * k} ${3.6 * k}l${-3.6 * k} ${-3.6 * k}z`} fill="#8f1a12" stroke="#fff" strokeWidth={0.6 * k} /><text x={x} y={y + 1.4 * k} className="plan-num">G</text></g>; })}
      {map === MAP && <MapMarks turn={turn} size={k} />}
      {map.landmarks.filter((l) => !map.zones.some((z) => Math.hypot(z.x - l.x, z.z - l.z) < 18)).map((l) => { const [x, y] = turn(l.x, l.z); return <text key={l.name} x={x} y={y} className="plan-place">{l.name}</text>; })}
      {map.zones.map((z, i) => {
        const [x, y] = turn(z.x, z.z);
        return (
          <g key={z.id}>
            <text x={x} y={y + 1.7 * k} className="plan-num">{z.final ? '★' : i + 1}</text>
            <text x={x} y={y + (z.r + 4.5) * k} className="plan-zone">{z.name}</text>
          </g>
        );
      })}
      {[[van, '#ffc53d'], [job, '#6fe3ff']].map(([spot, color]) => {
        if (!spot) return null;
        const [x, y] = turn(spot.x, spot.z);
        return <g key={color}><rect x={x - 3.4 * k} y={y - 2.2 * k} width={6.8 * k} height={4.4 * k} rx={k} fill={color} stroke="#160b08" strokeWidth={0.8 * k} /><text x={x} y={y + 7 * k} className="plan-zone">{spot.name}</text></g>;
      })}
      {partner && (() => { const [x, y] = turn(partner.body.position.x, partner.body.position.z); return <circle cx={x} cy={y} r={2.1 * k} fill={partner.self.down ? '#ff4a26' : '#fff3df'} stroke="#160b08" strokeWidth={0.8 * k} />; })()}
      {player && (() => { const [x, y] = turn(player.x, player.z); return <circle cx={x} cy={y} r={2.4 * k} fill="#4fd6ff" stroke="#062030" strokeWidth={0.8 * k} />; })()}
    </svg>
  );
}

// The way into the wave mode, right under the map's name so that it is seen without scrolling. In a window where the
// text column starts below the fold (the map stacked above it), it is pinned to a top corner of the screen instead.
function WaveBill() {
  const box = useRef(null);
  const [pinned, setPinned] = useState(false);
  useLayoutEffect(() => {
    const fit = () => {
      const el = box.current, title = el.parentElement.querySelector('h2'), plan = el.closest('.plan');
      setPinned(title.getBoundingClientRect().bottom + plan.scrollTop + el.offsetHeight > window.innerHeight);
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return (
    <div ref={box} className={`wavebill${pinned ? ' pinned' : ''}`} onClick={(e) => e.stopPropagation()}>
      <h3>Survive the wave</h3>
      <p>Ten waves at the Art Gallery. Hold the barricades.</p>
      <a className={WAVES ? 'on' : ''} aria-current={WAVES ? 'page' : undefined} href={link('art-gallery')}>Art Gallery</a>
    </div>
  );
}

export function MapHud() {
  const [open, setOpen] = useState(() => (new URLSearchParams(window.location.search).has('plan') ? 'map' : null)); // 'map', 'settings' or null
  const [, tick] = useState(0);

  useEffect(() => {
    const key = (e) => { if (e.code === 'KeyM') setOpen((v) => (v === 'map' ? null : 'map')); if (e.code === 'Escape') setOpen((v) => (v ? null : 'settings')); };
    const show = () => setOpen('map'); // the minimap was clicked
    const settings = () => setOpen('settings'); // the cog was clicked
    window.addEventListener('keydown', key);
    window.addEventListener('dad:map', show);
    window.addEventListener('dad:settings', settings);
    const timer = setInterval(() => tick((n) => n + 1), 100);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('dad:map', show); window.removeEventListener('dad:settings', settings); clearInterval(timer); };
  }, []);

  useEffect(() => { game.paused = !!open; }, [open]);

  const shown = MAPS.filter((m) => !m.unlisted || m === MAP);
  const big = BIG_TROUT_LAKE_OPEN || MAP?.id === BIG_ID; // on that map the entry stays, marked current
  // `test`: with the entry for the bigger Trout Lake beside the normal one (the map screen only)
  const places = (test) => (
    <>
      {shown.map((m) => (
        <Fragment key={m.id}>
          <a className={MAP === m ? 'on' : ''} href={link(m.id)}>{m.name}</a>
          {test && big && m.id === 'trout-lake' && (
            <a className={`biglake${MAP?.id === BIG_ID ? ' on' : ''}`} aria-current={MAP?.id === BIG_ID ? 'page' : undefined} href={link(BIG_ID)}>Trout Lake, big version <i>Test</i></a>
          )}
        </Fragment>
      ))}
      {/* the first test area gives up its link once the Gastown map is in the list */}
      {!shown.some((m) => m.id === 'gastown') && <a className={MAP ? '' : 'on'} href={link(null)}>Gastown</a>}
    </>
  );

  return (
    <>
      {!MAP && <nav className="places">{places(false)}</nav>}
      {open === 'settings' && <Settings onClose={() => setOpen(null)} onMap={MAP && (() => setOpen('map'))} />}
      {MAP && open === 'map' && (
        <div className="plan" onClick={() => setOpen(null)}>
          <Plan map={MAP} player={game.player.position} partner={dads[1]} van={combat.escape} job={world.job} />
          <aside>
            <h2 className="gold-text">{MAP.name}</h2>
            {(WAVE_MODE_OPEN || WAVES) && <WaveBill />}
            {WAVES && <p>Survive ten waves. Dinos come up the marked streets and break the barricades. Between waves, stand beside a damaged one to repair it. The run is lost when both dads are down.</p>}
            {WAVES && <p>Barricades on the map: gold whole, orange damaged, red outline down.</p>}
            {!WAVES && <ol>
              {MAP.zones.map((z) => (
                <li key={z.id}><b className={z.kind}>{z.name}</b> {z.kind === 'tight' ? '(tight spot)' : '(open plaza)'}: {z.note}</li>
              ))}
            </ol>}
            {!WAVES && <p><span className="key plaza" /> plaza flag <span className="key tight" /> tight-spot flag <span className="key hatch" /> narrow passage</p>}
            {MAP.paths.length > 0 && <p>Dashed white line: route · <b className="tight">G</b>: gang waiting on the road · <b className="tight">red arrow</b>: wave direction</p>}
            {(gates.length > 0 || rewards.length > 0) && (
              <p>
                {gates.length > 0 && <><span className="key gate" /> barricade, most open when a flag goes up </>}
                {rewards.length > 0 && <><svg className="key" viewBox="-4 -4 8 8"><Crate /></svg> stash, red while guarded</>}
              </p>
            )}
            <div className="places" onClick={(e) => e.stopPropagation()}>{places(true)}</div>
            <p><a className="change-dad" href={changeDadLink()}>Change dad</a> · {controls.device === 'pad' ? 'View or Start' : 'M or Esc'} closes the map</p>
            <p><small>Icons by Lorc and Delapouite, game-icons.net, CC BY 3.0</small></p>
          </aside>
        </div>
      )}
    </>
  );
}
