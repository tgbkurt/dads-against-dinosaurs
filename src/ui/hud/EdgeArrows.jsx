// Arrows at the edge of the screen: red for dinosaurs coming from outside it, gold for the next flag
// or the minivan, blue for a side job, and the second dad with his face. A surge gets big arrows on the sides it comes
// from; a pack still waiting nearby only a small quiet one. When he is down, he is marked on the screen too.
import { WAVES } from '../../game/waves.js';
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { game } from '../../game/state.js';
import { combat, enemies } from '../../game/combat.js';
import { face } from './faces.js';
import { follow, pitch, pixels, project, yaw } from './screen.js';

const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), down = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
const v = new THREE.Vector3();
const FAR = 45; // dinosaurs further away than this are not announced
const PACK_FAR = 34, PACKS = 2; // waiting packs: only the nearest ones
const LINGER = 2.5; // seconds the surge arrows stay after the surge has arrived

/** Angle on screen of a direction on the map; the camera never turns. */
const heading = (x, z) => { v.set(x, 0, z); return Math.atan2(v.dot(down) * Math.sin(pitch), v.dot(right)); };
const near = (a, list, by) => list.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < by);

/** Angle on screen from the dad to a ground point, or null while the point is on screen. */
function outside(x, z, margin) {
  const p = project(x, 0, z);
  if (p.z < 1 && Math.abs(p.x) < margin && Math.abs(p.y) < margin) return null;
  return heading(x - game.player.position.x, z - game.player.position.z);
}

// An arrow's width changes only with what is written on it and with the window, so it is measured once for each:
// reading offsetWidth makes the browser lay the page out again, for every arrow in every frame.
const widths = new Map();
document.fonts?.ready.then(() => widths.clear()); // measured before the letters arrived
function widthOf(el, w, h) {
  const key = `${el.className}|${el.textContent}|${w}x${h}`;
  let wide = widths.get(key);
  if (wide === undefined) { wide = el.offsetWidth; if (wide) widths.set(key, wide); }
  return wide;
}
/** Writes on an arrow only when it says something new. */
const label = (el, text) => { if (el.lastChild.textContent !== String(text)) el.lastChild.textContent = text; };

/** Moves a surge or wave arrow sideways off the how-to-move text near the bottom, and up off the health panel. */
function clearOfPanels(el, angle) {
  const a = el.getBoundingClientRect();
  let x = a.left, y = a.top + a.height / 2;
  const hint = document.querySelector('.hint:not(.gone)');
  if (hint) {
    const text = document.createRange();
    text.selectNodeContents(hint); // the words, not the wider box around them
    const t = text.getBoundingClientRect();
    if (a.right >= t.left && a.left <= t.right && a.bottom >= t.top && a.top <= t.bottom) {
      x = Math.cos(angle) < 0 ? Math.max(8, t.left - a.width - 10) : Math.min(window.innerWidth - a.width - 8, t.right + 10);
    }
  }
  const h = document.querySelector('.hud.health')?.getBoundingClientRect();
  if (h && x < h.right && x + a.width > h.left && a.bottom > h.top) y = h.top - a.height / 2 - 4;
  if (x !== a.left || y !== a.top + a.height / 2) el.style.transform = `translate(${x}px, ${y}px) translateY(-50%)`;
}

// Where a ray from the middle leaves the free part of the screen (panels sit in the corners).
function place(el, angle, w, h) {
  const phone = w < 700 && h > w, short = h < 460;
  el.style.display = 'flex';
  const left = 26, side = widthOf(el, w, h) + (phone ? 74 : 14), // the label stays inside; phones have the weapons on this side
    top = phone ? 215 : short ? 100 : 170, bottom = phone ? 260 : short ? 100 : 170;
  const c = Math.cos(angle), s = Math.sin(angle), cx = w / 2, cy = h / 2;
  const t = Math.min(c > 0 ? (w - side - cx) / c : c < 0 ? (left - cx) / c : Infinity, s > 0 ? (h - bottom - cy) / s : s < 0 ? (Math.min(top, cy - 40) - cy) / s : Infinity);
  el.style.transform = `translate(${cx + c * t}px, ${cy + s * t}px) translateY(-50%)`;
  el.firstChild.style.transform = `rotate(${angle}rad)`;
}

const Arrow = <svg viewBox="0 0 30 30"><path d="M4 3L27 15L4 27L9 15Z" /></svg>;
const Chevrons = <svg viewBox="0 0 30 30"><path d="M1 3H11L22 15L11 27H1L11 15ZM13 3H20L30 15L20 27H13L23 15Z" /></svg>;

export function EdgeArrows({ target, job, partner }) {
  const dinos = useRef([]), surges = useRef([]), packs = useRef([]), flag = useRef(), side = useRef(), mate = useRef(), goals = useRef();
  goals.current = [[flag, target], [side, job], [mate, partner?.body.position]];
  useLayoutEffect(() => {
    let raf;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const w = window.innerWidth, h = window.innerHeight;
      follow();
      const { x: px, z: pz } = game.player.position;

      const { surge } = combat;
      const coming = surge && game.time < surge.at + LINGER && (surge.overtime || !game.flags[surge.zone]?.raised) ? surge.sides.map((q) => heading(q.x, q.z)) : [];
      surges.current.forEach((el, i) => {
        if (i < coming.length) { place(el, coming[i], w, h); clearOfPanels(el, coming[i]); }
        else el.style.display = 'none';
      });

      const waiting = new Map(); // gang -> the middle of those still asleep
      for (const e of enemies) {
        if (!e.active || e.state !== 'wait' || e.gang === 'boss') continue;
        const g = waiting.get(e.gang) ?? waiting.set(e.gang, { n: 0, x: 0, z: 0 }).get(e.gang);
        g.n++; g.x += e.x; g.z += e.z;
      }
      const marked = [...coming];
      const found = [...waiting.values()].map((g) => ({ x: g.x / g.n, z: g.z / g.n })).map((g) => ({ ...g, d: Math.hypot(g.x - px, g.z - pz) }))
        .filter((g) => g.d < PACK_FAR).sort((a, b) => a.d - b.d);
      let used = 0;
      for (const g of found) {
        const a = outside(g.x, g.z, 1.02);
        if (a === null || used >= PACKS || near(a, marked, 0.35)) continue;
        marked.push(a);
        place(packs.current[used++], a, w, h);
      }
      for (let i = used; i < PACKS; i++) packs.current[i].style.display = 'none';

      const sides = [0, 1, 2, 3].map(() => ({ n: 0, x: 0, y: 0 })); // right, down, left, up
      for (const e of enemies) {
        if (!e.active || e.state === 'die' || e.state === 'wait' || Math.hypot(e.x - px, e.z - pz) > FAR) continue;
        const a = outside(e.x, e.z, 1.02);
        if (a === null) continue;
        const side = sides[(Math.round(a / (Math.PI / 2)) + 4) % 4];
        side.n++; side.x += Math.cos(a); side.y += Math.sin(a);
      }
      sides.forEach((side, i) => {
        const el = dinos.current[i];
        const a = Math.atan2(side.y, side.x);
        if (!side.n || near(a, coming, 0.5)) { el.style.display = 'none'; return; } // the surge arrow says it already
        label(el, side.n);
        place(el, a, w, h);
      });

      for (const [{ current: el }, z] of goals.current) {
        const a = z ? outside(z.x, z.z, 0.9) : null;
        if (a === null) { el.style.display = 'none'; continue; }
        label(el, `${Math.round(Math.hypot(z.x - px, z.z - pz))} m`);
        place(el, a, w, h);
      }
      if (partner?.self.down && mate.current.style.display === 'none') { // on the screen: point down at him
        const el = mate.current, [x, y] = pixels(partner.body.position.x, 2.6, partner.body.position.z);
        el.style.display = 'flex';
        label(el, 'Help!');
        el.style.transform = `translate(${x}px, ${y}px) translate(-18px, -100%)`;
        el.firstChild.style.transform = 'rotate(90deg)';
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [partner]);
  return (
    <>
      <div className={`edge mate${partner?.self.down ? ' down' : ''}`} ref={mate}>{Arrow}{partner && <img src={face(partner.name)} alt="" />}<span /></div>
      <div className="edge flag" ref={flag}>{Arrow}<span /></div>
      <div className="edge job" ref={side}>{Arrow}<span /></div>
      {[0, 1].map((i) => <div key={i} className="edge pack" ref={(el) => { packs.current[i] = el; }}>{Arrow}</div>)}
      {[0, 1, 2].map((i) => <div key={i} className="edge surge" ref={(el) => { surges.current[i] = el; }}>{Chevrons}<span>{WAVES ? 'Wave' : 'Surge'}</span></div>)}
      {[0, 1, 2, 3].map((i) => <div key={i} className="edge" ref={(el) => { dinos.current[i] = el; }}>{Arrow}<span /></div>)}
    </>
  );
}
