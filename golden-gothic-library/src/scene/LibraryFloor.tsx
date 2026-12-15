import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { HALL, MOOD_THEMES, type MoodPresetId } from './palette'
import { createLibraryFloorPBR } from './pbrTextures'

const GLOW_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const GLOW_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uLitCol;
  uniform vec3 uRimCol;
  uniform vec3 uSunCore;
  uniform vec3 uSparkOrigin;
  uniform float uSparkAge;
  varying vec3 vWorldPos;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec2 xz = vWorldPos.xz;

    // Blazing sunlit floor pool cast from the soaring Gothic arch window
    vec2 sunCenter = vec2(0.15, -3.65);
    vec2 d = (xz - sunCenter) / vec2(4.5, 3.8);
    float dapple = noise2(xz * 1.6 + vec2(uTime * 0.06, -uTime * 0.04));
    float mainPool = 1.0 - smoothstep(0.45, 1.15, length(d) + (dapple - 0.5) * 0.25);
    float hotCore = 1.0 - smoothstep(0.0, 0.72, length((xz - vec2(0.35, -3.2)) / vec2(3.6, 1.85)));

    // Delicate glittering sunlight reflections across foreground floorboards
    float glintBand = smoothstep(-1.5, 1.8, xz.y) * (1.0 - smoothstep(4.5, 8.8, xz.y));
    float glint = smoothstep(0.78, 0.90, noise2(vec2(xz.x * 6.5, xz.y * 16.0))) * glintBand;
    float shimmer = 0.65 + 0.35 * sin(uTime * 2.1 + xz.x * 4.0 + xz.y * 6.0);

    vec3 col = uRimCol * mainPool * 0.42 + uLitCol * hotCore * 0.55 + uSunCore * glint * 0.55 * shimmer;
    float alpha = clamp(mainPool * 0.55 + hotCore * 0.48 + glint * 0.52 * shimmer, 0.0, 0.88);

    // Interactive click golden ripple
    if (uSparkAge >= 0.0 && uSparkAge < 2.2) {
      float rDist = length(xz - uSparkOrigin.xz);
      float ring = exp(-pow((rDist - uSparkAge * 3.4) * 2.2, 2.0)) * (1.0 - uSparkAge / 2.2);
      col += uSunCore * ring * 0.75;
      alpha = max(alpha, ring * 0.65);
    }

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

interface LibraryFloorProps {
  mood: MoodPresetId
  sparkRef: React.RefObject<{ origin: THREE.Vector3; age: number }>
  onFloorClick: (pt: THREE.Vector3) => void
}

export function LibraryFloor({ mood, sparkRef, onFloorClick }: LibraryFloorProps) {
  const glowMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const theme = MOOD_THEMES[mood]

  const floorPBR = useMemo(() => createLibraryFloorPBR(6, 6), [])

  const pbrMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: floorPBR.map,
        roughnessMap: floorPBR.roughnessMap,
        bumpMap: floorPBR.bumpMap,
        bumpScale: 0.03,
        color: new THREE.Color('#ffffff').lerp(new THREE.Color(theme.floorShadow), 0.35),
        roughness: 0.42,
        metalness: 0.08,
      }),
    [floorPBR, theme],
  )

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uLitCol: { value: new THREE.Color(theme.floorLit) },
      uRimCol: { value: new THREE.Color(theme.rimGold) },
      uSunCore: { value: new THREE.Color(theme.sunCore) },
      uSparkOrigin: { value: new THREE.Vector3() },
      uSparkAge: { value: -1 },
    }),
    [],
  )

  useEffect(() => {
    if (!glowMatRef.current) return
    glowMatRef.current.uniforms.uLitCol.value.set(theme.floorLit)
    glowMatRef.current.uniforms.uRimCol.value.set(theme.rimGold)
    glowMatRef.current.uniforms.uSunCore.value.set(theme.sunCore)
  }, [theme])

  useFrame((_, delta) => {
    if (!glowMatRef.current) return
    const dt = Math.min(delta, 0.05)
    glowMatRef.current.uniforms.uTime.value += dt
    if (sparkRef.current.age >= 0) {
      sparkRef.current.age += dt
      if (sparkRef.current.age > 2.2) sparkRef.current.age = -1
    }
    glowMatRef.current.uniforms.uSparkOrigin.value.copy(sparkRef.current.origin)
    glowMatRef.current.uniforms.uSparkAge.value = sparkRef.current.age
  })

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    onFloorClick(e.point.clone())
  }

  return (
    <group>
      {/* Real PBR Hardwood Floor receiving crisp 2048px Gothic window & furniture shadows! */}
      <mesh
        position={[0, 0, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={pbrMat}
        receiveShadow
        onClick={handleClick}
      >
        <planeGeometry args={[HALL.width + 0.4, HALL.depth + 0.4]} />
      </mesh>

      {/* Luminous Sunlit Pool & Foreground Glittering Light Flecks Overlay */}
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HALL.width, HALL.depth]} />
        <shaderMaterial
          ref={glowMatRef}
          uniforms={uniforms}
          vertexShader={GLOW_VERT}
          fragmentShader={GLOW_FRAG}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  )
}
