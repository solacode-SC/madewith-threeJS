import * as THREE from 'three'

export interface DitherSurfaceOptions {
  baseLuminance?: number
  shadowFloor?: number
  rimBoost?: number
  windStrength?: number
  aoBottom?: number
  aoTop?: number
  sharpMode?: boolean
  canopySculpt?: boolean
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uWindStrength;
  uniform float uCanopySculpt;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vLocalNormal;

  void main() {
    vec3 pos = position;
    vec4 worldPos = modelMatrix * vec4(pos, 1.0);

    // Subtle organic night breeze sway higher up in the tree
    if (uWindStrength > 0.0001) {
      float heightFactor = smoothstep(0.3, 4.2, worldPos.y);
      float swayX = sin(uTime * 1.15 + worldPos.y * 0.8 + worldPos.z * 0.7) * 0.055;
      float swayZ = cos(uTime * 0.92 + worldPos.x * 0.75 + worldPos.y * 0.5) * 0.04;
      worldPos.x += swayX * heightFactor * uWindStrength;
      worldPos.z += swayZ * heightFactor * uWindStrength;
    }

    vWorldPos = worldPos.xyz;
    vLocalPos = position;
    vLocalNormal = normalize(normal);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uBaseLuminance;
  uniform float uShadowFloor;
  uniform float uRimBoost;
  uniform float uAoBottom;
  uniform float uAoTop;
  uniform float uSharpMode;
  uniform float uCanopySculpt;
  uniform vec3 uLightDir;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vLocalNormal;

  // Lightweight 3D hash noise for scalloped foliage shadow edges
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);

    return mix(nxy0, nxy1, f.z);
  }

  void main() {
    if (uSharpMode > 0.5) {
      // Crisp 1-bit foreground bypass (G = 1.0 skips Bayer dithering)
      gl_FragColor = vec4(uBaseLuminance, 1.0, 1.0, 1.0);
      return;
    }

    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uLightDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Directional moonlight with soft wrap
    float ndl = dot(N, L);
    float wrapDiffuse = clamp((ndl + 0.35) / 1.35, 0.0, 1.0);

    // Vertical height gradient / canopy ambient occlusion
    float ao = smoothstep(uAoBottom, uAoTop, vWorldPos.y);

    float lum = mix(uShadowFloor, uBaseLuminance, wrapDiffuse * 0.72 + ao * 0.28);

    if (uCanopySculpt > 0.5) {
      // Per-lobe underside crescent shading to recreate the iconic dithered shadow arcs
      float lobeBottom = clamp(-vLocalNormal.y * 0.85 - vLocalNormal.x * 0.35, 0.0, 1.0);
      float lobeTopRight = clamp(vLocalNormal.y * 0.65 + vLocalNormal.x * 0.55 + vLocalNormal.z * 0.25, 0.0, 1.0);

      // Global canopy bias: bright solid cream on top-right, rich dithered ledges on left & underside
      float globalBias = smoothstep(-2.3, 1.6, vWorldPos.x * 0.55 + (vWorldPos.y - 2.3) * 0.85);

      // Subtle organic scallop variation
      float n = noise3D(vWorldPos * 2.15) * 0.14 - 0.07;

      // Combine into sculptural 1-bit-ready luminance
      lum = 0.26 + globalBias * 0.58 + lobeTopRight * 0.32 - lobeBottom * 0.56 + n;

      // Strong underside shelf shadow (creates the thick checkerboard band at bottom of canopy)
      float underBand = smoothstep(2.15, 1.28, vWorldPos.y);
      lum -= underBand * 0.42;

      // Push top-right crown to solid bright cream (> 0.96) just like the reference art
      float crownBoost = smoothstep(0.55, 0.92, globalBias) * smoothstep(2.0, 3.6, vWorldPos.y);
      lum += crownBoost * 0.28;

      // Deep shadowed underside cavity right above trunk
      float cavityDist = length((vWorldPos - vec3(0.05, 1.48, 0.0)) * vec3(0.75, 1.35, 0.85));
      float cavity = 1.0 - smoothstep(0.4, 1.35, cavityDist);
      lum -= cavity * 0.38;
    }

    // Subtle moonlight rim on silhouette edges facing the light
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);
    lum += fresnel * uRimBoost * smoothstep(-0.2, 0.6, ndl);

    lum = clamp(lum, 0.0, 1.0);

    // R = luminance for Bayer dithering, G = 0.0 (dithered), B = 1.0 (solid object mask)
    gl_FragColor = vec4(lum, 0.0, 1.0, 1.0);
  }
`

export function createDitherSurfaceMaterial(
  options: DitherSurfaceOptions = {},
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBaseLuminance: { value: options.baseLuminance ?? 0.96 },
      uShadowFloor: { value: options.shadowFloor ?? 0.08 },
      uRimBoost: { value: options.rimBoost ?? 0.14 },
      uWindStrength: { value: options.windStrength ?? 1.0 },
      uAoBottom: { value: options.aoBottom ?? 0.0 },
      uAoTop: { value: options.aoTop ?? 3.8 },
      uSharpMode: { value: options.sharpMode ? 1.0 : 0.0 },
      uCanopySculpt: { value: options.canopySculpt ? 1.0 : 0.0 },
      // Moonlight from upper-right-front
      uLightDir: { value: new THREE.Vector3(0.62, 0.72, 0.36).normalize() },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  })
}
