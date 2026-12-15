import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { HALLWAY, MEADOW_PATCHES, MOOD_THEMES, type MoodPresetId } from './palette'

const FLOOR_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const FLOOR_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uFloorColor;
  uniform vec3 uFloorDark;
  uniform vec3 uSunWoodColor;
  uniform vec3 uSunColor;
  uniform vec3 uGrassBright;
  uniform vec3 uGrassMid;
  uniform vec3 uGrassEdge;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform vec4 uPatches[10]; // x, z, rx, rz
  uniform vec3 uRippleOrigin;
  uniform float uRippleAge;

  varying vec3 vWorldPos;
  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec2 xz = vWorldPos.xz;

    // ---- Realistic Staggered Hardwood School Floorboards ----
    // Narrow planks running horizontally across corridor width (matching artwork + realistic joinery)
    float rowFreq = 4.6;
    float rowIdx = floor(xz.y * rowFreq);
    float rowFrac = fract(xz.y * rowFreq);

    // Running-bond staggered butt-joints along X
    float stagger = hash12(vec2(rowIdx, 19.3)) * 2.4;
    float colFreq = 0.58;
    float colCoord = (xz.x + stagger) * colFreq;
    float colIdx = floor(colCoord);
    float colFrac = fract(colCoord);

    // Crisp beveled seams between planks (both horizontal and butt-joints)
    float seamZ = smoothstep(0.0, 0.07, rowFrac) * (1.0 - smoothstep(0.92, 1.0, rowFrac));
    float seamX = smoothstep(0.0, 0.025, colFrac) * (1.0 - smoothstep(0.975, 1.0, colFrac));
    float plankMask = seamZ * seamX;

    // Subtle sunlit micro-bevel catch on upper edge of each plank
    float bevelHighlight = smoothstep(0.06, 0.14, rowFrac) * (1.0 - smoothstep(0.14, 0.25, rowFrac));

    // Per-board tonal variation + anisotropic wood grain fibers & subtle knots
    float boardId = hash12(vec2(rowIdx, colIdx + 7.1));
    float plankTone = (boardId - 0.5) * 0.18;
    float fiberBase = noise2(vec2(xz.x * 2.4 + boardId * 11.0, xz.y * 28.0));
    float fiberFine = sin((xz.y * 52.0 + fiberBase * 5.2 + boardId * 8.0)) * 0.5 + 0.5;
    float grain = (fiberBase * 0.65 + fiberFine * 0.35 - 0.5) * 0.14;

    // Subtle worn central walkway patina (slightly brighter, smoother center where students walked)
    float wearPath = exp(-pow(xz.x * 0.62, 2.0));

    vec3 wood = mix(uFloorDark, uFloorColor, clamp(0.62 + plankTone + grain + wearPath * 0.08, 0.0, 1.0));
    wood += vec3(0.055, 0.038, 0.032) * bevelHighlight * plankMask;
    wood = mix(uFloorDark * 0.62, wood, plankMask);

    // Wall-edge ambient occlusion
    float wallAO = 1.0 - smoothstep(1.85, 2.72, abs(xz.x));
    wood *= mix(0.66, 1.0, wallAO);

    // ---- Evaluate Sunlit Meadow Pools & Window Light Halos ----
    float grassMask = 0.0;
    float mossMask = 0.0;
    float soilMask = 0.0;
    float haloMask = 0.0;
    float dapple = 0.0;
    float mullionShadow = 1.0;

    for (int i = 0; i < 10; i++) {
      vec4 p = uPatches[i];
      vec2 d = (xz - p.xy) / p.zw;
      float r = length(d);

      float ang = atan(d.y, d.x);
      float wobble =
        sin(ang * 7.0 + float(i) * 2.1) * 0.042 +
        cos(ang * 13.0 - float(i) * 1.4) * 0.025 +
        (noise2(xz * 3.8 + float(i)) - 0.5) * 0.10;

      float rWob = r + wobble;

      // Wide warm golden sunlight pool spilled across surrounding floorboards
      float h = 1.0 - smoothstep(0.88, 1.62, r + wobble * 0.45);
      if (h > haloMask) {
        haloMask = h;
        // Subtle projected window mullion bars across the sunlit wooden floor
        float bar1 = smoothstep(0.06, 0.14, abs(d.y + 0.15));
        float bar2 = smoothstep(0.05, 0.12, abs(d.x - 0.25));
        mullionShadow = mix(1.0, 0.86 + 0.14 * bar1 * bar2, h);
      }

      // Dark rich damp soil/crevice ring where grass roots break up through wood
      float s = (1.0 - smoothstep(0.95, 1.12, rWob)) * smoothstep(0.82, 0.96, rWob);
      soilMask = max(soilMask, s);

      // Mossy olive-green transition border
      float m = 1.0 - smoothstep(0.94, 1.18, rWob);
      mossMask = max(mossMask, m);

      // Crisp inner vibrant sunlit grass pool
      float g = 1.0 - smoothstep(0.88, 0.99, rWob);
      grassMask = max(grassMask, g);

      float dp = 1.0 - smoothstep(0.0, 0.74, r);
      dapple = max(dapple, dp);
    }

    // Creeping baseboard moss along left and right edges
    float edgeMossNoise = noise2(vec2(xz.x * 2.6, xz.y * 1.15));
    float sideMoss = smoothstep(2.05, 2.68, abs(xz.x)) * smoothstep(0.42, 0.72, edgeMossNoise);
    mossMask = max(mossMask, sideMoss * 0.72);

    // Apply golden sunlit floor pool + subtle window mullion shadows on wood
    vec3 litWood = mix(wood, uSunWoodColor, haloMask * 0.55) * mullionShadow;

    // ---- Realistic Grazing Sunlight Specular Sheen on Polished Floorboards ----
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vec3(grain * 0.25, 1.0, (rowFrac - 0.5) * 0.12));
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.2);
    // Warm window light reflection coming from the right (+X) and distant doorway (-Z)
    vec3 lightDirRight = normalize(vec3(0.72, 0.42, -0.25));
    vec3 H = normalize(V + lightDirRight);
    float spec = pow(max(dot(N, H), 0.0), 22.0) * (0.35 + 0.65 * haloMask);
    float polish = (0.38 + 0.48 * wearPath + 0.22 * fiberFine) * plankMask * (1.0 - grassMask);
    litWood += uSunColor * (fresnel * 0.18 + spec * 0.32) * polish;

    // Build banded sunlit grass texture
    float grassStripe = step(0.5, fract(xz.y * 4.6 + 0.15)) * 0.11;
    float grassBladeTex = noise2(xz * vec2(11.0, 7.0));
    vec3 grassCol = mix(uGrassMid, uGrassBright, clamp(dapple * 0.76 + grassStripe + grassBladeTex * 0.22, 0.0, 1.0));

    float breezeWave = sin(xz.y * 1.6 - uTime * 1.8 + xz.x * 0.8) * 0.045;
    grassCol += vec3(0.05, 0.06, 0.01) * breezeWave;

    // Interactive click golden pollen ripple
    if (uRippleAge >= 0.0 && uRippleAge < 2.2) {
      float distToClick = length(xz - uRippleOrigin.xz);
      float ringRadius = uRippleAge * 2.8;
      float ring = exp(-pow((distToClick - ringRadius) * 2.6, 2.0)) * (1.0 - uRippleAge / 2.2);
      grassCol += vec3(0.35, 0.32, 0.10) * ring;
      litWood += vec3(0.26, 0.18, 0.08) * ring;
    }

    vec3 soilCol = vec3(0.24, 0.17, 0.14);
    vec3 col = mix(litWood, soilCol, soilMask * 0.55);
    col = mix(col, uGrassEdge, mossMask * 0.8);
    col = mix(col, grassCol, grassMask);

    // Distance atmospheric rose-plum fog
    float camDist = length(cameraPosition - vWorldPos);
    float fogFactor = smoothstep(uFogNear, uFogFar, camDist);
    col = mix(col, uFogColor, fogFactor * 0.88);

    gl_FragColor = vec4(col, 1.0);
  }
`

interface HallwayFloorProps {
  mood: MoodPresetId
  rippleRef: React.RefObject<{ origin: THREE.Vector3; age: number }>
  onFloorClick: (point: THREE.Vector3) => void
}

export function HallwayFloor({ mood, rippleRef, onFloorClick }: HallwayFloorProps) {
  const matRef = useRef<THREE.ShaderMaterial | null>(null)
  const theme = MOOD_THEMES[mood]

  const uniforms = useMemo(() => {
    const patches = MEADOW_PATCHES.map((p) => new THREE.Vector4(p.x, p.z, p.rx, p.rz))
    return {
      uTime: { value: 0 },
      uFloorColor: { value: new THREE.Color(theme.floorColor) },
      uFloorDark: { value: new THREE.Color('#5a293d') },
      uSunWoodColor: { value: new THREE.Color('#cf8a6e') },
      uSunColor: { value: new THREE.Color(theme.sunColor) },
      uGrassBright: { value: new THREE.Color(theme.grassBright) },
      uGrassMid: { value: new THREE.Color(theme.grassMid) },
      uGrassEdge: { value: new THREE.Color(theme.grassEdge) },
      uFogColor: { value: new THREE.Color(theme.fogHex) },
      uFogNear: { value: theme.fogNear },
      uFogFar: { value: theme.fogFar },
      uPatches: { value: patches },
      uRippleOrigin: { value: new THREE.Vector3(0, 0, 0) },
      uRippleAge: { value: -1 },
    }
  }, [])

  useEffect(() => {
    if (!matRef.current) return
    const u = matRef.current.uniforms
    u.uFloorColor.value.set(theme.floorColor)
    u.uFloorDark.value.set(theme.trimColor).lerp(new THREE.Color(theme.floorColor), 0.35)
    u.uSunWoodColor.value.set(theme.beamColor).lerp(new THREE.Color(theme.floorColor), 0.38)
    u.uSunColor.value.set(theme.sunColor)
    u.uGrassBright.value.set(theme.grassBright)
    u.uGrassMid.value.set(theme.grassMid)
    u.uGrassEdge.value.set(theme.grassEdge)
    u.uFogColor.value.set(theme.fogHex)
    u.uFogNear.value = theme.fogNear
    u.uFogFar.value = theme.fogFar
  }, [theme])

  useFrame((_, delta) => {
    if (!matRef.current) return
    const dt = Math.min(delta, 0.05)
    matRef.current.uniforms.uTime.value += dt
    if (rippleRef.current.age >= 0) {
      rippleRef.current.age += dt
      if (rippleRef.current.age > 2.2) {
        rippleRef.current.age = -1
      }
    }
    matRef.current.uniforms.uRippleOrigin.value.copy(rippleRef.current.origin)
    matRef.current.uniforms.uRippleAge.value = rippleRef.current.age
  })

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    onFloorClick(e.point.clone())
  }

  const length = HALLWAY.startZ - HALLWAY.endZ
  const centerZ = (HALLWAY.startZ + HALLWAY.endZ) * 0.5

  return (
    <mesh
      position={[0, 0, centerZ]}
      rotation={[-Math.PI / 2, 0, 0]}
      onClick={handleClick}
    >
      <planeGeometry args={[HALLWAY.width + 0.1, length + 2, 1, 1]} />
      <shaderMaterial
        ref={matRef}
        uniforms={uniforms}
        vertexShader={FLOOR_VERT}
        fragmentShader={FLOOR_FRAG}
      />
    </mesh>
  )
}
