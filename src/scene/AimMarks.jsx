// Marks on the three dinosaurs that pay off when the player points at them (e.mark, set in game/combat.js).
// Each has its own shape and movement, so they can be told apart without colour:
// boom = a beating spiked star and a sunburst ring on the ground (who the blast will catch),
// calling = sound waves leaving the head around a circle that fills (and shatters when the call is cut off),
// open = gold chevrons hopping down onto him, draining with the time left.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { game } from '../game/state.js';
import { CHOICE, DINOS, enemies } from '../game/combat.js';
import { settings } from '../game/settings.js';
import { ELITE } from '../game/world.js';

const BOSS_TYPES = ['gary', 'linda', 'kevin', 'msrex', 'doug', 'spino', 'theri'];
const TYPES = ['bomber', 'caller', 'pachy', ...BOSS_TYPES];
const KIND = { boom: 0, calling: 1, open: 2, broken: 3 };
const BREAK = 0.5; // seconds the shattered call circle flies apart
const INK = 'vec3(0.02, 0.012, 0.008)';

/** How hard the bomber's heart beats right now, 0 to 1: two quick beats, then a rest. */
export const beat = (t) => { const p = (t * 1.5) % 1; return Math.max(Math.exp(-(((p - 0.08) / 0.07) ** 2)), 0.7 * Math.exp(-(((p - 0.32) / 0.08) ** 2))); };

const icon = () => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  depthTest: false, // a mark is never hidden by the crowd or a wall
  uniforms: { kind: { value: 0 }, t: { value: 0 }, k: { value: 0 }, hurt: { value: 0 }, fade: { value: 1 } },
  vertexShader: 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform float kind, t, k, hurt, fade; varying vec2 p;
    float soft(float d) { float w = fwidth(d); return smoothstep(w, -w, d); } // 1 inside (d < 0)
    void main() {
      vec3 col = ${INK}; float a = 0.0;
      float r = length(p), turn = fract(atan(p.x, p.y) / 6.28318);
      if (kind < 0.5) { // boom: an eight point star
        float spike = abs(fract(turn * 8.0 + t * 0.25) - 0.5) * 2.0;
        float d = r - mix(0.38, 0.92, spike * spike);
        a = soft(d - 0.1) * 0.9;
        vec3 fill = mix(vec3(1.7, 0.75, 0.05), vec3(1.7, 1.55, 0.9), soft(r - 0.24));
        col = mix(col, fill, soft(d));
      } else if (kind < 1.5) { // calling: waves to both sides, and the circle that fills
        float side = abs(atan(p.y, abs(p.x)));
        float wave = fract(r * 2.4 - t * 2.2);
        float arcs = soft(abs(wave - 0.5) - 0.17) * soft(side - 0.75) * soft(0.4 - r) * (1.0 - smoothstep(0.7, 1.0, r));
        float under = soft(abs(wave - 0.5) - 0.29) * soft(side - 0.85) * soft(0.38 - r) * (1.0 - smoothstep(0.75, 1.0, r));
        a = max(under * 0.75, soft(r - 0.36) * 0.9);
        col = mix(col, vec3(0.95, 0.8, 1.2), arcs); a = max(a, arcs);
        float pie = soft(r - 0.29) * step(turn, k);
        float rim = soft(abs(r - 0.29) - 0.035);
        col = mix(col, vec3(0.5, 0.2, 0.85), pie); col = mix(col, vec3(0.95, 0.8, 1.2), rim);
        // damage so far cracks it
        float crack = soft(abs(fract(turn * 5.0 + sin(r * 31.0) * 0.12) - 0.5) - 0.04 - 0.05 * hurt) * soft(r - 0.33) * step(1.0 - hurt, r / 0.33);
        col = mix(col, vec3(1.1), crack); a = max(a, crack);
      } else if (kind < 2.5) { // open: two chevrons pointing down
        float hop = 0.14 * abs(sin(t * 7.0));
        vec2 q = vec2(abs(p.x), p.y - hop);
        float d = 10.0;
        for (int i = 0; i < 2; i++) {
          float y = q.y - (float(i) * 0.48 - 0.38) - q.x * 0.75;
          d = min(d, max(abs(y) - 0.13, q.x - 0.62));
        }
        a = soft(d - 0.09) * 0.92;
        float left = step((p.y - hop + 0.55) / 1.45, k); // drains from the top
        col = mix(col, mix(vec3(0.45, 0.3, 0.04), vec3(1.7, 1.15, 0.08), left), soft(d));
      } else { // broken: six pieces of the circle fly apart
        float piece = floor(turn * 6.0);
        float mid = (piece + 0.5) / 6.0 * 6.28318;
        vec2 q = p - vec2(sin(mid), cos(mid)) * k * 0.6;
        float qr = length(q), gap = abs(fract(atan(q.x, q.y) / 6.28318 * 6.0) - 0.5);
        float d = max(abs(qr - 0.22) - 0.09, (gap - 0.34) * qr);
        a = soft(d - 0.05) * (1.0 - k * k);
        col = mix(col, vec3(0.95, 0.7, 1.3), soft(d));
      }
      if (a < 0.01) discard;
      gl_FragColor = vec4(col, a * fade);
    }`,
});

// The bomber's reach: thin line, teeth pointing outwards and a pulse with every beat. Nothing is filled,
// so it does not read as one of the red attack circles.
const burst = () => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { t: { value: 0 }, r: { value: CHOICE.bomb.r }, fade: { value: 1 } },
  vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform float t, r, fade; varying vec2 p;
    float soft(float d) { float w = fwidth(d); return smoothstep(w, -w, d); }
    void main() {
      float q = length(p); if (q > 1.0) discard;
      float m = q * r, turn = fract(atan(p.x, p.y) / 6.28318 + t * 0.02);
      float teeth = floor(6.28318 * r / 1.4);
      float tip = abs(fract(turn * teeth) - 0.5) * 2.0;
      float tooth = soft((m - (r - 0.75)) - 0.6 * (1.0 - tip * 2.2)) * soft((r - 0.75) - m);
      float line = soft(abs(m - (r - 0.82)) - 0.07);
      float under = soft(abs(m - (r - 0.82)) - 0.16);
      float phase = fract(t * 1.5);
      float wave = soft(abs(m - phase * (r - 0.82)) - 0.12) * (1.0 - phase) * 0.7;
      float light = max(max(tooth, line), wave);
      float a = max(light * 0.8, under * 0.45);
      if (a < 0.01) discard;
      gl_FragColor = vec4(mix(${INK}, vec3(1.6, 1.0, 0.25), light), a * fade);
    }`,
});

const quad = new THREE.PlaneGeometry(2, 2);
const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const SLOTS = 4;

export function AimMarks() {
  const models = useGLTF(useMemo(() => TYPES.map((type) => `/assets/dinos/${DINOS[type].file}.glb`), []));
  const tall = useMemo(() => Object.fromEntries(TYPES.map((type, i) => [type, new THREE.Box3().setFromObject(models[i].scene).max.y * DINOS[type].scale])), [models]);
  const icons = useRef([]), rings = useRef([]);
  const materials = useMemo(() => ({ icons: Array.from({ length: SLOTS }, icon), rings: Array.from({ length: SLOTS }, burst) }), []);
  const calls = useRef(new Map()); // callers whose circle is up, or has just shattered

  useFrame(({ camera }) => {
    const fade = 0.6 + 0.4 * settings.effects; // never gone, whatever the effect setting
    let n = 0, ringN = 0;
    const show = (e, kind, k = 0, hurt = 0, since = 1) => {
      if (n >= SLOTS) return;
      const mesh = icons.current[n++];
      const high = tall[e.type] * (e.elite ? ELITE.scale : 1);
      const pop = 1 + 0.9 * Math.max(0, 1 - since / 0.25); // comes in large
      const size = kind === 'boom' ? 0.9 * (1 + 0.3 * beat(game.time)) : kind === 'open' ? (DINOS[e.type].boss ? 1.4 : 0.8) : 1.6;
      const lift = kind === 'boom' ? 0.75 : kind === 'open' ? (DINOS[e.type].boss ? 1.6 : 1) : 0.35;
      mesh.visible = true;
      mesh.position.set(e.x, high + lift, e.z);
      mesh.quaternion.copy(camera.quaternion);
      mesh.scale.setScalar(size * pop);
      const u = mesh.material.uniforms;
      u.kind.value = KIND[kind];
      u.t.value = game.time;
      u.k.value = k;
      u.hurt.value = hurt;
      u.fade.value = fade;
    };
    for (const [e, c] of calls.current) if (!e.active || game.time < c.at || game.time - (c.broke ?? game.time) > BREAK) calls.current.delete(e);
    for (const e of enemies) {
      if (!CHOOSY.has(e.type)) continue;
      const call = calls.current.get(e);
      const up = e.active && e.state !== 'die' ? e.mark : null;
      if (up === 'calling') {
        const spec = DINOS.caller;
        calls.current.set(e, { at: e.markAt });
        show(e, 'calling', Math.min(1, e.t / spec.hit), Math.min(1, Math.max(0, e.callHp - e.hp) / (spec.hp * CHOICE.call.deny)), game.time - e.markAt);
        continue;
      }
      if (call) { // the circle has gone: shattered if enough damage did it, silently if the call went through
        if (call.broke === undefined && e.callHp - e.hp >= DINOS.caller.hp * CHOICE.call.deny) call.broke = game.time;
        if (call.broke === undefined) calls.current.delete(e);
        else show(e, 'broken', (game.time - call.broke) / BREAK);
      }
      if (up === 'open') show(e, 'open', Math.min(1, Math.max(0, e.openUntil - game.time) / Math.max(0.1, e.openUntil - e.markAt)), 0, game.time - e.markAt);
      if (up === 'boom') {
        show(e, 'boom', 0, 0, game.time - e.markAt);
        if (ringN < SLOTS) {
          const ring = rings.current[ringN++];
          ring.visible = true;
          ring.position.set(e.x, 0.31, e.z); // under the attack warnings (0.34)
          ring.scale.setScalar(CHOICE.bomb.r);
          ring.material.uniforms.t.value = game.time;
          ring.material.uniforms.fade.value = fade;
        }
      }
    }
    for (let i = n; i < SLOTS; i++) icons.current[i].visible = false;
    for (let i = ringN; i < SLOTS; i++) rings.current[i].visible = false;
  }, -8.2);

  return (
    <>
      {materials.icons.map((m, i) => <mesh key={i} ref={(r) => { icons.current[i] = r; }} geometry={quad} material={m} frustumCulled={false} renderOrder={6} visible={false} />)}
      {materials.rings.map((m, i) => <mesh key={i} ref={(r) => { rings.current[i] = r; }} geometry={flat} material={m} frustumCulled={false} renderOrder={1} visible={false} />)}
    </>
  );
}

const CHOOSY = new Set(TYPES);
