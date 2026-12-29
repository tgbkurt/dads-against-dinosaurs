import * as THREE from 'three';
import { shared } from './uniforms.js';
import { asphaltTexture, brickTexture, litWindowTexture, pavingTexture } from '../level/textures.js';

/**
 * When a building hides the character, dithers away just that area.
 * With a locked camera this is how the player stays visible.
 */
function withCutaway(material) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uCut: shared.uCut, uCutCenter: shared.uCutCenter, uCutDepth: shared.uCutDepth, uResolution: shared.uResolution,
    });
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */ `
        uniform float uCut; uniform vec2 uCutCenter; uniform float uCutDepth; uniform vec2 uResolution;
        void main() {
          if (uCut > 0.001 && 1.0 / gl_FragCoord.w < uCutDepth - 0.4) {
            vec2 cutD = (gl_FragCoord.xy / uResolution - uCutCenter) * vec2(uResolution.x / uResolution.y, 1.0);
            float cutMask = 1.0 - smoothstep(0.22, 0.36, length(cutD));
            float cutNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
            if (cutNoise < cutMask * uCut) discard;
          }`);
  };
  material.customProgramCacheKey = () => `cutaway-${material.type}`;
  return material;
}

/** Wet ground: puddle mask, rain ripples and a blurred mirror reflection. */
function wetMaterial({ tex, repeat, color, puddles, reflect }) {
  const m = new THREE.MeshStandardMaterial({
    map: tex.map, normalMap: tex.normalMap, normalScale: new THREE.Vector2(0.7, 0.7),
    color, roughness: 0.62, metalness: 0,
  });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTime: shared.uTime, uMirror: shared.uMirror, uMirrorMatrix: shared.uMirrorMatrix, uMirrorOn: shared.uMirrorOn,
      uPuddles: { value: puddles }, uReflect: { value: reflect },
    });
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vWet;\nvoid main() {')
      .replace('#include <uv_vertex>', /* glsl */ `
        vWet = (modelMatrix * vec4(position, 1.0)).xyz;
        #include <uv_vertex>
        // Texture coordinates come from world space, so the scale is the same for any piece size.
        vMapUv = vWet.xz / ${repeat.toFixed(1)};
        vNormalMapUv = vMapUv;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */ `
        varying vec3 vWet;
        uniform float uTime; uniform sampler2D uMirror; uniform mat4 uMirrorMatrix; uniform float uMirrorOn;
        uniform float uPuddles; uniform float uReflect;
        float wetHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float wetNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wetHash(i), wetHash(i + vec2(1, 0)), f.x), mix(wetHash(i + vec2(0, 1)), wetHash(i + vec2(1, 1)), f.x), f.y);
        }
        vec2 wetRipple(vec2 p, float seed) {
          vec2 cell = floor(p), f = fract(p) - 0.5;
          float r = wetHash(cell + seed);
          float t = fract(uTime * (0.9 + r * 0.5) + r * 7.0);
          vec2 d = f - (vec2(wetHash(cell + seed + 3.1), wetHash(cell + seed + 8.7)) - 0.5) * 0.5;
          float l = length(d);
          float ring = sin((l - t * 0.42) * 46.0) * smoothstep(0.07, 0.0, abs(l - t * 0.42)) * (1.0 - t);
          return d / max(l, 0.001) * ring;
        }
        void main() {
          float wetField = wetNoise(vWet.xz * 0.19 + 3.7) * 0.6 + wetNoise(vWet.xz * 0.55) * 0.28 + wetNoise(vWet.xz * 2.3) * 0.12;
          float puddle = smoothstep(0.58 - uPuddles, 0.72 - uPuddles, wetField);
          vec2 ripple = (wetRipple(vWet.xz * 1.7, 0.0) + wetRipple(vWet.xz * 2.6 + 5.0, 4.0)) * (0.25 + 0.75 * puddle);`)
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(1.0, 0.62, puddle);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor - (diffuseColor.g) * 0.2, 0.09, puddle);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        #include <normal_fragment_maps>
        vec3 wetFlat = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        normal = normalize(mix(normal, wetFlat, puddle * 0.92) + (viewMatrix * vec4(ripple.x, 0.0, ripple.y, 0.0)).xyz * 0.35);`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        if (uMirrorOn > 0.5) {
          vec4 mp = uMirrorMatrix * vec4(vWet.x, 0.0, vWet.z, 1.0);
          vec3 worldN = (vec4(normal, 0.0) * viewMatrix).xyz;
          vec2 muv = mp.xy / mp.w + worldN.xz * mix(0.05, 0.03, puddle) + ripple * 0.012;
          vec3 sharp = textureLod(uMirror, muv, 0.6).rgb;
          // Damp asphalt: lights smear into vertical streaks on screen.
          vec3 streak = vec3(0.0);
          for (int i = 0; i < 6; i++) streak += textureLod(uMirror, muv + vec2(0.0, (float(i) - 2.0) * 0.022), 3.2).rgb;
          streak /= 6.0;
          outgoingLight += ((sharp * 0.75 + vec3(0.020, 0.032, 0.052)) * puddle + streak * (1.0 - puddle) * 0.3) * uReflect;
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `wet-${repeat}`;
  return m;
}

const brick = brickTexture();
const asphalt = asphaltTexture();
const paving = pavingTexture();

export const materials = {
  brick: withCutaway(new THREE.MeshStandardMaterial({ map: brick.map, normalMap: brick.normalMap, vertexColors: true, roughness: 0.72 })),
  trim: withCutaway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 })),
  roof: withCutaway(new THREE.MeshStandardMaterial({ map: asphalt.map, normalMap: asphalt.normalMap, vertexColors: true, roughness: 0.45 })),
  glass: withCutaway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.6 })),
  lit: withCutaway(new THREE.MeshBasicMaterial({ map: litWindowTexture(), vertexColors: true })),
  road: wetMaterial({ tex: asphalt, repeat: 4, color: '#4a5058', puddles: 0.08, reflect: 1 }),
  sidewalk: wetMaterial({ tex: paving, repeat: 3, color: '#747778', puddles: 0.0, reflect: 0.75 }),
};

export { withCutaway };
