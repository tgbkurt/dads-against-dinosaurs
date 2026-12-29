// Volumetric fog. The camera always looks down, so rays only march through the thin ground layer:
// 14 steps at half resolution are enough (less on lower graphics levels). Moon shadows, lamps, flashlight and muzzle flash light it.
import { useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';
import { fogNoise } from './noise.js';
import { gfx, LAMPS, LOOK } from './look.js';
import { quality } from './quality.js';

const march = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uDepth; uniform mat4 uInverse; uniform vec3 uEye;
  uniform highp sampler3D uFogNoise; uniform float uTime, uDensity, uTop; uniform vec3 uMist;
  uniform vec4 uLampPos[${LAMPS + 1}]; uniform vec3 uLampColor[${LAMPS + 1}];
  uniform sampler2DShadow uMoonMap; uniform mat4 uMoonMatrix; uniform vec3 uMoonColor; uniform float uMoonOn;
  uniform vec3 uTorchPos, uTorchDir, uTorchColor;
  uniform int uSteps;
  void main() {
    vec4 far = uInverse * vec4(vUv * 2.0 - 1.0, texture2D(uDepth, vUv).r * 2.0 - 1.0, 1.0);
    vec3 end = far.xyz / far.w, ray = end - uEye;
    float dist = length(ray);
    ray /= dist;
    float t0 = max(0.0, (uTop - uEye.y) / ray.y), t1 = min(dist, (0.0 - uEye.y) / ray.y);
    if (t1 <= t0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    float dt = (t1 - t0) / float(uSteps);
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec3 light = vec3(0.0);
    float through = 1.0;
    for (int i = 0; i < 14; i++) {
      if (i >= uSteps) break;
      vec3 p = uEye + ray * (t0 + (float(i) + jitter) * dt);
      float n = texture(uFogNoise, p * vec3(0.045, 0.09, 0.045) + vec3(0.016, -0.006, 0.010) * uTime).r * 0.65
              + texture(uFogNoise, p * vec3(0.13, 0.2, 0.13) - vec3(0.021, 0.012, -0.017) * uTime).r * 0.35;
      float h = clamp(p.y / uTop, 0.0, 1.0);
      // three layers: a heavy blanket on the ground, torn banks above it and a thin even haze
      float bank = texture(uFogNoise, p * vec3(0.022, 0.05, 0.03) + vec3(-0.012, 0.0, 0.009) * uTime + 0.4).r;
      float density = uDensity * ((1.0 - h) * (1.0 - h) * (1.0 - h) * smoothstep(0.36, 0.72, n) * 3.0
        + smoothstep(0.52, 0.8, bank) * smoothstep(0.1, 0.35, h) * smoothstep(1.0, 0.55, h) * 1.3 + 0.10 * (1.0 - h));
      vec3 s = uMist * 0.045;
      if (uMoonOn > 0.5) {
        vec4 c = uMoonMatrix * vec4(p, 1.0);
        s += uMoonColor * texture(uMoonMap, vec3(c.xy, c.z - 0.002));
      }
      for (int k = 0; k < ${LAMPS + 1}; k++) {
        vec3 d = uLampPos[k].xyz - p;
        float r2 = dot(d, d), w = max(0.0, 1.0 - r2 / (uLampPos[k].w * uLampPos[k].w));
        s += uLampColor[k] * w * w / (r2 + 0.8);
      }
      vec3 d = p - uTorchPos;
      float r = length(d), cone = smoothstep(0.86, 0.97, dot(d / r, uTorchDir));
      s += uTorchColor * cone * max(0.0, 1.0 - r / 14.0) / (1.0 + r * 0.6);
      float fade = exp(-density * dt);
      light += through * (1.0 - fade) * s;
      through *= fade;
    }
    gl_FragColor = vec4(light, through);
  }`;

// Depth-aware upscale of the half-resolution fog: no bleeding over edges, no grain.
const composite = /* glsl */ `
  uniform sampler2D uFog; uniform vec2 uTexel;
  float metres(float d) { return perspectiveDepthToViewZ(d, cameraNear, cameraFar); }
  void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
    float z = metres(depth), total = 0.0;
    vec4 fog = vec4(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 at = uv + vec2(float(x), float(y)) * uTexel;
      float w = 1.0 / (0.05 + abs(metres(readDepth(at)) - z));
      fog += texture2D(uFog, at) * w;
      total += w;
    }
    fog /= total;
    outputColor = vec4(inputColor.rgb * fog.a + fog.rgb, inputColor.a);
  }`;

class FogEffect extends Effect {
  constructor(camera) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    super('VolumeFog', composite, {
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map([['uFog', new THREE.Uniform(rt.texture)], ['uTexel', new THREE.Uniform(new THREE.Vector2())]]),
    });
    this.rt = rt;
    this.view = camera;
    this.material = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, fragmentShader: march,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      uniforms: {
        uDepth: { value: null }, uInverse: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() },
        uFogNoise: { value: fogNoise() }, uTime: gfx.uTime, uSteps: { value: quality().fog }, uDensity: { value: LOOK.fog }, uTop: { value: LOOK.fogTop }, uMist: { value: new THREE.Color(LOOK.mist) },
        uLampPos: { value: gfx.lampPos }, uLampColor: { value: gfx.lampColor },
        uMoonMap: { value: null }, uMoonMatrix: { value: new THREE.Matrix4() }, uMoonColor: { value: new THREE.Color('#93b2ea').multiplyScalar(0.07) }, uMoonOn: { value: 0 },
        uTorchPos: { value: new THREE.Vector3() }, uTorchDir: { value: new THREE.Vector3(0, 0, 1) }, uTorchColor: { value: new THREE.Color('#ffe2b0').multiplyScalar(1.6) },
      },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.stage = new THREE.Scene().add(this.quad);
    this.lens = new THREE.Camera();
  }

  setDepthTexture(texture) { this.material.uniforms.uDepth.value = texture; }

  setSize(w, h) {
    const s = quality().fogScale;
    this.rt.setSize(Math.ceil(w / s), Math.ceil(h / s));
    this.uniforms.get('uTexel').value.set(s / w, s / h);
  }

  update(renderer) {
    const u = this.material.uniforms, { view } = this;
    u.uInverse.value.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse).invert();
    u.uEye.value.setFromMatrixPosition(view.matrixWorld);
    const map = gfx.moon?.shadow.map;
    u.uMoonOn.value = map ? 1 : 0;
    if (map) {
      u.uMoonMap.value = map.depthTexture;
      u.uMoonMatrix.value.copy(gfx.moon.shadow.matrix);
    }
    if (gfx.torch) {
      u.uTorchPos.value.setFromMatrixPosition(gfx.torch.matrixWorld);
      u.uTorchDir.value.setFromMatrixPosition(gfx.torch.target.matrixWorld).sub(u.uTorchPos.value).normalize();
    }
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(this.rt);
    renderer.render(this.stage, this.lens);
    renderer.setRenderTarget(before);
  }

  dispose() {
    super.dispose();
    this.rt.dispose();
    this.material.dispose();
  }
}

export function VolumeFog() {
  const camera = useThree((s) => s.camera);
  const effect = useMemo(() => new FogEffect(camera), [camera]);
  return <primitive object={effect} />;
}
