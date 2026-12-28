// The speech bubble over whoever is talking. It keeps clear of the marks of coming attacks and of the panels;
// a speaker outside the screen, or without a free place, is heard in the box at the bottom instead.
import { useLayoutEffect, useRef } from 'react';
import { combat } from '../../game/combat.js';
import { dads } from '../../game/dads.js';
import { game } from '../../game/state.js';
import { follow, pixels } from './screen.js';

const PANELS = '.goal, .mini, .cog, .partner, .health, .skills, .gears, .top > *, .radio';
const HEAD = 2.5, BOSS_HEAD = 5; // metres: where the tail points
const TAIL = 14; // pixels
const STEP = 1.2; // metres between the points that stand for an attack mark
const JOKE = 2.8; // seconds a Dad Joke is shown

/** The newest Dad Joke of the two; it is only shown while nobody is talking. */
export function newestJoke() {
  const dad = dads.filter((d) => d.self.joke && game.time - d.self.jokeAt < JOKE).sort((a, b) => b.self.jokeAt - a.self.jokeAt)[0];
  return dad ? { speaker: dad.name, text: `“${dad.self.joke}”`, joke: true } : null;
}

const head = (name) => {
  const dad = dads.find((d) => d.name === name);
  if (dad) return [dad.body.position.x, dad.self.down ? 1.2 : HEAD, dad.body.position.z];
  return combat.boss?.active ? [combat.boss.x, BOSS_HEAD, combat.boss.z] : null;
};

/** Points spread over every attack mark on the ground, in pixels. */
function marks() {
  const points = [];
  for (const w of combat.warnings) {
    if (w.r) {
      points.push(pixels(w.x, 0, w.z));
      const rings = Math.ceil(w.r / STEP);
      for (let ring = 1; ring <= rings; ring++) for (let i = 0; i < ring * 6; i++) {
        const r = (w.r * ring) / rings, a = (i * Math.PI) / (ring * 3);
        points.push(pixels(w.x + Math.sin(a) * r, 0, w.z + Math.cos(a) * r));
      }
    } else {
      const s = Math.sin(w.angle), c = Math.cos(w.angle);
      for (let d = 0; d <= w.len; d++) for (const o of [-w.width, 0, w.width]) points.push(pixels(w.x + s * d + c * o, 0, w.z + c * d - s * o));
    }
  }
  return points;
}

/** Is an attack mark under this part of the screen? */
const marked = (box, points) => points.some(([x, y]) => x > box.left - 8 && x < box.right + 8 && y > box.top - 8 && y < box.bottom + 8);
export const coversMark = (el) => { follow(); return marked(el.getBoundingClientRect(), marks()); };

// steps from the place right over the head, in bubble widths and heights
const PLACES = [[0, 0], [-0.35, 0], [0.35, 0], [0, -0.9], [-0.35, -0.9], [0.35, -0.9], [0, -1.8], [0, -2.7]];

export function Bubble({ line, onLost }) {
  const ref = useRef(), lost = useRef(onLost);
  lost.current = onLost;
  useLayoutEffect(() => {
    const el = ref.current, { width: w, height: h } = el.getBoundingClientRect();
    let raf, place = null, checked = 0;
    const box = (x, y, [dx, dy]) => {
      const left = Math.max(8, Math.min(window.innerWidth - w - 8, x - w / 2 + dx * w)), top = y - h - TAIL + dy * h;
      return { left, top, right: left + w, bottom: top + h };
    };
    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      const at = head(line.speaker);
      follow();
      const [x, y] = at ? pixels(...at) : [-1, -1];
      const seen = x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight;
      if (now - checked > 100 || !checked) { // keep the place for as long as it is free
        checked = now;
        const points = marks(), panels = [...document.querySelectorAll(PANELS)].map((p) => p.getBoundingClientRect()).filter((r) => r.width);
        const free = (p) => {
          const b = box(x, y, p);
          return b.top > 8 && !marked(b, points) && !panels.some((r) => b.left < r.right && r.left < b.right && b.top < r.bottom && r.top < b.bottom);
        };
        place = !seen ? null : place && free(place) ? place : PLACES.find(free) ?? null;
        lost.current(!place);
      }
      el.style.opacity = place ? 1 : 0;
      if (!place) return;
      const b = box(x, y, place);
      el.style.transform = `translate(${b.left}px, ${b.top}px)`;
      el.style.setProperty('--tail', `${Math.max(24, Math.min(w - 24, x - b.left))}px`);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [line.speaker, line.text]);
  return <div className={`bubble${line.joke ? ' joke' : ''}`} ref={ref}><b>{line.speaker}</b>{line.text}</div>;
}
