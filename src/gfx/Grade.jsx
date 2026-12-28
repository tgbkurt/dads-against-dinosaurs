// Colour grading after tone mapping: cold drained shadows, warm highlights kept rich, film contrast, faint grain.
import { useMemo } from 'react';
import { Effect } from 'postprocessing';
import { MAP } from '../level/maps/index.js';
import { USE } from './look.js';

const fragment = /* glsl */ `
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = pow(clamp(inputColor.rgb, 0.0, 1.0), vec3(1.0 / 2.2));
    float warm = smoothstep(0.02, 0.24, c.r - c.b);
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, mix(0.68, 1.08, warm));
    c += vec3(-0.010, 0.003, 0.018) * (1.0 - l) * (1.0 - l) + vec3(0.030, 0.010, -0.024) * l * l;
    c = clamp(c, 0.0, 1.0);
    c = mix(c, c * c * (3.0 - 2.0 * c), 0.30);
    c += (fract(sin(dot(gl_FragCoord.xy + fract(time) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.022;
    outputColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(2.2)), inputColor.a);
  }`;

export function Grade() {
  const effect = useMemo(() => new Effect('Grade', fragment), []);
  return MAP && USE.grade ? <primitive object={effect} /> : <></>;
}
