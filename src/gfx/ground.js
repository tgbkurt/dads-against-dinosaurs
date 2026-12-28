// Ground: procedural detail, shallow puddles (planar reflection) and wet sand at the shore.
// Patches an existing MeshStandardMaterial; geometry and map data stay untouched.
import * as THREE from 'three';
import { gfx, LOOK, USE } from './look.js';
import { SHORE_HALF } from './shore.js';

const hsl = {};
// Ground kind comes from the map colour: 0 wet hard ground, 1 grass, 2 sand, 3 dry hard ground
export function kindOf(color) {
  new THREE.Color(color).getHSL(hsl);
  if (hsl.h > 0.1 && hsl.h < 0.15 && hsl.s > 0.45 && hsl.l > 0.4) return 2;
  if (hsl.h > 0.17 && hsl.h < 0.45 && hsl.s > 0.1) return 1;
  return !LOOK.wetOn || LOOK.wetOn.includes(color) ? 0 : 3;
}

export const waterHelpers = /* glsl */ `
  uniform sampler2D uShore; uniform sampler2D uNoise; uniform float uTime;
  vec2 shoreAt(vec2 p) { return texture2D(uShore, p / ${(SHORE_HALF * 2).toFixed(1)} + 0.5).rg; }
  // How far the water runs up the sand (metres); neighbouring stretches arrive at different times.
  float swash(vec2 p, float t) {
    float lag = texture2D(uNoise, p / 90.0).r * 9.0;
    float w = sin(t * 0.75 + lag);
    return (0.9 + 1.25 * w * abs(w)) + (texture2D(uNoise, p / 14.0).g - 0.5) * 1.1;
  }`;

// Rings of falling rain on standing water: one drop per cell, repeated.
const ripples = /* glsl */ `
  vec2 ringsAt(vec2 p, float t) {
    vec2 cell = floor(p), f = fract(p) - 0.5;
    vec3 h = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)))) * 43758.5453);
    float k = fract(t + h.x);
    vec2 d = f - (h.yz - 0.5) * 0.4;
    float r = length(d), w = r - k * 0.32;
    return d / max(r, 0.001) * sin(w * 60.0) * smoothstep(0.07, 0.0, abs(w)) * (1.0 - k);
  }`;

// shape: 'plane' and 'disc' are the map's flat pieces, 'strip' a path (attribute aSide: metres from its middle, half width).
export function wetGround(material, kind, shape = 'plane') {
  if (!USE.wet) return material;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uNoise: gfx.uNoise, uShore: gfx.uShore, uTime: gfx.uTime, uMirror: gfx.uMirror, uMirrorMatrix: gfx.uMirrorMatrix, uMirrorOn: gfx.uMirrorOn,
      uWet: { value: LOOK.wet }, uPuddle: { value: LOOK.puddle }, uSurf: { value: LOOK.surf },
    });
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `varying vec3 vGround;\n${shape === 'strip' ? 'attribute vec2 aSide;' : ''} varying vec2 vSide; varying vec2 vHalf;\nvoid main() {`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vGround = (modelMatrix * vec4(position, 1.0)).xyz;\n '
        + (shape === 'strip' ? 'vSide = aSide; vHalf = aSide.yy;' : 'vHalf = vec2(length(modelMatrix[0].xyz), length(modelMatrix[2].xyz)); vSide = position.xz * vHalf;'));
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */ `
        #define KIND ${kind}
        varying vec3 vGround; varying vec2 vSide; varying vec2 vHalf; uniform sampler2D uMirror; uniform mat4 uMirrorMatrix; uniform float uMirrorOn, uWet, uPuddle, uSurf;
        ${waterHelpers}
        ${ripples}
        void main() {
          vec2 gp = vGround.xz;
          vec4 wide = texture2D(uNoise, gp / 37.0), mid = texture2D(uNoise, gp / 9.0), fine = texture2D(uNoise, gp / 2.6);
          ${shape === 'strip' ? 'float inside = vHalf.y - abs(vSide.x);' : shape === 'disc' ? 'float inside = (1.0 - length(vSide / vHalf)) * min(vHalf.x, vHalf.y);' : 'vec2 rim = vHalf * 0.5 - abs(vSide); float inside = min(rim.x, rim.y);'}
          #if ${shape === 'strip' ? 1 : 0} || KIND == 1 || (KIND == 2 && ${LOOK.surf < 1 ? 1 : 0})
            if (inside < mid.g * 0.8 + fine.g * 0.35 - 0.2) discard; // worn, uneven edge (Kits sand is laid in strips that must touch)
          #endif
          float puddle = 0.0, damp = 0.0;
          #if KIND == 0
            float pool = texture2D(uNoise, gp / 31.0, 2.0).r * 0.55 + texture2D(uNoise, gp / 53.0 + 0.37, 2.5).a * 0.45 + (mid.g - 0.5) * 0.035;
            puddle = smoothstep(uPuddle, uPuddle + 0.03, pool);
            damp = uWet * (0.55 + 0.45 * smoothstep(uPuddle - 0.2, uPuddle, pool));
          #elif KIND == 1
            damp = uWet * 0.3;
            vec2 shore = shoreAt(gp);
            float beach = smoothstep(0.55, 0.8, shore.y) * smoothstep(3.6, 2.8, shore.x); // grass gaps between the sand strips
            damp = mix(damp, 0.8, beach);
          #elif KIND == 2
            vec2 shore = shoreAt(gp);
            // sand stays wet for a few seconds after the wave retreats
            float reach = max(max(swash(gp, uTime), swash(gp, uTime - 0.9)), max(swash(gp, uTime - 1.8), swash(gp, uTime - 2.7))) * uSurf;
            damp = smoothstep(0.9, -0.2, shore.x - reach);
            damp = max(damp, 0.45 * smoothstep(4.5, 1.5, shore.x));
          #endif`)
      .replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        #if KIND == 0 || KIND == 3
          // worn asphalt: darker repairs, oil and mud stains, gritty grain
          diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 0.7);
          diffuseColor.rgb *= 0.42 + 0.34 * wide.a * mid.r + 0.26 * fine.b;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.36, 0.30), smoothstep(0.52, 0.72, mid.a * 0.6 + wide.r * 0.4));
        #elif KIND == 1
          diffuseColor.rgb *= mix(vec3(0.68, 0.72, 0.6), vec3(1.15, 1.12, 0.95), wide.r * 0.5 + mid.g * 0.5) * (0.42 + 0.4 * fine.g);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.042, 0.030), smoothstep(0.56, 0.74, mid.a * 0.55 + wide.g * 0.45) * 0.8); // mud
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.768, 0.610, 0.287) * (0.84 + 0.22 * mid.r + 0.16 * fine.b), beach);
        #else
          diffuseColor.rgb *= 0.55 + 0.22 * mid.r + 0.16 * fine.b;
        #endif
        diffuseColor.rgb *= mix(1.0, 0.5, damp);
        diffuseColor.rgb *= mix(1.0, 0.55, puddle);`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.34 + 0.2 * fine.g, damp);
        roughnessFactor = mix(roughnessFactor, 0.06, puddle);`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        vec2 e = vec2(1.0 / 256.0, 0.0);
        #if KIND == 2
          vec2 q = gp / 7.0; // sand: wind ripples
          float rip = 0.9;
        #else
          vec2 q = gp / 2.6;
          float rip = 0.55;
        #endif
        vec2 slope = vec2(texture2D(uNoise, q + e.xy).g - texture2D(uNoise, q - e.xy).g, texture2D(uNoise, q + e.yx).g - texture2D(uNoise, q - e.yx).g) * rip;
        slope *= (1.0 - puddle) * (1.0 - 0.6 * damp);
        slope += (texture2D(uNoise, gp / 5.0 + uTime * 0.013).rg - texture2D(uNoise, gp / 4.0 - uTime * 0.011).rg) * 0.035 * puddle;
        slope += (ringsAt(gp * 1.1, uTime * 1.3) + ringsAt(gp * 1.9 + 7.3, uTime * 1.7)) * 0.10 * puddle;
        normal = normalize(normal - (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        if (uMirrorOn > 0.5 && (puddle + damp) > 0.02) {
          vec4 mp = uMirrorMatrix * vec4(gp.x, 0.0, gp.y, 1.0);
          vec2 muv = mp.xy / mp.w + slope * 0.12;
          // true Fresnel is only 3-4% at the 50 degree camera pitch; boosted so reflections read
          float facing = 1.0 - saturate(dot(normalize(vViewPosition), normal));
          float fres = 0.22 + 0.78 * pow(facing, 3.0);
          vec3 sharp = textureLod(uMirror, muv, 0.4).rgb;
          vec3 streak = (textureLod(uMirror, muv + vec2(0.0, -0.07), 4.0).rgb + textureLod(uMirror, muv + vec2(0.0, -0.03), 3.5).rgb + textureLod(uMirror, muv, 3.0).rgb + textureLod(uMirror, muv + vec2(0.0, 0.03), 3.5).rgb + textureLod(uMirror, muv + vec2(0.0, 0.07), 4.0).rgb) / 5.0;
          outgoingLight += (sharp * 2.6 + vec3(0.085, 0.115, 0.17)) * fres * puddle + streak * fres * (0.7 + 1.5 * fine.g * mid.g) * damp * (1.0 - puddle);
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `ground-${kind}-${shape}-${material.vertexColors}`;
  return material;
}
