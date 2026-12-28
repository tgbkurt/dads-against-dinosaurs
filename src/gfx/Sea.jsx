// Sea and lake in one plane. Distance to shore drives depth colour, breaking waves, foam and swash.
import { useMemo } from 'react';
import * as THREE from 'three';
import { gfx, LOOK } from './look.js';
import { waterHelpers } from './ground.js';

export function Sea() {
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.16, metalness: 0, transparent: true, depthWrite: false });
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uNoise: gfx.uNoise, uShore: gfx.uShore, uTime: gfx.uTime, uSurf: { value: LOOK.surf },
        uMirror: gfx.uMirror, uMirrorMatrix: gfx.uMirrorMatrix, uMirrorOn: gfx.uMirrorOn,
      });
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'varying vec3 vSea;\nvoid main() {')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSea = (modelMatrix * vec4(position, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', /* glsl */ `
          varying vec3 vSea; uniform float uSurf; uniform sampler2D uMirror; uniform mat4 uMirrorMatrix; uniform float uMirrorOn;
          ${waterHelpers}
          void main() {
            vec2 p = vSea.xz;
            vec2 shore = shoreAt(p);
            float surf = uSurf * shore.g;
            float edge = mix(0.0, swash(p, uTime), surf); // without a beach the water stops at its edge
            float deep = edge - shore.x; // metres seaward from the water's edge
            if (deep < 0.0) discard;
            vec4 a = texture2D(uNoise, p / 23.0 + vec2(0.011, 0.007) * uTime);
            vec4 b = texture2D(uNoise, p / 11.0 - vec2(0.013, 0.004) * uTime);
            // incoming wave crests: wide offshore, tighter near the beach
            float out_ = max(-shore.x, 0.0);
            float phase = sqrt(out_ + 1.0) * 1.35 + uTime * 0.16 + texture2D(uNoise, p / 70.0).r * 1.6;
            float roll = fract(phase);
            float zone = smoothstep(17.0, 8.0, out_) * smoothstep(0.6, 2.5, out_) * surf;
            float crest = smoothstep(0.80, 0.97, roll) * smoothstep(1.0, 0.975, roll) * zone;
            float lace = smoothstep(0.35, 0.95, roll) * zone; // foam trailing behind the crest
            float bubbles = texture2D(uNoise, p / 5.0 + vec2(0.01, -0.012) * uTime).g * 0.65 + texture2D(uNoise, p / 1.9).g * 0.35;
            float foam = crest * smoothstep(0.25, 0.5, bubbles) + lace * 0.7 * smoothstep(0.60, 0.72, bubbles);
            foam += smoothstep(0.55, 0.05, deep) * smoothstep(0.28, 0.5, bubbles) * max(surf, 0.25);
            foam += smoothstep(3.6, 0.4, deep) * smoothstep(0.56, 0.70, bubbles) * surf * 0.75;
            foam = clamp(foam, 0.0, 1.0);`)
        .replace('#include <color_fragment>', /* glsl */ `
          #include <color_fragment>
          float depthMix = 1.0 - exp(-max(deep, 0.0) * 0.16);
          vec3 water = mix(vec3(0.10, 0.27, 0.27), vec3(0.012, 0.055, 0.10), depthMix);
          diffuseColor.rgb = mix(water, vec3(0.80, 0.86, 0.88), foam);
          diffuseColor.a = max(foam * 0.95, mix(0.35, 0.97, 1.0 - exp(-deep * 0.55)) * smoothstep(0.0, 0.25, deep));`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.85, foam);')
        .replace('#include <normal_fragment_maps>', /* glsl */ `
          #include <normal_fragment_maps>
          vec2 e = vec2(1.0 / 256.0, 0.0);
          vec2 q1 = p / 9.0 + vec2(0.021, 0.013) * uTime, q2 = p / 3.7 - vec2(0.017, 0.024) * uTime;
          vec2 slope = vec2(texture2D(uNoise, q1 + e.xy).r - texture2D(uNoise, q1 - e.xy).r, texture2D(uNoise, q1 + e.yx).r - texture2D(uNoise, q1 - e.yx).r) * 4.0;
          slope += vec2(texture2D(uNoise, q2 + e.xy).r - texture2D(uNoise, q2 - e.xy).r, texture2D(uNoise, q2 + e.yx).r - texture2D(uNoise, q2 - e.yx).r) * 1.6;
          vec2 g = vec2(shoreAt(p + vec2(0.6, 0.0)).x - shoreAt(p - vec2(0.6, 0.0)).x, shoreAt(p + vec2(0.0, 0.6)).x - shoreAt(p - vec2(0.0, 0.6)).x);
          slope += normalize(g + 1e-4) * (smoothstep(0.55, 0.9, roll) - smoothstep(0.9, 1.0, roll) * 2.0) * 0.35 * zone;
          slope *= smoothstep(0.0, 2.0, deep);
          normal = normalize(normal - (viewMatrix * vec4(slope.x, 0.0, slope.y, 0.0)).xyz);`)
        .replace('#include <opaque_fragment>', /* glsl */ `
          if (uMirrorOn > 0.5) {
            vec4 mp = uMirrorMatrix * vec4(p.x, 0.2, p.y, 1.0);
            float facing = 1.0 - saturate(dot(normalize(vViewPosition), normal));
            vec3 r = textureLod(uMirror, mp.xy / mp.w + slope * 0.10, 1.2).rgb;
            outgoingLight += r * (0.12 + 0.88 * pow(facing, 3.0)) * (1.0 - foam);
          }
          #include <opaque_fragment>`);
    };
    return m;
  }, []);
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.2} material={material} receiveShadow layers={1}>
      <planeGeometry args={[280, 280]} />
    </mesh>
  );
}
