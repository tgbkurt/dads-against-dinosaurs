// Arrows at the edge of the screen: red for dinosaurs coming from outside it, gold for the next flag
// or the minivan, blue for a side job.
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { CAMERA } from '../../config.js';
import { game } from '../../game/state.js';
import { enemies } from '../../game/combat.js';

const pitch = THREE.MathUtils.degToRad(CAMERA.pitchDeg), yaw = THREE.MathUtils.degToRad(CAMERA.yawDeg);
const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 1, 400); // the game camera without its canvas
camera.rotation.set(-pitch, yaw, 0, 'YXZ');
const offset = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(CAMERA.distance);
const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), down = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
const v = new THREE.Vector3();
const FAR = 45; // dinosaurs further away than this are not announced

/** Angle on screen from the dad to a ground point, or null while the point is on screen. */
function outside(x, z, margin) {
  v.set(x, 0, z).project(camera);
  if (v.z < 1 && Math.abs(v.x) < margin && Math.abs(v.y) < margin) return null;
  v.set(x - game.player.position.x, 0, z - game.player.position.z);
  return Math.atan2(v.dot(down) * Math.sin(pitch), v.dot(right));
}

// Where a ray from the middle leaves the free part of the screen (panels sit in the corners).
function place(el, angle, w, h) {
  const phone = w < 700 && h > w, short = h < 460;
  el.style.display = 'flex';
  const left = 26, side = el.offsetWidth + (phone ? 74 : 14), // the label stays inside; phones have the weapons on this side
    top = phone ? 215 : short ? 100 : 170, bottom = phone ? 260 : short ? 100 : 170;
  const c = Math.cos(angle), s = Math.sin(angle), cx = w / 2, cy = h / 2;
  const t = Math.min(c > 0 ? (w - side - cx) / c : c < 0 ? (left - cx) / c : Infinity, s > 0 ? (h - bottom - cy) / s : s < 0 ? (Math.min(top, cy - 40) - cy) / s : Infinity);
  el.style.transform = `translate(${cx + c * t}px, ${cy + s * t}px) translateY(-50%)`;
  el.firstChild.style.transform = `rotate(${angle}rad)`;
}

const Arrow = <svg viewBox="0 0 30 30"><path d="M4 3L27 15L4 27L9 15Z" /></svg>;

export function EdgeArrows({ target, job }) {
  const dinos = useRef([]), flag = useRef(), side = useRef(), goals = useRef();
  goals.current = [[flag, target], [side, job]];
  useLayoutEffect(() => {
    let raf;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const w = window.innerWidth, h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      camera.position.copy(game.cameraFocus).add(offset);
      camera.updateMatrixWorld();
      const { x: px, z: pz } = game.player.position;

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
        if (!side.n) { el.style.display = 'none'; return; }
        place(el, Math.atan2(side.y, side.x), w, h);
        el.lastChild.textContent = side.n;
      });

      for (const [{ current: el }, z] of goals.current) {
        const a = z ? outside(z.x, z.z, 0.9) : null;
        if (a === null) { el.style.display = 'none'; continue; }
        el.lastChild.textContent = `${Math.round(Math.hypot(z.x - px, z.z - pz))} m`;
        place(el, a, w, h);
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <>
      <div className="edge flag" ref={flag}>{Arrow}<span /></div>
      <div className="edge job" ref={side}>{Arrow}<span /></div>
      {[0, 1, 2, 3].map((i) => <div key={i} className="edge" ref={(el) => { dinos.current[i] = el; }}>{Arrow}<span /></div>)}
    </>
  );
}
