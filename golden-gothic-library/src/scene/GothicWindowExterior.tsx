import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { HALL, MOOD_THEMES, type MoodPresetId } from './palette'

const EXT_SKY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const EXT_SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSkyCenter;
  uniform vec3 uSkyGlow;
  uniform vec3 uSunCore;
  uniform vec3 uFoliageDark;
  uniform vec3 uFoliageLit;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 6; i++) {
      v += a * noise(p);
      p *= 2.04;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Makoto Shinkai luminous cerulean-blue sky opening surrounded by blazing golden sunset glow
    vec2 p = vUv - vec2(0.5, 0.54);
    float rad = length(p * vec2(1.18, 0.92));

    vec3 sky = mix(uSkyCenter, uSunCore * 1.15, smoothstep(0.18, 0.44, rad));
    sky = mix(sky, uSkyGlow * 1.1, smoothstep(0.32, 0.72, rad));

    // Soft glowing sunset cumulus clouds
    float cl = fbm(vec2(vUv.x * 5.0 + uTime * 0.01, vUv.y * 3.8));
    sky = mix(sky, uSunCore * 1.18, smoothstep(0.54, 0.80, cl) * 0.42);

    // High-detail lacy backlit autumn tree canopy framing the sky opening
    vec2 sway = vec2(sin(uTime * 0.6 + vUv.y * 4.5) * 0.04, 0.0);
    float macroLeaves = fbm(vUv * vec2(8.0, 10.5) + sway);
    float midLeaves = fbm(vUv * vec2(22.0, 28.0) + sway * 1.5);
    float microLeaves = noise(vUv * vec2(64.0, 76.0));

    float edgeMask = smoothstep(0.22, 0.54, rad + (macroLeaves - 0.5) * 0.44);
    float topCanopy = smoothstep(0.65, 0.86, vUv.y + (macroLeaves - 0.5) * 0.28);
    float bottomCanopy = 1.0 - smoothstep(0.10, 0.36, vUv.y + (macroLeaves - 0.5) * 0.26);
    float canopy = clamp(max(edgeMask, max(topCanopy, bottomCanopy)), 0.0, 1.0);

    // Lacy leaf alpha edges so sunlight filters delicately between individual leaves
    float leafMask = smoothstep(0.36, 0.56, canopy * (0.55 + 0.52 * midLeaves + 0.22 * microLeaves));

    // Painterly backlit leaf color: blazing cream-gold on sunlit rims, rich copper-amber in depth
    vec3 leafCol = mix(uFoliageLit * 1.12, uFoliageDark, smoothstep(0.34, 0.78, canopy));
    leafCol += uSunCore * smoothstep(0.52, 0.85, midLeaves) * 0.35;

    vec3 col = mix(sky, leafCol, leafMask);
    gl_FragColor = vec4(col, 1.0);
  }
`

interface GothicWindowExteriorProps {
  mood: MoodPresetId
  breezeEnabled: boolean
}

export function GothicWindowExterior({ mood, breezeEnabled }: GothicWindowExteriorProps) {
  const theme = MOOD_THEMES[mood]
  const matRef = useRef<THREE.ShaderMaterial | null>(null)
  const leafInstRef = useRef<THREE.InstancedMesh | null>(null)

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSkyCenter: { value: new THREE.Color(theme.skyCenter) },
      uSkyGlow: { value: new THREE.Color(theme.skyGlow) },
      uSunCore: { value: new THREE.Color(theme.sunCore) },
      uFoliageDark: { value: new THREE.Color(theme.foliageDark) },
      uFoliageLit: { value: new THREE.Color(theme.foliageLit) },
    }),
    [],
  )

  useEffect(() => {
    if (!matRef.current) return
    const u = matRef.current.uniforms
    u.uSkyCenter.value.set(theme.skyCenter)
    u.uSkyGlow.value.set(theme.skyGlow)
    u.uSunCore.value.set(theme.sunCore)
    u.uFoliageDark.value.set(theme.foliageDark)
    u.uFoliageLit.value.set(theme.foliageLit)
  }, [theme])

  // 260 fine lacy 3D parallax autumn leaves framing the outside of the window
  const leavesData = useMemo(() => {
    let seed = 41239
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }
    const items: { x: number; y: number; z: number; sx: number; sy: number; rz: number; warm: number }[] = []
    for (let i = 0; i < 260; i++) {
      const ang = rand() * Math.PI * 2
      const rad = 2.0 + rand() * 2.2
      const x = Math.cos(ang) * rad * 1.05
      const y = 8.4 + Math.sin(ang) * rad * 2.15
      const z = -1.5 - rand() * 2.2
      items.push({
        x,
        y,
        z,
        sx: 0.14 + rand() * 0.22,
        sy: 0.08 + rand() * 0.14,
        rz: rand() * Math.PI,
        warm: rand(),
      })
    }
    return items
  }, [])

  const leafGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), [])
  const leafMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        fog: false,
      }),
    [],
  )

  useEffect(() => {
    if (!leafInstRef.current) return
    const dummy = new THREE.Object3D()
    const col = new THREE.Color()
    const cDark = new THREE.Color(theme.foliageDark)
    const cLit = new THREE.Color(theme.foliageLit)
    const cHot = new THREE.Color(theme.sunCore)

    leavesData.forEach((lf, i) => {
      dummy.position.set(lf.x, lf.y, lf.z)
      dummy.rotation.set((lf.warm - 0.5) * 0.6, (lf.warm - 0.5) * 0.6, lf.rz)
      dummy.scale.set(lf.sx, lf.sy, 1)
      dummy.updateMatrix()
      leafInstRef.current!.setMatrixAt(i, dummy.matrix)

      col.copy(cDark).lerp(cLit, lf.warm)
      if (lf.warm > 0.72) col.lerp(cHot, 0.55)
      leafInstRef.current!.setColorAt(i, col)
    })
    leafInstRef.current.instanceMatrix.needsUpdate = true
    if (leafInstRef.current.instanceColor) leafInstRef.current.instanceColor.needsUpdate = true
  }, [leavesData, theme])

  useFrame((_, delta) => {
    if (matRef.current && breezeEnabled) {
      matRef.current.uniforms.uTime.value += Math.min(delta, 0.05)
    }
  })

  return (
    <group position={[HALL.windowCenterX, 0, -HALL.halfDepth - 2.2]}>
      <mesh position={[0, 8.2, -5.5]}>
        <planeGeometry args={[26, 24]} />
        <shaderMaterial
          ref={matRef}
          uniforms={uniforms}
          vertexShader={EXT_SKY_VERT}
          fragmentShader={EXT_SKY_FRAG}
          fog={false}
        />
      </mesh>
      <instancedMesh
        ref={leafInstRef}
        args={[leafGeo, leafMat, leavesData.length]}
        frustumCulled={false}
      />
    </group>
  )
}
