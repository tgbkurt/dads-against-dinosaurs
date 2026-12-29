// Weathering for models and buildings: rain runs down the walls, dirt gathers at the foot,
// tops are soaked and shiny. Works in world space, so clean flat-coloured models need no textures.
import { gfx, USE } from './look.js';

// amount: 1 for clean models, lower for models whose colours are weathered already.
export function grime(material, amount = 1) {
  if (!USE.grime || !material.isMeshStandardMaterial) return material;
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uNoise = gfx.uNoise;
    shader.uniforms.uDirt = { value: amount };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 worn = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          worn = instanceMatrix * worn;
        #endif
        vWorn = (modelMatrix * worn).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorn; uniform sampler2D uNoise; uniform float uDirt;')
      .replace('#include <color_fragment>', /* glsl */ `
        #include <color_fragment>
        vec3 face = normalize(cross(dFdx(vWorn), dFdy(vWorn)));
        float top = smoothstep(0.45, 0.85, abs(face.y));
        vec2 wall = abs(face.x) > abs(face.z) ? vWorn.zy : vWorn.xy;
        float runs = textureLod(uNoise, vec2(wall.x / 9.0, wall.y / 45.0), 0.0).g;
        float blot = textureLod(uNoise, mix(wall, vWorn.xz, step(0.5, top)) / 9.0, 0.0).r;
        float grain = textureLod(uNoise, mix(wall, vWorn.xz, step(0.5, top)) / 2.3, 0.0).g;
        float dirt = (1.0 - top) * smoothstep(0.40, 0.85, runs) * 0.6 + smoothstep(1.6, 0.0, vWorn.y) * (0.35 + 0.5 * blot) + smoothstep(0.5, 0.8, blot) * 0.45;
        dirt = clamp(dirt, 0.0, 0.92) * uDirt;
        float grey = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(vec3(grey), diffuseColor.rgb, 1.0 - 0.22 * uDirt) * mix(0.86 + 0.28 * grain, 0.52 + 0.28 * grain, uDirt);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.30, 0.27, 0.24), dirt);`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
        #include <roughnessmap_fragment>
        float soaked = clamp(top * smoothstep(0.25, 0.6, blot) + (1.0 - top) * smoothstep(0.42, 0.7, runs) * 0.7, 0.0, 1.0);
        roughnessFactor = mix(max(roughnessFactor, 0.5), 0.2 + 0.25 * grain, soaked);`);
  };
  material.customProgramCacheKey = () => `${key}-grime`;
  return material;
}
