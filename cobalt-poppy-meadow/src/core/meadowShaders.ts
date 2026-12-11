import * as THREE from 'three';

const NOISE_GLSL = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise2D(p);
      p = rot * p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  float fbm5(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      v += a * noise2D(p);
      p = rot * p * 2.02 + vec2(3.1, 7.4);
      a *= 0.5;
    }
    return v;
  }

  // Soft analytical canopy shadow from the two sentinel trees + drifting clouds
  float computeMeadowShadow(vec3 worldPos, vec3 sunDir, float time) {
    vec2 sunXZ = normalize(sunDir.xz + vec2(0.0001));
    float sunSlope = max(0.32, sunDir.y);

    // Left sentinel tree shadow projection (-13.8, -17.5)
    vec2 leftCenter = vec2(-13.8, -17.5) - sunXZ * (5.8 / sunSlope);
    float leftDist = length(worldPos.xz - leftCenter);
    float leftShadow = smoothstep(3.2, 8.6, leftDist);

    // Right sentinel tree shadow projection (15.6, -21.2)
    vec2 rightCenter = vec2(15.6, -21.2) - sunXZ * (6.6 / sunSlope);
    float rightDist = length(worldPos.xz - rightCenter);
    float rightShadow = smoothstep(3.0, 8.2, rightDist);

    // Subtle dappled foliage break-up inside tree shadows
    float dapple = noise2D(worldPos.xz * 0.9 + vec2(time * 0.08, time * 0.05));
    float treeShadow = min(leftShadow, rightShadow);
    treeShadow = mix(0.46 + dapple * 0.16, 1.0, treeShadow);

    // Gentle drifting overhead cloud shadows across the valley
    float cloudPatch = fbm(worldPos.xz * 0.018 + vec2(time * 0.025, time * 0.012));
    float cloudShadow = mix(0.82, 1.0, smoothstep(0.38, 0.66, cloudPatch));

    return treeShadow * cloudShadow;
  }

  // Physically-inspired exponential aerial perspective with Mie sun-scattering
  vec3 applyAerialPerspective(
    vec3 color,
    vec3 worldPos,
    vec3 camPos,
    vec3 sunDir,
    vec3 fogColor,
    vec3 sunColor,
    float fogDensity
  ) {
    vec3 toFrag = worldPos - camPos;
    float dist = length(toFrag);
    vec3 rayDir = toFrag / max(dist, 0.0001);

    // Height-attenuated exponential fog (denser in valley lows, clearer higher up)
    float heightAtten = exp(-max(0.0, worldPos.y - 2.0) * 0.018);
    float fogAmount = 1.0 - exp(-pow(max(0.0, dist - 8.0) * fogDensity * mix(0.65, 1.0, heightAtten), 1.35));
    fogAmount = clamp(fogAmount, 0.0, 0.92);

    // Warm Mie forward-scattering glow toward the sun
    float sunAlign = max(0.0, dot(rayDir, normalize(sunDir)));
    vec3 scatteredFog = mix(fogColor, sunColor * 1.08, pow(sunAlign, 5.0) * 0.42);

    return mix(color, scatteredFog, fogAmount);
  }
`;

/**
 * 1. PHOTOREALISTIC INSTANCED BOTANICAL FLORA SHADER
 * - Zero-CPU-cost GPU wind with traveling meadow gusts + micro-flutter
 * - Wrap diffuse + soft velvet/waxy specular sheen
 * - Physically-inspired Subsurface Scattering (SSS) when backlit by the sun
 * - Ground-root contact ambient occlusion & soft tree/cloud shadows
 * - Mood-synchronized Rayleigh + Mie aerial perspective
 */
export function createInstancedFloraShaderMaterial(
  baseColorHex: string,
  darkRimHex: string
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uWindDir: { value: new THREE.Vector2(0.85, 0.52).normalize() },
      uSunDir: { value: new THREE.Vector3(0.42, 0.72, -0.55).normalize() },
      uSunColor: { value: new THREE.Color('#FFF8E7') },
      uAmbientColor: { value: new THREE.Color('#BFD4EC') },
      uFogColor: { value: new THREE.Color('#D4E2F0') },
      uFogDensity: { value: 0.0068 },
      uBaseColor: { value: new THREE.Color(baseColorHex) },
      uDarkRimColor: { value: new THREE.Color(darkRimHex) },
      uEmissiveGlow: { value: 0.08 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindStrength;
      uniform vec2 uWindDir;

      attribute vec3 color;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vInstanceColor;
      varying vec3 vVertexColor;
      varying vec2 vUv;
      varying float vHeight;

      void main() {
        vUv = uv;
        vHeight = position.y;
        vVertexColor = color;

        #ifdef USE_INSTANCING_COLOR
          vInstanceColor = instanceColor;
        #else
          vInstanceColor = vec3(1.0);
        #endif

        mat3 instMat3 = mat3(modelMatrix * instanceMatrix);
        vNormal = normalize(instMat3 * normal);

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);

        // Multi-scale natural meadow wind (rolling gust waves + delicate stem sway + petal flutter)
        float flex = pow(clamp(position.y / 1.15, 0.0, 1.35), 1.65);
        float travelingWave = sin(worldPos.x * 0.16 + worldPos.z * 0.12 - uTime * 1.45) * 0.5 + 0.5;
        float localSway = sin(uTime * 2.15 + worldPos.x * 0.45 + worldPos.z * 0.52);
        float microFlutter = sin(uTime * 5.2 + worldPos.x * 2.1 + position.x * 8.0) * 0.12;

        float disp = (localSway * 0.65 + travelingWave * 0.75 + microFlutter) * flex * uWindStrength * 0.17;
        worldPos.x += uWindDir.x * disp;
        worldPos.z += uWindDir.y * disp;
        worldPos.y -= abs(disp) * 0.22;

        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uDarkRimColor;
      uniform vec3 uSunColor;
      uniform vec3 uAmbientColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSunDir;
      uniform float uEmissiveGlow;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vInstanceColor;
      varying vec3 vVertexColor;
      varying vec2 vUv;
      varying float vHeight;

      ${NOISE_GLSL}

      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;

        vec3 v = normalize(cameraPosition - vWorldPos);
        vec3 l = normalize(uSunDir);

        // Combine albedo with natural per-instance & vertex color
        vec3 albedo = uBaseColor * vInstanceColor * vVertexColor;

        // Subtle botanical petal micro-venation & organic pigment variation
        float vein = noise2D(vec2(vUv.x * 26.0, vUv.y * 6.0));
        float microVar = noise2D(vWorldPos.xz * 2.4);
        albedo *= mix(0.92, 1.08, vein) * mix(0.94, 1.06, microVar);

        // Soft depth darkening near flower throat / stem base
        float coreBlend = smoothstep(0.0, 0.28, vUv.y);
        albedo = mix(mix(uDarkRimColor, albedo, 0.55), albedo, coreBlend);

        // Ground contact ambient occlusion (roots sit naturally in turf shadow)
        float groundAO = mix(0.44, 1.0, smoothstep(0.0, 0.42, vHeight));

        // Tree & drifting cloud shadow modulation
        float shadow = computeMeadowShadow(vWorldPos, l, uTime);

        // Physically-inspired soft wrap diffuse
        float NdotL = dot(n, l);
        float wrapDiff = clamp((NdotL + 0.28) / 1.28, 0.0, 1.0);

        // Hemisphere sky/ground indirect fill (cool sky above, warm mossy bounce below)
        float hemiFactor = n.y * 0.5 + 0.5;
        vec3 groundBounce = vec3(0.18, 0.25, 0.14);
        vec3 indirect = mix(groundBounce, uAmbientColor * 0.85, hemiFactor);

        // Translucency / Subsurface Scattering (SSS) through thin sunlit petals & grass tips
        vec3 backLightDir = normalize(l + n * 0.38);
        float sss = pow(clamp(dot(v, -backLightDir), 0.0, 1.0), 3.2);
        float heightMask = smoothstep(0.22, 0.95, vHeight);
        vec3 sssColor = albedo * uSunColor * (sss * 0.85 + 0.12) * heightMask * shadow;

        // Delicate velvet/dew Fresnel specular sheen
        vec3 h = normalize(l + v);
        float spec = pow(max(0.0, dot(n, h)), 28.0) * 0.18 * shadow * heightMask;
        float fresnelVelvet = pow(1.0 - max(0.0, dot(n, v)), 3.2) * 0.16 * heightMask;

        vec3 lit = albedo * (indirect * groundAO + uSunColor * wrapDiff * 1.15 * shadow);
        lit += sssColor * 0.65;
        lit += uSunColor * spec + mix(albedo, uAmbientColor, 0.5) * fresnelVelvet;
        lit += albedo * uEmissiveGlow * 0.45 * heightMask;

        vec3 finalColor = applyAerialPerspective(
          lit,
          vWorldPos,
          cameraPosition,
          l,
          uFogColor,
          uSunColor,
          uFogDensity
        );

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

/**
 * 2. PHOTOREALISTIC INSTANCED TREE FOLIAGE SHADER
 * Renders dense, natural sunlit leaf clusters with:
 * - Procedural leaf silhouette alpha-cutout (organic jagged leaf spray, zero boxy cards)
 * - Deep inner-crown ambient occlusion + sunlit outer-tip translucency (SSS)
 * - Natural gentle breeze rustling
 */
export function createRealisticLeafClusterMaterial(
  baseLeafHex: string,
  sunlitLeafHex: string,
  shadowLeafHex: string
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uSunDir: { value: new THREE.Vector3(0.42, 0.72, -0.55).normalize() },
      uSunColor: { value: new THREE.Color('#FFF8E7') },
      uAmbientColor: { value: new THREE.Color('#BFD4EC') },
      uFogColor: { value: new THREE.Color('#D4E2F0') },
      uFogDensity: { value: 0.0068 },
      uBaseLeaf: { value: new THREE.Color(baseLeafHex) },
      uSunlitLeaf: { value: new THREE.Color(sunlitLeafHex) },
      uShadowLeaf: { value: new THREE.Color(shadowLeafHex) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindStrength;

      attribute vec3 color;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying vec3 vVertexColor;
      varying vec3 vInstanceColor;

      void main() {
        vUv = uv;
        vVertexColor = color;

        #ifdef USE_INSTANCING_COLOR
          vInstanceColor = instanceColor;
        #else
          vInstanceColor = vec3(1.0);
        #endif

        mat3 instMat3 = mat3(modelMatrix * instanceMatrix);
        vNormal = normalize(instMat3 * normal);

        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);

        // Organic branch & leaf rustling
        float rustle = sin(uTime * 1.9 + worldPos.x * 1.1 + worldPos.y * 0.9 + worldPos.z * 0.8) * 0.085;
        float leafFlutter = sin(uTime * 4.4 + worldPos.x * 3.5 + worldPos.z * 3.1) * 0.025;
        worldPos.x += (rustle + leafFlutter) * uWindStrength;
        worldPos.y += rustle * 0.35 * uWindStrength;
        worldPos.z += (rustle * 0.6 - leafFlutter) * uWindStrength;

        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAmbientColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uBaseLeaf;
      uniform vec3 uSunlitLeaf;
      uniform vec3 uShadowLeaf;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying vec3 vVertexColor;
      varying vec3 vInstanceColor;

      ${NOISE_GLSL}

      void main() {
        // Sculpted botanical leaf-spray alpha mask (5-leaflet organic cluster)
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float angle = atan(p.y, p.x);
        float leafLobes = 0.68 + 0.24 * cos(angle * 5.0 + 0.4) + 0.10 * sin(angle * 11.0);
        float microEdge = noise2D(vUv * 12.0 + vWorldPos.xy * 0.5) * 0.16;
        if (r > leafLobes + microEdge) discard;

        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vWorldPos);
        vec3 l = normalize(uSunDir);

        // Subtle leaf-vein normal variation
        float leafTex = fbm(vUv * 8.0 + vWorldPos.xz * 0.7);
        float NdotL = clamp((dot(n, l) + 0.35) / 1.35, 0.0, 1.0);

        // vVertexColor.r encodes radial canopy ambient occlusion (0.35 inner core -> 1.0 outer crown)
        float crownAO = clamp(vVertexColor.r, 0.32, 1.0);

        vec3 leafCol = mix(uShadowLeaf, uBaseLeaf, smoothstep(0.28, 0.78, crownAO * (0.75 + leafTex * 0.45)));
        leafCol = mix(leafCol, uSunlitLeaf, smoothstep(0.45, 0.92, NdotL * crownAO) * 0.78);
        leafCol *= vInstanceColor;

        // Sunlit translucent foliage backscatter (SSS)
        float backLight = pow(clamp(dot(v, -l), 0.0, 1.0), 2.8);
        vec3 sss = uSunlitLeaf * uSunColor * backLight * crownAO * 0.65;

        // Sky hemisphere fill + direct sunlight
        float hemi = n.y * 0.5 + 0.5;
        vec3 indirect = mix(vec3(0.08, 0.12, 0.14), uAmbientColor * 0.78, hemi);

        // Soft specular leaf cuticle glint
        vec3 h = normalize(l + v);
        float spec = pow(max(0.0, dot(n, h)), 22.0) * 0.14 * crownAO;

        vec3 lit = leafCol * (indirect * crownAO + uSunColor * NdotL * 1.1 * crownAO) + sss + uSunColor * spec;

        vec3 finalColor = applyAerialPerspective(
          lit,
          vWorldPos,
          cameraPosition,
          l,
          uFogColor,
          uSunColor,
          uFogDensity
        );

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

/**
 * 2B. SHADED INNER CANOPY VOLUME SHADER (gives dense depth inside tree crowns)
 */
export function createIndigoCanopyShaderMaterial(foliageColorHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.42, 0.72, -0.55).normalize() },
      uSunColor: { value: new THREE.Color('#FFF8E7') },
      uAmbientColor: { value: new THREE.Color('#BFD4EC') },
      uFogColor: { value: new THREE.Color('#D4E2F0') },
      uFogDensity: { value: 0.0068 },
      uCanopyColor: { value: new THREE.Color(foliageColorHex) },
      uDeepNavyShadow: { value: new THREE.Color('#091322') },
      uHighlightDab: { value: new THREE.Color('#2B6CB0') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 color;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vVertexColor;

      void main() {
        vVertexColor = color;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);

        float sway = sin(worldPos.y * 0.4 + uTime * 1.15) * 0.07;
        worldPos.x += sway;
        worldPos.z += sway * 0.5;

        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAmbientColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uCanopyColor;
      uniform vec3 uDeepNavyShadow;
      uniform vec3 uHighlightDab;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vVertexColor;

      ${NOISE_GLSL}

      void main() {
        vec3 n = normalize(vNormal);
        vec3 l = normalize(uSunDir);

        float leafNoise = fbm(vWorldPos.xz * 2.4 + vWorldPos.y * 1.8);
        float NdotL = clamp((dot(n, l) + 0.25) / 1.25, 0.0, 1.0);

        vec3 base = mix(uDeepNavyShadow, uCanopyColor, smoothstep(0.15, 0.85, NdotL * 0.7 + leafNoise * 0.45));
        base = mix(base, uHighlightDab, smoothstep(0.62, 0.96, NdotL * leafNoise) * 0.55);
        base *= mix(0.65, 1.05, vVertexColor.r);

        float hemi = n.y * 0.5 + 0.5;
        vec3 indirect = mix(vec3(0.06, 0.1, 0.14), uAmbientColor * 0.68, hemi);
        vec3 lit = base * (indirect + uSunColor * NdotL * 0.92);

        vec3 finalColor = applyAerialPerspective(
          lit,
          vWorldPos,
          cameraPosition,
          l,
          uFogColor,
          uSunColor,
          uFogDensity
        );

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}

/**
 * 3. PHOTOREALISTIC FURROWED BARK & MOSSY BASE TRUNK SHADER
 */
export function createTrunkShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.42, 0.72, -0.55).normalize() },
      uSunColor: { value: new THREE.Color('#FFF8E7') },
      uAmbientColor: { value: new THREE.Color('#BFD4EC') },
      uFogColor: { value: new THREE.Color('#D4E2F0') },
      uFogDensity: { value: 0.0068 },
      uTrunkBase: { value: new THREE.Color('#C8BEB0') },
      uTrunkKnot: { value: new THREE.Color('#4B4339') },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vVertexColor;

      void main() {
        vVertexColor = color;
        vLocalPos = position;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAmbientColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uTrunkBase;
      uniform vec3 uTrunkKnot;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vVertexColor;

      ${NOISE_GLSL}

      void main() {
        vec3 n = normalize(vNormal);
        vec3 l = normalize(uSunDir);

        // Anisotropic vertical bark furrows + birch/alder lenticels
        float angle = atan(vLocalPos.z, vLocalPos.x);
        float furrow = fbm(vec2(angle * 4.5, vLocalPos.y * 1.8));
        float lenticel = noise2D(vec2(angle * 2.2, vLocalPos.y * 14.0));
        float fineGrain = noise2D(vec2(angle * 16.0, vLocalPos.y * 9.0));

        vec3 barkColor = uTrunkBase * vVertexColor;
        barkColor = mix(barkColor, uTrunkKnot, smoothstep(0.32, 0.78, furrow) * 0.62);
        barkColor = mix(barkColor, uTrunkKnot * 0.65, smoothstep(0.76, 0.92, lenticel) * 0.55);
        barkColor *= mix(0.9, 1.08, fineGrain);

        // Natural moss & root dampness near ground base
        float mossMask = smoothstep(1.35, 0.0, vLocalPos.y) * smoothstep(0.35, 0.72, fbm(vWorldPos.xz * 2.5 + vLocalPos.y));
        barkColor = mix(barkColor, vec3(0.22, 0.31, 0.16), mossMask * 0.7);

        // Canopy self-shadowing on upper trunk
        float canopyShade = mix(1.0, 0.58, smoothstep(2.4, 5.2, vLocalPos.y));
        float NdotL = clamp((dot(n, l) + 0.22) / 1.22, 0.0, 1.0);
        float hemi = n.y * 0.5 + 0.5;
        vec3 indirect = mix(vec3(0.14, 0.18, 0.12), uAmbientColor * 0.72, hemi);

        vec3 lit = barkColor * (indirect + uSunColor * NdotL * 1.05 * canopyShade);

        vec3 finalColor = applyAerialPerspective(
          lit,
          vWorldPos,
          cameraPosition,
          l,
          uFogColor,
          uSunColor,
          uFogDensity
        );

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}

/**
 * 4. PHOTOREALISTIC ROLLING MEADOW TURF & NATURAL EARTHEN FOOTPATH SHADER
 * - Multi-octave organic meadow soil, clover/fescue turf, dry golden ridge grass
 * - Detailed limestone-gravel & packed-earth winding path with pebble micro-relief
 * - Soft analytical tree canopy shadows + drifting cloud shadows
 * - Physically-inspired aerial perspective
 */
export function createMeadowTerrainShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.42, 0.72, -0.55).normalize() },
      uSunColor: { value: new THREE.Color('#FFF8E7') },
      uAmbientColor: { value: new THREE.Color('#BFD4EC') },
      uFogColor: { value: new THREE.Color('#D4E2F0') },
      uFogDensity: { value: 0.0068 },
      uSageGreen: { value: new THREE.Color('#4A6938') },
      uCeladon: { value: new THREE.Color('#6E8C4A') },
      uChartreuse: { value: new THREE.Color('#8BA254') },
      uOliveDeep: { value: new THREE.Color('#2E4524') },
      uChalkPath: { value: new THREE.Color('#D9CEB8') },
      uChalkPathEdge: { value: new THREE.Color('#9E9279') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAmbientColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uSageGreen;
      uniform vec3 uCeladon;
      uniform vec3 uChartreuse;
      uniform vec3 uOliveDeep;
      uniform vec3 uChalkPath;
      uniform vec3 uChalkPathEdge;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      ${NOISE_GLSL}

      float getPathDistance(vec2 p) {
        float z = p.y;
        float pathCenterX = 0.5 + sin(z * 0.08) * 1.4 + cos(z * 0.035) * 0.8;
        return abs(p.x - pathCenterX);
      }

      void main() {
        vec3 n = normalize(vNormal);
        vec3 l = normalize(uSunDir);
        vec3 v = normalize(cameraPosition - vWorldPos);

        // Multi-scale natural meadow biome patches (no artificial stripes)
        float macroPatch = fbm(vWorldPos.xz * 0.045);
        float midClump = fbm(vWorldPos.xz * 0.24);
        float microTurf = noise2D(vWorldPos.xz * 3.8);
        float fineSoil = noise2D(vWorldPos.xz * 14.0);

        // Blend lush valley grass, sunlit hilltop meadow, and deeper shaded slope moss
        float slope = clamp(1.0 - n.y, 0.0, 1.0);
        vec3 grassColor = mix(uOliveDeep, uSageGreen, smoothstep(0.22, 0.78, macroPatch));
        grassColor = mix(grassColor, uCeladon, smoothstep(0.35, 0.82, midClump) * 0.65);
        grassColor = mix(grassColor, uChartreuse, smoothstep(0.45, 0.88, macroPatch * (1.0 - slope * 1.8)) * 0.52);

        // Subtle earthy soil & clover variation on steep slopes
        vec3 richEarth = vec3(0.32, 0.27, 0.20);
        grassColor = mix(grassColor, richEarth, smoothstep(0.18, 0.52, slope) * 0.35);

        // Subtle distant wildflower color dapple on mid/far hills so rolling hills feel alive
        float farHillMask = smoothstep(-14.0, -45.0, vWorldPos.z);
        float blueDapple = smoothstep(0.76, 0.90, noise2D(vWorldPos.xz * 0.75));
        grassColor = mix(grassColor, vec3(0.24, 0.40, 0.76), blueDapple * farHillMask * 0.32);

        // Fine turf micro-detail
        grassColor *= mix(0.86, 1.12, microTurf * 0.65 + fineSoil * 0.35);

        // Winding natural limestone-gravel & packed-earth footpath
        float pathDist = getPathDistance(vWorldPos.xz);
        float edgeJitter = (fbm(vWorldPos.xz * 0.95) - 0.5) * 0.52;
        float d = pathDist + edgeJitter;

        float pathCore = smoothstep(1.18, 0.22, d);
        float pathShoulder = smoothstep(1.85, 0.88, d);
        float pathVisible = smoothstep(-85.0, -60.0, vWorldPos.z);

        // Gravel pebbles & compacted center tread
        float pebble = noise2D(vWorldPos.xz * 16.0);
        float coarseGravel = noise2D(vWorldPos.xz * 5.2);
        vec3 gravelColor = mix(uChalkPathEdge, uChalkPath, smoothstep(0.25, 0.82, coarseGravel));
        gravelColor *= mix(0.84, 1.14, pebble);
        // Slightly warmer, compacted dirt along the center tread
        gravelColor = mix(gravelColor, uChalkPathEdge * 0.86, smoothstep(0.45, 0.0, pathDist) * 0.25);

        vec3 groundColor = grassColor;
        groundColor = mix(groundColor, uChalkPathEdge * 0.85, pathShoulder * pathVisible * 0.72);
        groundColor = mix(groundColor, gravelColor, pathCore * pathVisible);

        // Micro normal perturbation for crisp sunlight catch on gravel & turf
        float hL = noise2D((vWorldPos.xz + vec2(-0.08, 0.0)) * 8.0);
        float hR = noise2D((vWorldPos.xz + vec2(0.08, 0.0)) * 8.0);
        float hD = noise2D((vWorldPos.xz + vec2(0.0, -0.08)) * 8.0);
        float hU = noise2D((vWorldPos.xz + vec2(0.0, 0.08)) * 8.0);
        float bumpScale = mix(0.14, 0.26, pathCore * pathVisible);
        vec3 perturbedN = normalize(n + vec3((hL - hR) * bumpScale, 0.0, (hD - hU) * bumpScale));

        // Direct sunlight + soft analytical tree & cloud shadows
        float shadow = computeMeadowShadow(vWorldPos, l, uTime);
        float NdotL = clamp((dot(perturbedN, l) + 0.12) / 1.12, 0.0, 1.0);

        // Subtle dry-limestone quartz sparkle on path
        vec3 hVec = normalize(l + v);
        float pathSpec = pow(max(0.0, dot(perturbedN, hVec)), 26.0) * 0.14 * pathCore * pathVisible * shadow;

        // Sky hemisphere indirect bounce
        float hemi = perturbedN.y * 0.5 + 0.5;
        vec3 indirect = mix(vec3(0.14, 0.19, 0.11), uAmbientColor * 0.74, hemi);

        vec3 lit = groundColor * (indirect + uSunColor * NdotL * 1.18 * shadow) + uSunColor * pathSpec;

        vec3 finalColor = applyAerialPerspective(
          lit,
          vWorldPos,
          cameraPosition,
          l,
          uFogColor,
          uSunColor,
          uFogDensity
        );

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}

/**
 * 5. PHOTOREALISTIC ATMOSPHERIC SKY & VOLUMETRIC-LOOK CUMULUS CLOUDS
 * - Physical Rayleigh zenith-to-horizon gradient
 * - Warm Mie solar aureole & crisp sun disc
 * - 3D-projected layered FBM cumulus clouds with directional sun-side highlights & shaded bases
 */
export function createPainterlySkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.42, 0.72, -0.55).normalize() },
      uSunColor: { value: new THREE.Color('#FFF8E7') },
      uTopColor: { value: new THREE.Color('#3B73B9') },
      uMidColor: { value: new THREE.Color('#8FB8E0') },
      uCloudWhite: { value: new THREE.Color('#FFFFFF') },
      uCloudGrey: { value: new THREE.Color('#A8BBD0') },
      uHorizonColor: { value: new THREE.Color('#E8EFF5') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uCloudWhite;
      uniform vec3 uCloudGrey;
      uniform vec3 uHorizonColor;

      varying vec3 vWorldPos;

      ${NOISE_GLSL}

      void main() {
        vec3 dir = normalize(vWorldPos);
        vec3 sun = normalize(uSunDir);
        float elev = max(0.0, dir.y);

        // Smooth Rayleigh zenith-to-horizon sky dome
        vec3 sky = mix(uHorizonColor, uMidColor, pow(smoothstep(0.0, 0.36, elev), 0.72));
        sky = mix(sky, uTopColor, pow(smoothstep(0.22, 0.92, elev), 0.85));

        // Mie forward scattering solar glow + crisp sun disc
        float sunDot = max(0.0, dot(dir, sun));
        float mieHalo = pow(sunDot, 7.0) * 0.42 + pow(sunDot, 48.0) * 0.55;
        float sunDisc = smoothstep(0.9985, 0.9996, sunDot) * 2.2;
        sky += uSunColor * (mieHalo + sunDisc) * smoothstep(-0.05, 0.08, dir.y);

        // Perspective-projected cumulus cloud layer (realistic depth toward horizon)
        if (dir.y > 0.01) {
          vec2 cloudUv = dir.xz / (dir.y + 0.22);
          vec2 drift = vec2(uTime * 0.0085, uTime * 0.0035);

          float cBase = fbm5(cloudUv * 0.55 + drift);
          float cDetail = fbm(cloudUv * 1.45 - drift * 0.6);
          float density = smoothstep(0.42, 0.78, cBase * 0.72 + cDetail * 0.36);

          // Sample slightly toward sun for realistic self-shadowing on cloud undersides
          vec2 sunStep = sun.xz * 0.14;
          float cLitSample = fbm(cloudUv * 0.55 + drift + sunStep);
          float cloudLit = clamp((cBase - cLitSample) * 2.6 + 0.58, 0.0, 1.0);

          vec3 cloudCol = mix(uCloudGrey, uCloudWhite, smoothstep(0.18, 0.85, cloudLit));
          // Silver lining glow on clouds near the sun
          cloudCol += uSunColor * pow(sunDot, 5.0) * (1.0 - density * 0.55) * 0.55;

          // Fade clouds smoothly into horizon mist
          float horizonFade = smoothstep(0.01, 0.22, dir.y);
          sky = mix(sky, cloudCol, density * horizonFade * 0.88);
        }

        // Subtle warm atmospheric horizon band
        float horizonBand = exp(-abs(dir.y) * 14.0);
        sky = mix(sky, uHorizonColor, horizonBand * 0.35);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

/**
 * 6. PHOTOREALISTIC DISTANT MOUNTAIN RIDGES SHADER
 * - Forested lower slopes, alpine meadow mid-bands, exposed granite rock ridges
 * - True Rayleigh + Mie atmospheric perspective blending into the sky
 */
export function createMountainRidgeShaderMaterial(
  baseRockHex: string,
  forestHex: string,
  hazeStrength: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.42, 0.72, -0.55).normalize() },
      uSunColor: { value: new THREE.Color('#FFF8E7') },
      uAmbientColor: { value: new THREE.Color('#BFD4EC') },
      uFogColor: { value: new THREE.Color('#D4E2F0') },
      uFogDensity: { value: 0.0068 },
      uRockColor: { value: new THREE.Color(baseRockHex) },
      uForestColor: { value: new THREE.Color(forestHex) },
      uHazeStrength: { value: hazeStrength },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorldPos;

      void main() {
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAmbientColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uRockColor;
      uniform vec3 uForestColor;
      uniform float uHazeStrength;

      varying vec3 vNormal;
      varying vec3 vWorldPos;

      ${NOISE_GLSL}

      void main() {
        vec3 n = normalize(vNormal);
        vec3 l = normalize(uSunDir);

        float rockNoise = fbm(vWorldPos.xz * 0.035);
        float slope = clamp(1.0 - n.y, 0.0, 1.0);

        // Forested lower slopes -> exposed granite rock on steep ridges
        vec3 col = mix(uForestColor, uRockColor, smoothstep(0.14, 0.45, slope + rockNoise * 0.25));

        // Subtle alpine mist / light limestone crests on highest peaks
        float peakHighlight = smoothstep(42.0, 74.0, vWorldPos.y) * smoothstep(0.3, 0.75, n.y);
        col = mix(col, vec3(0.84, 0.87, 0.90), peakHighlight * 0.45);

        float NdotL = clamp((dot(n, l) + 0.15) / 1.15, 0.0, 1.0);
        vec3 lit = col * (uAmbientColor * 0.65 + uSunColor * NdotL * 0.95);

        // Strong atmospheric aerial perspective for deep mountain scale
        vec3 finalColor = applyAerialPerspective(
          lit,
          vWorldPos,
          cameraPosition,
          l,
          uFogColor,
          uSunColor,
          uFogDensity * uHazeStrength
        );

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}
