// Ground: procedural detail, shallow puddles (planar reflection) and wet sand at the shore.
// Patches an existing MeshStandardMaterial; geometry and map data stay untouched.
import * as THREE from 'three';
import { gfx, LOOK, USE } from './look.js';
import { SHORE_HALF } from './shore.js';
import { groundMaps, LAYER } from './groundMaps.js';
import { GROW, SAND } from './edges.js';

const hsl = {};
// Ground kind comes from the map colour: 0 wet hard ground, 1 grass, 2 sand, 3 dry hard ground.
// surface: the photographed layer, metres one tile covers, how bumpy it is.
const SURFACE = {
  asphalt: { layer: LAYER.asphalt, tile: 6.5, bump: 1.5 },
  slab: { layer: LAYER.slab, tile: 5, bump: 1.1 },
  grass: { layer: LAYER.grass, tile: 5, bump: 1.3 },
  sand: { layer: LAYER.sand, tile: 6, bump: 1.2 },
  planks: { layer: LAYER.planks, tile: 2.6, bump: 1.2 },
  smooth: null, // the ice rink and the sea bed
};
const NAMED = { '#8d8a85': 'asphalt', '#9a7650': 'planks', '#cfe6f2': 'smooth', '#2f6f99': 'smooth' };
export function kindOf(color) {
  new THREE.Color(color).getHSL(hsl);
  let kind = !LOOK.wetOn || LOOK.wetOn.includes(color) ? 0 : 3;
  if (hsl.h > 0.1 && hsl.h < 0.15 && hsl.s > 0.45 && hsl.l > 0.4) kind = 2;
  else if (hsl.h > 0.17 && hsl.h < 0.45 && hsl.s > 0.1) kind = 1;
  const name = NAMED[color] ?? (kind === 2 ? 'sand' : kind === 1 ? 'grass' : hsl.s > 0.2 && hsl.h < 0.17 ? 'sand' : hsl.l < 0.36 ? 'asphalt' : 'slab');
  return { kind, name, surface: USE.tex ? SURFACE[name] : null };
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
// edge: how the piece ends, see edges.js.
export function wetGround(material, { kind, name, surface }, shape = 'plane', edge = 'plain') {
  if (!USE.wet) return material;
  const hard = name === 'asphalt' || name === 'slab';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uNoise: gfx.uNoise, uShore: gfx.uShore, uTime: gfx.uTime, uMirror: gfx.uMirror, uMirrorMatrix: gfx.uMirrorMatrix, uMirrorOn: gfx.uMirrorOn,
      uWet: { value: LOOK.wet }, uPuddle: { value: LOOK.puddle }, uSurf: { value: LOOK.surf }, ...groundMaps,
    });
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `varying vec3 vGround;\n${shape === 'strip' ? 'attribute vec2 aSide;' : ''} varying vec2 vSide; varying vec2 vHalf;\nvoid main() {`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vGround = (modelMatrix * vec4(position, 1.0)).xyz;\n '
        + (shape === 'strip' ? 'vSide = aSide; vHalf = aSide.yy;' : 'vHalf = vec2(length(modelMatrix[0].xyz), length(modelMatrix[2].xyz)); vSide = position.xz * vHalf;'));
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */ `
        #define KIND ${kind}
        #define SOFT ${edge === 'soft' ? 1 : 0}
        #define WORN ${edge === 'worn' ? 1 : 0}
        #define ICE ${edge === 'ice' ? 1 : 0}
        #define TEX ${surface ? 1 : 0}
        #define LEAVES ${surface && (hard || kind === 1) ? 1 : 0}
        precision highp sampler2DArray;
        uniform sampler2DArray uGroundColor, uGroundSurface;
        varying vec3 vGround; varying vec2 vSide; varying vec2 vHalf; uniform sampler2D uMirror; uniform mat4 uMirrorMatrix; uniform float uMirrorOn, uWet, uPuddle, uSurf;
        ${waterHelpers}
        ${ripples}
        // A photographed surface; a second, turned and shifted copy takes over in patches so the tile never shows.
        void surfaceAt(vec2 p, float layer, float tile, float turn, out vec3 col, out vec3 surf) {
          vec2 a = p / tile, b = vec2(-p.y, p.x) / (tile * 1.27) + 0.43;
          vec3 ca = texture(uGroundColor, vec3(a, layer)).rgb, sa = texture(uGroundSurface, vec3(a, layer)).rgb;
          vec3 cb = texture(uGroundColor, vec3(b, layer)).rgb, sb = texture(uGroundSurface, vec3(b, layer)).rgb;
          vec2 na = vec2(sa.x, 1.0 - sa.y) * 2.0 - 1.0, nb = vec2(sb.x, 1.0 - sb.y) * 2.0 - 1.0;
          col = mix(ca, cb, turn) * 4.0;
          surf = vec3(mix(na, vec2(nb.y, -nb.x), turn), mix(sa.z, sb.z, turn));
        }
        // Fallen leaves, one per cell at most: colour and cover.
        vec4 leafAt(vec2 p, float amount) {
          vec2 cell = floor(p), f = fract(p) - 0.5;
          vec4 h = fract(sin(vec4(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)), dot(cell, vec2(97.3, 157.1)))) * 43758.5453);
          vec2 d = f - (h.xy - 0.5) * 0.45;
          float a = h.z * 6.283, c = cos(a), s = sin(a);
          d = vec2(c * d.x - s * d.y, s * d.x + c * d.y) / (0.17 + 0.1 * h.w);
          float w = 0.62 * (1.0 - d.x * d.x) * (0.8 + 0.2 * cos(d.x * 14.0)); // pointed at both ends, toothed edge
          float cover = step(h.w, amount) * smoothstep(0.0, 0.12, w - abs(d.y));
          vec3 tint = mix(vec3(0.30, 0.10, 0.025), vec3(0.42, 0.25, 0.05), fract(h.x * 7.0)) * (0.55 + 0.6 * fract(h.y * 9.0));
          return vec4(tint * (0.65 + 0.35 * smoothstep(0.0, 0.1, abs(d.y))), cover);
        }
        #if ICE
          // Marks of skates in one direction: thin curved lines that start and stop.
          float scratch(vec2 q, float angle) {
            float c = cos(angle), s = sin(angle);
            q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
            q.y += sin(q.x * 0.21 + angle * 5.0) * 2.6;
            float row = q.y * 1.5, id = floor(row);
            float on = textureLod(uNoise, vec2(q.x / 34.0 + id * 0.317, id * 0.137 + angle), 0.0).g;
            return smoothstep(0.045, 0.01, abs(fract(row) - 0.5)) * smoothstep(0.52, 0.66, on);
          }
        #endif
        void main() {
          vec2 gp = vGround.xz;
          vec4 wide = texture2D(uNoise, gp / 37.0), mid = texture2D(uNoise, gp / 9.0), fine = texture2D(uNoise, gp / 2.6);
          ${shape === 'strip' ? 'float inside = vHalf.y - abs(vSide.x);' : shape === 'disc' ? 'float inside = (1.0 - length(vSide / vHalf)) * min(vHalf.x, vHalf.y);' : 'vec2 rim = vHalf * 0.5 - abs(vSide); float inside = min(rim.x, rim.y);'}
          float lip = 0.0, blades = 0.0; // lip: 1 right at an uneven edge
          #if SOFT
            // the piece is drawn ${GROW} m larger on every side; this is the line it really ends on (insideSoft in edges.js)
            ${shape === 'disc' ? `vec2 half_ = vHalf - ${GROW.toFixed(1)};
            inside = (1.0 - length(vSide / half_)) * min(half_.x, half_.y);` : `vec2 half_ = vHalf * 0.5 - ${GROW.toFixed(1)};
            float round_ = min(half_.x, half_.y) * 0.7;
            vec2 corner = abs(vSide) - half_ + round_;
            inside = round_ - length(max(corner, 0.0)) - min(max(corner.x, corner.y), 0.0);`}
            blades = 0.45 * texture2D(uNoise, gp / 1.7).g + 0.55 * fract(sin(dot(floor(gp * 18.0), vec2(12.9898, 78.233))) * 43758.5453); // clumps and single grains
            float sway = min(1.0, min(half_.x, half_.y) / 7.0);
            inside += ((texture2D(uNoise, gp / 47.0 + 0.21).r - 0.5) * 4.5 + (mid.g - 0.5) * 1.8) * sway;
            if (inside < blades * 1.3 - 0.3) discard;
            lip = smoothstep(1.8, 0.2, inside);
          #elif ${edge === 'shore' ? 1 : 0}
            blades = 0.45 * texture2D(uNoise, gp / 1.7).g + 0.55 * fract(sin(dot(floor(gp * 18.0), vec2(12.9898, 78.233))) * 43758.5453); // clumps and single grains
            inside = ${SAND.toFixed(1)} - shoreAt(gp).x + (wide.a - 0.5) * 1.6 + (mid.g - 0.5) * 1.2;
            if (inside < blades * 1.3 - 0.5) discard;
            lip = smoothstep(1.8, 0.2, inside);
          #elif ICE
            vec2 corner = abs(vSide) - vHalf * 0.5 + 4.0;
            inside = 4.0 - length(max(corner, 0.0)) - min(max(corner.x, corner.y), 0.0);
            if (inside < fine.g * 0.9 - 0.6) discard;
          #elif WORN
            if (inside < fine.g * 0.35 - 0.1) discard;
            lip = smoothstep(1.3, 0.0, inside + (mid.g - 0.5) * 2.2 + (fine.g - 0.5) * 0.9);
          #elif ${shape === 'strip' ? 1 : 0} || KIND == 1 || (KIND == 2 && ${LOOK.surf < 1 ? 1 : 0})
            if (inside < mid.g * 0.8 + fine.g * 0.35 - 0.2) discard; // worn, uneven edge (Kits sand is laid in strips that must touch)
          #endif
          float puddle = 0.0, damp = 0.0;
          vec3 texCol = vec3(1.0), texSurf = vec3(0.0, 0.0, 0.8);
          float low = 0.0; // 1 in cracks and joints, where water collects
          #if TEX
            // slabs and planks are laid in rows and must not be turned
            surfaceAt(gp, ${(surface?.layer ?? 0).toFixed(1)}, ${(surface?.tile ?? 1).toFixed(2)}, ${name === 'slab' || name === 'planks' ? '0.0' : 'smoothstep(0.46, 0.54, wide.g * 0.6 + mid.r * 0.4)'}, texCol, texSurf);
            low = smoothstep(0.75, 0.25, dot(texCol, vec3(0.333)));
          #endif
          #if LEAVES
            float drift = smoothstep(${kind === 1 ? '0.42, 0.72' : '0.50, 0.78'}, wide.r * 0.6 + mid.a * 0.4);
            vec4 leafA = leafAt(gp * 1.7, 0.03 + 0.6 * drift), leafB = leafAt(gp.yx * 2.3 + 5.7, 0.02 + 0.5 * drift);
            vec4 leaf = leafB.a > 0.5 ? leafB : leafA;
          #else
            vec4 leaf = vec4(0.0);
          #endif
          #if KIND == 0
            float pool = texture2D(uNoise, gp / 31.0, 2.0).r * 0.55 + texture2D(uNoise, gp / 53.0 + 0.37, 2.5).a * 0.45 + (mid.g - 0.5) * 0.035 + (low - 0.25) * 0.05;
            puddle = smoothstep(uPuddle, uPuddle + 0.03, pool);
            #if TEX
              // wet around the puddles and in the joints, drier and rough on the high spots
              damp = uWet * clamp(0.12 + 0.88 * smoothstep(uPuddle - 0.13, uPuddle - 0.01, pool + (texSurf.z - 0.7) * -0.08) + 0.35 * low, 0.0, 1.0);
            #else
              damp = uWet * (0.55 + 0.45 * smoothstep(uPuddle - 0.2, uPuddle, pool));
            #endif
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
        #if TEX
          float shade = 0.72 + 0.45 * wide.a * mid.r + 0.14 * fine.b;
          #if KIND == 1
            // trodden mud with leaves shows through the lawn
            vec3 mudCol, mudSurf;
            surfaceAt(gp, 3.0, 4.5, 0.0, mudCol, mudSurf);
            mudCol = mix(vec3(dot(mudCol, vec3(0.3, 0.6, 0.1))), mudCol, 0.35); // the photo is red clay; Vancouver mud is brown
            float mud = smoothstep(0.50, 0.62, mid.a * 0.55 + wide.g * 0.45 + (low - 0.3) * 0.16) * (1.0 - beach);
            vec3 lawn = diffuseColor.rgb * mix(vec3(0.60, 0.66, 0.5), vec3(1.05, 1.0, 0.8), wide.r) * 0.72 * texCol * mix(vec3(1.0), texCol, 0.5);
            vec3 shoreSand = vec3(0.768, 0.610, 0.287) * (0.84 + 0.22 * mid.r + 0.16 * fine.b);
            diffuseColor.rgb = mix(mix(lawn, vec3(0.066, 0.064, 0.048) * mudCol, mud), shoreSand, beach);
            texSurf = mix(texSurf, mudSurf, mud);
            damp = max(damp, mud * 0.6 * uWet);
          #else
            #if KIND != 2
              diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 0.75) * ${name === 'asphalt' ? '1.05' : '0.62'};
              // oil, mud and old repairs
              diffuseColor.rgb *= mix(vec3(1.0), vec3(0.50, 0.44, 0.38), smoothstep(0.50, 0.66, mid.a * 0.6 + wide.r * 0.4));
            #else
              diffuseColor.rgb *= 0.78;
            #endif
            #if ${name === 'slab' ? 1 : 0}
              vec2 stone = floor(vec2(gp.x / 1.667 + 0.5 * mod(floor(gp.y / 0.833), 2.0), gp.y / 0.833));
              diffuseColor.rgb *= 0.80 + 0.34 * fract(sin(dot(stone, vec2(12.99, 78.23))) * 43758.55); // no two slabs alike
            #endif
            diffuseColor.rgb *= texCol * mix(vec3(1.0), texCol, ${name === 'sand' ? '0.2' : name === 'asphalt' ? '1.0' : '0.45'}) * shade;
          #endif
          diffuseColor.rgb = mix(diffuseColor.rgb, leaf.rgb, leaf.a);
        #elif KIND == 0 || KIND == 3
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
        #if SOFT || ${edge === 'shore' ? 1 : 0}
          // thin at the edge: earth shows between the grains
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.052, 0.046, 0.030) * (0.6 + 0.8 * fine.b), lip * smoothstep(0.35, 0.65, blades) * ${kind === 1 ? '0.35' : '0.8'});
        #elif WORN
          // moss where it is damp, mud where people walk over it
          vec3 creep = mix(vec3(0.050, 0.043, 0.032), vec3(0.040, 0.062, 0.018), smoothstep(0.42, 0.58, wide.r)) * (0.55 + 0.9 * fine.b);
          diffuseColor.rgb = mix(diffuseColor.rgb, creep, lip * 0.85 * smoothstep(0.75, 0.35, fine.g * 0.6 + (1.0 - low) * 0.4 - lip * 0.45));
        #elif ICE
          float snow = smoothstep(1.5, 0.3, inside + (mid.g - 0.5) * 2.4);
          float frost = 0.75 * smoothstep(0.46, 0.64, mid.a * 0.6 + wide.r * 0.4);
          float cuts = clamp(scratch(gp, 0.3) + scratch(gp + 3.1, 1.4) + scratch(gp - 5.7, 2.2) + scratch(gp + 8.3, 2.9), 0.0, 1.0);
          diffuseColor.rgb = mix(vec3(0.13, 0.22, 0.29), vec3(0.20, 0.32, 0.40), mid.r);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.44, 0.52, 0.58), max(frost * (0.6 + 0.5 * fine.g), cuts * 0.4));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.61, 0.68) * (0.75 + 0.4 * fine.g), snow);
          damp = 0.75 * (1.0 - frost) * (1.0 - snow) * (1.0 - 0.6 * cuts);
        #endif
        diffuseColor.rgb *= mix(1.0, 0.5, damp);
        diffuseColor.rgb *= mix(1.0, 0.55, puddle);`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
        #include <roughnessmap_fragment>
        #if TEX
          roughnessFactor = clamp(0.62 + 0.42 * texSurf.z, 0.0, 1.0);
          roughnessFactor = mix(roughnessFactor, 0.26 + 0.42 * texSurf.z, damp);
          roughnessFactor = mix(roughnessFactor, 0.42, leaf.a);
        #else
          roughnessFactor = mix(roughnessFactor, 0.34 + 0.2 * fine.g, damp);
        #endif
        #if ICE
          roughnessFactor = mix(mix(mix(0.14, 0.62, frost), 0.55, cuts), 0.95, snow);
        #endif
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
        #if TEX
          slope = slope * 0.6 - texSurf.xy * ${(surface?.bump ?? 0).toFixed(2)};
          slope *= 1.0 - 0.7 * leaf.a;
          slope *= (1.0 - puddle) * (1.0 - 0.25 * damp);
        #else
          slope *= (1.0 - puddle) * (1.0 - 0.6 * damp);
        #endif
        #if ICE
          slope *= mix(0.2, 1.6, snow);
        #endif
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
          outgoingLight += (sharp * 2.6 + vec3(0.085, 0.115, 0.17)) * fres * puddle + streak * fres * (TEX == 1 ? 1.9 * (1.15 - texSurf.z) + 0.25 : 0.7 + 1.5 * fine.g * mid.g) * damp * (1.0 - puddle) * (1.0 - 0.7 * leaf.a);
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `ground-${kind}-${name}-${shape}-${edge}-${material.vertexColors}`;
  return material;
}
