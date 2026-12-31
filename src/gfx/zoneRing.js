// Circles on the ground that mean "stand here": flag zones, the way home and side jobs share this look.
// The rim is a gauge that fills clockwise from the top of the screen; the inside stays nearly empty so red attack
// warnings are never hidden. Dashes: free. Solid with waves: filling. Marching stripes: blocked. Thin and calm: safe.
// Bone teeth around the rim: a boss guards it. Rings closing inwards from the rim: hold here (Overtime).
import * as THREE from 'three';

// Gold is waiting, green is safe, blue is a side job (same colours as the HUD). Red belongs to attacks only.
export const ZONE = { open: new THREE.Color('#ffc53d'), safe: new THREE.Color('#4fd673'), job: new THREE.Color('#6fe3ff'), locked: new THREE.Color('#7d828c') };

export const zonePlane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

/** Uniforms: r radius in metres, k filled 0-1, color, and weights 0-1: filling, blocked, safe, locked, guarded, hold, away. */
export function zoneRing() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: { value: 0 }, r: { value: 1 }, k: { value: 0 }, color: { value: ZONE.open.clone() },
      filling: { value: 0 }, blocked: { value: 0 }, safe: { value: 0 }, locked: { value: 0 }, guarded: { value: 0 }, hold: { value: 0 }, away: { value: 0 },
    },
    vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float time, r, k, filling, blocked, safe, locked, guarded, hold, away; uniform vec3 color; varying vec2 p;
      float band(float d, float from, float to) { float w = fwidth(d); return smoothstep(from - w, from + w, d) * (1.0 - smoothstep(to - w, to + w, d)); }
      void main() {
        float q = length(p); if (q > 1.0) discard;
        float edge = (1.0 - q) * r; // metres in from the rim
        // 0-1 clockwise from the top of the screen (the camera looks along -x, -z)
        float turn = fract(atan(p.x - p.y, -p.x - p.y) / 6.28318);
        float around = turn * 6.28318 * r;
        float rim = band(edge, 0.10, 0.44), outline = band(edge, 0.02, 0.56), thin = band(edge, 0.68, 0.76);
        float count = floor(6.28318 * r / 1.7);
        float dash = smoothstep(0.30, 0.34, abs(fract(turn * count - time * 0.12) - 0.5) + 0.06);
        dash = 1.0 - dash;
        float stripe = step(0.5, fract((around + edge * 1.6) / 1.3 - time * 0.9));
        float full = step(turn, k) * step(0.001, k);
        float head = smoothstep(0.9, 0.0, abs(turn - k) * 6.28318 * r) * step(0.001, k) * filling;
        float busy = max(filling, step(0.001, k) * (1.0 - safe));

        // rim: dashes while free, a dark track with a bright gauge once it has started
        float bright = mix(dash, max(full, 0.16), busy);
        bright = mix(bright, max(stripe, full * 0.25), blocked);
        bright = mix(bright, 1.0, safe);
        bright = mix(bright, dash * 0.45, locked);
        float body = mix(rim, band(edge, 0.10, 0.24), safe);
        float light = 1.15 + 0.25 * filling + 0.35 * blocked * (0.5 + 0.5 * sin(time * 9.0)) - 0.35 * safe - 0.4 * locked;

        vec3 ink = vec3(0.012, 0.008, 0.007);
        vec3 col = mix(ink, color * light, body * bright);
        float a = max(outline * mix(0.62, 0.30, max(safe, locked)), body * bright * mix(0.95, 0.8, safe));

        // inside: signal waves from the baby monitor while filling, a soft carpet of light when safe
        float wave = fract(q * r / 2.6 - time * (0.55 + 0.5 * k));
        float inside = smoothstep(0.44, 0.8, edge);
        float glow = filling * (0.05 + 0.24 * smoothstep(0.72, 0.98, wave) * smoothstep(0.0, 0.5, q)) * (1.0 - blocked)
          + safe * (0.05 + 0.10 * q * q) * (0.85 + 0.15 * sin(time * 1.4))
          + 0.05 * q * q * (1.0 - locked);
        glow = max(glow * inside, thin * (0.5 - 0.3 * locked));
        col = mix(col, color, step(a, glow));
        a = max(a, glow);
        col += (vec3(1.0, 0.92, 0.7) * 1.4) * head * rim;

        // jaws: teeth pointing inwards, breathing slowly while the boss sleeps on a locked zone, faster once it is open
        float teeth = floor(6.28318 * r / 1.15);
        float tip = 1.0 - abs(fract(turn * teeth) - 0.5) * 2.0;
        float bite = (edge - 0.56) / (1.0 + 0.14 * sin(time * mix(5.0, 1.6, locked)));
        float w = fwidth(bite) * 1.5;
        float tooth = smoothstep(-w, w, bite) * smoothstep(-w, w, tip - bite - 0.12) * guarded;
        float shade = smoothstep(-w, w, bite) * smoothstep(-w, w, tip - bite + 0.10) * guarded;
        col = mix(col, ink, shade); a = max(a, shade * 0.6);
        col = mix(col, vec3(0.86, 0.68, 0.42) * mix(1.0, 0.6, locked), tooth); a = max(a, tooth * 0.92);
        // hold here: rings closing inwards from the rim; with nobody in it they come faster and the rim blinks
        float step1 = fract(time * 0.9), step2 = fract(time * 0.9 + 0.5);
        float beckon = max(band(edge - step1 * 1.5, 0.56, 0.74) * (1.0 - step1), band(edge - step2 * 1.5, 0.56, 0.74) * (1.0 - step2)) * hold;
        float blink = away * step(0.5, fract(time * 3.5));
        col = mix(col, color * (1.5 + away), beckon); a = max(a, beckon * 0.9);
        col = mix(col, color * 2.0, blink * outline); a = max(a, blink * outline * 0.95);
        gl_FragColor = vec4(col, a);
      }`,
  });
}

/** One-time shock wave when a zone is won: k runs 0-1. The mesh is REACH times as large as the zone. */
export const REACH = 2.1;
export function zoneBurst() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { k: { value: 0 }, color: { value: ZONE.safe.clone() } },
    vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float k; uniform vec3 color; varying vec2 p;
      void main() {
        float q = length(p), front = 1.0 - pow(1.0 - k, 3.0); if (q > front) discard;
        float a = (smoothstep(front - 0.3, front - 0.06, q) * 0.45 + smoothstep(front - 0.1, front - 0.06, q) * 0.5) * smoothstep(front, front - 0.05, q);
        float ray = 0.6 + 0.4 * step(0.5, fract(atan(p.x, p.y) / 6.28318 * 24.0)); // poster rays
        gl_FragColor = vec4(mix(vec3(1.6, 1.0, 0.3), color * 1.3, k), a * ray * (1.0 - k) * (1.0 - k));
      }`,
  });
}

/** Low curtain of light standing on the rim. Uniform a: strength. */
export const curtainShape = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0);
export function zoneCurtain() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { a: { value: 0 }, color: { value: ZONE.open.clone() } },
    vertexShader: 'varying float h; void main() { h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float a; uniform vec3 color; varying float h; void main() { gl_FragColor = vec4(color, a * (1.0 - h) * (1.0 - h)); }',
  });
}
