// The bosses' attacks on the ground (rules in game/bosses.js). Red means get out; the one circle the dads go INTO
// ('together') is pale cyan with arrows pointing inwards. What stays on the floor looks like what it is: Linda's
// towels and rope line, Kevin's coffee.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { game } from '../game/state.js';
import { combat } from '../game/combat.js';
import { MOVE } from '../game/bosses.js';
import { dads } from '../game/dads.js';
import { settings } from '../game/settings.js';

const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const KIND = { circle: 0, lane: 1, apart: 2, together: 3, towel: 4, rope: 5, coffee: 6 };
const WARNINGS = 20, FLASHES = 12, FLASH = 0.45;

const vertex = 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const common = /* glsl */ `
  varying vec2 p; uniform float kind, t, k; uniform vec2 size;
  float soft(float d) { float w = max(fwidth(d), 0.001); return smoothstep(w, -w, d); } // 1 inside (d < 0)
  vec3 col; float a;
  void paint(vec3 c, float alpha) { col = mix(col, c, alpha / max(a + alpha * (1.0 - a), 0.001)); a = a + alpha * (1.0 - a); }
`;

// Everything is measured in metres: m from the middle, edge in from the rim.
const warning = () => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { kind: { value: 0 }, t: { value: 0 }, k: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }, both: { value: 0 } },
  vertexShader: vertex,
  fragmentShader: `${common}
    uniform float both;
    void main() {
      col = vec3(0.0); a = 0.0;
      vec2 m = p * size;
      bool long_ = kind > 0.5 && kind < 1.5 || kind > 4.5 && kind < 5.5;
      float q = length(p), r = size.x, turn = fract(atan(p.x, p.y) / 6.28318), d = q * r;
      float edge = long_ ? min(size.x - abs(m.x), size.y - abs(m.y)) : (1.0 - q) * r;
      if (edge < 0.0) discard;
      vec3 red = vec3(1.7, 0.14, 0.05), hot = vec3(2.2, 1.5, 1.1), ink = vec3(0.02, 0.008, 0.006);
      float late = smoothstep(0.78, 0.86, k) * step(0.5, fract(k * 14.0)); // blinks just before it lands

      if (kind < 0.5) { // a blow: fills from the middle, teeth on the rim
        paint(red, 0.16 + 0.26 * step(q, k));
        paint(hot, soft(abs(d - k * r) - 0.06) * 0.7);
        float teeth = floor(6.28318 * r / 0.9), tip = 1.0 - abs(fract(turn * teeth) - 0.5) * 2.0;
        paint(red, soft(edge - 0.16 - 0.55 * tip) * 0.85);
        paint(ink, soft(abs(edge - 0.02) - 0.05) * 0.8);
        paint(mix(red, hot, late), soft(abs(edge - 0.14) - 0.08));
      } else if (kind < 1.5) { // a charge or a line about to be strung: arrows run along it
        float along = p.y * 0.5 + 0.5;
        paint(red, 0.14 + 0.26 * step(along, k));
        float arrow = fract((m.y - abs(m.x) * 0.9) * 0.55 - t * 2.2);
        paint(red * 1.2, soft(abs(arrow - 0.5) - 0.17) * 0.45);
        paint(ink, soft(edge - 0.05) * 0.8);
        paint(mix(red, hot, late), soft(abs(edge - 0.15) - 0.08));
      } else if (kind < 2.5) { // split up: arrows leaving in every direction
        paint(red, 0.12 + 0.22 * step(q, k));
        float side = (fract(turn * 6.0) - 0.5) * 6.28318 / 6.0 * d; // metres off the arrow's middle line
        float go = fract((d + abs(side) * 1.1) / 1.5 - t * 1.6);
        paint(mix(red, hot, 0.5), soft(abs(go - 0.5) - 0.15) * soft(abs(side) - 0.55) * step(0.3 * r, d) * soft(d - 0.9 * r));
        paint(ink, soft(edge - 0.06) * 0.8);
        float dash = step(0.35, fract(turn * 18.0 + t * 0.6));
        paint(mix(red, hot, late), soft(abs(edge - 0.2) - 0.1) * dash);
      } else if (kind < 3.5) { // stand together: nothing red, everything points in
        vec3 cyan = vec3(0.35, 1.35, 1.6), white = vec3(1.5, 1.8, 1.9);
        paint(vec3(0.05, 0.45, 0.62), 0.3 + 0.12 * both);
        float side = (fract(turn * 6.0) - 0.5) * 6.28318 / 6.0 * d;
        float go = fract((d - abs(side) * 1.1) / 1.2 + t * 1.5);
        paint(cyan, soft(abs(go - 0.5) - 0.15) * soft(abs(side) - 0.45) * step(0.28 * r, d) * soft(d - 0.82 * r));
        paint(ink, soft(edge - 0.42) * 0.65);
        float dash = max(step(0.3, fract(turn * 12.0 - t * 0.5)), step(0.99, both)); // closes when both are in
        paint(cyan, soft(abs(edge - 0.2) - 0.14) * dash);
        float ring = r * (1.0 - k) + 0.25; // closes in on the middle as the time runs out
        paint(ink, soft(abs(d - ring) - 0.17) * 0.6);
        paint(white, soft(abs(d - ring) - 0.09));
        paint(white, soft(d - 0.22) * 0.9);
      } else if (kind < 4.5) { // a towel left on the floor
        float wave = sin(m.x * 5.0 + m.y * 1.3) * sin(m.y * 4.0) * 0.5;
        vec2 cloth = vec2(m.x * 0.8 + m.y * 0.6, m.y * 0.8 - m.x * 0.6);
        float stripe = max(soft(abs(abs(cloth.x) - r * 0.38) - 0.17), soft(abs(cloth.x) - 0.08));
        vec3 terry = mix(vec3(0.62, 0.6, 0.55), vec3(0.85, 0.08, 0.1), stripe) * (0.85 + 0.3 * wave) * (0.9 + 0.1 * sin(cloth.y * 28.0));
        paint(terry, soft(max(abs(cloth.x), abs(cloth.y)) - r * 0.68 - 0.04 * sin(cloth.x * 30.0)) * 0.9);
        paint(red, 0.14);
        paint(ink, soft(edge - 0.05) * 0.8);
        paint(red, soft(abs(edge - 0.14) - 0.07) * (0.75 + 0.25 * sin(t * 7.0)));
      } else if (kind < 5.5) { // the velvet rope
        paint(red, 0.14);
        float x = m.x, twist = sin(m.y * 5.0 - x * 9.0);
        paint(ink, soft(abs(x) - 0.3) * 0.75);
        paint(vec3(1.3, 0.05, 0.1) * (0.75 + 0.45 * twist), soft(abs(x) - 0.22));
        float post = abs(mod(m.y + 1.6, 3.2) - 1.6);
        float knob = length(vec2(x, post));
        paint(ink, soft(knob - 0.42) * 0.85);
        paint(vec3(1.7, 1.15, 0.3), soft(knob - 0.3));
        paint(red, soft(abs(edge - 0.1) - 0.07) * (0.7 + 0.3 * sin(t * 7.0 + m.y)));
      } else { // spilt coffee, still steaming
        float w = atan(p.x, p.y);
        float blob = d - r * (0.86 + 0.07 * sin(w * 3.0 + size.x) + 0.05 * sin(w * 7.0 + t * 0.7));
        vec3 brew = mix(vec3(0.2, 0.085, 0.025), vec3(0.62, 0.38, 0.17), 0.5 + 0.5 * sin(d * 6.0 - t * 2.0 + sin(w * 4.0)));
        paint(brew, soft(blob) * 0.93);
        paint(vec3(1.5, 1.05, 0.6), soft(abs(blob + 0.12) - 0.045)); // the froth at the edge
        float steam = sin(m.x * 4.0 + sin(m.y * 3.0 - t * 2.4) * 1.8) * sin(m.y * 3.0 - t * 1.7);
        paint(vec3(1.1, 1.05, 1.0), smoothstep(0.45, 0.95, steam) * soft(blob + 0.3) * 0.5);
        paint(ink, soft(edge - 0.05) * 0.7);
        paint(red, soft(abs(edge - 0.12) - 0.07) * (0.7 + 0.3 * sin(t * 7.0)));
      }
      gl_FragColor = vec4(col, a);
    }`,
});

// The moment it lands: a white-hot flash in the shape of the mark, and a shock ring running out of a circle.
const flash = () => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { kind: { value: 0 }, t: { value: 0 }, k: { value: 0 }, size: { value: new THREE.Vector2(1, 1) }, color: { value: new THREE.Color() }, fade: { value: 1 } },
  vertexShader: vertex,
  fragmentShader: `${common}
    uniform vec3 color; uniform float fade;
    void main() {
      col = vec3(0.0); a = 0.0;
      float out_ = 1.0 - (1.0 - k) * (1.0 - k), left = 1.0 - k;
      if (kind < 0.5) { // drawn 1.3 times as large as the mark
        float d = length(p) * 1.3, w = atan(p.x, p.y);
        if (length(p) > 1.0) discard;
        paint(color, soft((d - 1.0) * size.x) * left * left * 0.75);
        float ring = 0.55 + 0.7 * out_;
        paint(vec3(2.4, 1.9, 1.4), soft(abs(d - ring) * size.x - 0.22 * left) * left);
        float spoke = smoothstep(0.82, 1.0, sin(w * 13.0 + sin(w * 5.0) * 2.0));
        paint(color, spoke * soft(abs(d - ring * 0.9) - 0.16) * left);
      } else {
        float edge = min((1.0 - abs(p.x)) * size.x, (1.0 - abs(p.y)) * size.y);
        paint(color, left * left * 0.75);
        paint(vec3(2.4, 1.9, 1.4), soft(edge - 0.3 * left) * left);
      }
      gl_FragColor = vec4(col, a * fade);
    }`,
});

// The roar between two phases: pale rings and cracks running out from him. It hurts nobody, so it is not red.
const roar = () => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { kind: { value: 0 }, t: { value: 0 }, k: { value: 0 }, size: { value: new THREE.Vector2(9, 9) }, fade: { value: 1 } },
  vertexShader: vertex,
  fragmentShader: `${common}
    uniform float fade;
    void main() {
      col = vec3(0.0); a = 0.0;
      float q = length(p), w = atan(p.x, p.y);
      if (q > 1.0) discard;
      vec3 bone = vec3(1.7, 1.5, 1.15);
      for (int i = 0; i < 3; i++) {
        float f = fract(k * 2.0 - float(i) / 3.0);
        if (k * 2.0 < float(i) / 3.0) continue;
        paint(bone, soft(abs(q - f) * size.x - 0.2 * (1.0 - f)) * (1.0 - f));
      }
      float crack = smoothstep(0.93, 1.0, sin(w * 11.0 + sin(q * 23.0 + w * 3.0) * 0.7));
      paint(bone, crack * soft(q - min(1.0, k * 1.6)) * step(0.12, q) * (1.0 - q) * 0.9);
      gl_FragColor = vec4(col, a * (1.0 - k * k) * fade);
    }`,
});

/** Which look a warning has: before it lands, and afterwards if it stays on the floor. */
function look(w, strike) {
  if (w.kind) return w.kind;
  if (strike?.tick && game.time >= w.at) return w.len ? 'rope' : strike.type === 'kevin' ? 'coffee' : 'towel';
  return w.len ? 'lane' : 'circle';
}

function shape(mesh, x, z, r, len, angle, width, y, grow = 1) {
  const u = mesh.material.uniforms;
  if (len) {
    mesh.position.set(x + Math.sin(angle) * len * 0.5, y, z + Math.cos(angle) * len * 0.5);
    mesh.rotation.y = angle;
    mesh.scale.set(width, 1, len / 2);
    u.size.value.set(width, len / 2);
  } else {
    mesh.position.set(x, y, z);
    mesh.rotation.y = 0;
    mesh.scale.setScalar(r * grow);
    u.size.value.set(r, r);
  }
}

export function BossMarks() {
  const marks = useRef([]), flashes = useRef([]), shout = useRef();
  const materials = useMemo(() => ({ marks: Array.from({ length: WARNINGS }, warning), flashes: Array.from({ length: FLASHES }, flash), roar: roar() }), []);
  const state = useRef({ coming: new Set(), landed: [], last: 0 });

  useFrame(() => {
    const now = game.time, s = state.current;
    if (now < s.last) { s.coming.clear(); s.landed.length = 0; } // a new run
    s.last = now;
    const strikes = new Map(combat.strikes?.map((x) => [x.w, x]));
    let n = 0;
    for (const w of combat.warnings) {
      if (!w.boss || n >= WARNINGS) continue;
      if (now < w.at && strikes.has(w)) s.coming.add(w);
      const kind = look(w, strikes.get(w));
      const mesh = marks.current[n++];
      const lasting = kind === 'towel' || kind === 'rope' || kind === 'coffee';
      mesh.visible = true;
      mesh.renderOrder = lasting ? 1 : 2;
      shape(mesh, w.x, w.z, w.r, w.len, w.angle, w.width, lasting ? 0.32 : 0.34);
      const u = mesh.material.uniforms;
      u.kind.value = KIND[kind];
      u.t.value = now;
      u.k.value = Math.min(1, (now - w.from) / w.full);
      if (kind === 'together') u.both.value = dads.filter((d) => !d.self.down && Math.hypot(d.body.position.x - w.x, d.body.position.z - w.z) < w.r + 0.25).length / 2;
    }
    for (let i = n; i < WARNINGS; i++) marks.current[i].visible = false;

    // what has just landed (a warning taken back before its time, as at a new phase, gives no flash)
    for (const w of s.coming) {
      if (now >= w.at) { s.coming.delete(w); s.landed.push({ x: w.x, z: w.z, r: w.r, len: w.len, angle: w.angle, width: w.width, kind: w.kind, at: w.at }); } else if (!combat.warnings.includes(w)) s.coming.delete(w);
    }
    s.landed = s.landed.filter((l) => now - l.at < FLASH);
    flashes.current.forEach((mesh, i) => {
      const l = s.landed[i];
      mesh.visible = !!l;
      if (!l) return;
      shape(mesh, l.x, l.z, l.r, l.len, l.angle, l.width, 0.36, 1.3);
      const u = mesh.material.uniforms;
      u.kind.value = l.len ? 1 : 0;
      u.k.value = (now - l.at) / FLASH;
      u.fade.value = settings.effects;
      if (l.kind === 'together') u.color.value.setRGB(0.4, 1.6, 1.9); else u.color.value.setRGB(2.2, 0.7, 0.1);
    });

    const boss = combat.boss;
    const shouting = !!boss?.active && boss.state === 'roar';
    shout.current.visible = shouting;
    if (shouting) {
      shout.current.position.set(boss.x, 0.37, boss.z);
      const u = shout.current.material.uniforms;
      u.k.value = Math.min(1, boss.t / MOVE.roar);
      u.fade.value = 0.5 + 0.5 * settings.effects;
    }
  }, -8.2);

  return (
    <>
      {materials.marks.map((m, i) => <mesh key={i} ref={(r) => { marks.current[i] = r; }} geometry={flat} material={m} frustumCulled={false} visible={false} />)}
      {materials.flashes.map((m, i) => <mesh key={i} ref={(r) => { flashes.current[i] = r; }} geometry={flat} material={m} frustumCulled={false} renderOrder={3} visible={false} />)}
      <mesh ref={shout} geometry={flat} material={materials.roar} scale={9} frustumCulled={false} renderOrder={3} visible={false} />
    </>
  );
}
