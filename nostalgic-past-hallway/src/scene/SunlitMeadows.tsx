import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { HALLWAY, MEADOW_PATCHES, MOOD_THEMES, type MoodPresetId } from './palette'

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SWAY_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uBreeze;
  varying vec3 vColor;
  varying float vHeight;
  varying float vFogDepth;

  void main() {
    vColor = instanceColor;
    vHeight = clamp(position.y / 0.42, 0.0, 1.0);

    vec3 transformed = position;
    vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float phase = instWorld.x * 1.7 + instWorld.z * 0.9;
    float sway = sin(uTime * 1.9 + phase) * 0.095 * uBreeze * (vHeight * vHeight);
    float swayZ = cos(uTime * 1.35 + phase * 0.7) * 0.045 * uBreeze * (vHeight * vHeight);

    transformed.x += sway;
    transformed.z += swayZ;

    vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(transformed, 1.0);
    vFogDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`

const SWAY_FRAG = /* glsl */ `
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  varying vec3 vColor;
  varying float vHeight;
  varying float vFogDepth;

  void main() {
    // Slight brighter tip glow for sunlit pixel-art crispness
    vec3 col = vColor * mix(0.84, 1.14, vHeight);
    float fogFactor = smoothstep(uFogNear, uFogFar, vFogDepth);
    col = mix(col, uFogColor, fogFactor * 0.86);
    gl_FragColor = vec4(col, 1.0);
  }
`

interface SunlitMeadowsProps {
  mood: MoodPresetId
  breezeEnabled: boolean
}

export function SunlitMeadows({ mood, breezeEnabled }: SunlitMeadowsProps) {
  const theme = MOOD_THEMES[mood]

  const grassRef = useRef<THREE.InstancedMesh | null>(null)
  const stalkRef = useRef<THREE.InstancedMesh | null>(null)
  const petalRef = useRef<THREE.InstancedMesh | null>(null)
  const centerRef = useRef<THREE.InstancedMesh | null>(null)

  const swayMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uBreeze: { value: 1 },
          uFogColor: { value: new THREE.Color(theme.fogHex) },
          uFogNear: { value: theme.fogNear },
          uFogFar: { value: theme.fogFar },
        },
        vertexShader: SWAY_VERT,
        fragmentShader: SWAY_FRAG,
        side: THREE.DoubleSide,
      }),
    [],
  )

  useEffect(() => {
    swayMat.uniforms.uFogColor.value.set(theme.fogHex)
    swayMat.uniforms.uFogNear.value = theme.fogNear
    swayMat.uniforms.uFogFar.value = theme.fogFar
  }, [theme, swayMat])

  useFrame((_, delta) => {
    swayMat.uniforms.uTime.value += Math.min(delta, 0.05)
    swayMat.uniforms.uBreeze.value = THREE.MathUtils.lerp(
      swayMat.uniforms.uBreeze.value,
      breezeEnabled ? 1.0 : 0.08,
      0.08,
    )
  })

  // Tapered stylized grass blade geometry (crisp, low-profile tufts)
  const bladeGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.068, 0.21, 1, 2)
    geo.translate(0, 0.105, 0)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i)
      const t = y / 0.21
      pos.setX(i, pos.getX(i) * (1.0 - t * 0.85))
      pos.setZ(i, t * t * 0.04)
    }
    geo.computeVertexNormals()
    return geo
  }, [])

  // Slender wildflower stalk with small red/pink tip cluster
  const stalkGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.055, 0.34, 1, 2)
    geo.translate(0, 0.17, 0)
    return geo
  }, [])

  // 4-petal cross flower blossom geometry
  const petalGeo = useMemo(() => {
    const g1 = new THREE.PlaneGeometry(0.24, 0.095)
    const g2 = new THREE.PlaneGeometry(0.095, 0.24)
    g1.rotateX(-Math.PI * 0.34)
    g2.rotateX(-Math.PI * 0.34)
    g1.translate(0, 0.14, 0)
    g2.translate(0, 0.14, 0)

    const merged = new THREE.BufferGeometry()
    const pos1 = g1.attributes.position.array as Float32Array
    const pos2 = g2.attributes.position.array as Float32Array
    const positions = new Float32Array(pos1.length + pos2.length)
    positions.set(pos1, 0)
    positions.set(pos2, pos1.length)

    const idx1 = g1.index!.array
    const idx2 = g2.index!.array
    const vOffset = pos1.length / 3
    const indices = new Uint16Array(idx1.length + idx2.length)
    indices.set(idx1, 0)
    for (let i = 0; i < idx2.length; i++) indices[idx1.length + i] = idx2[i] + vOffset

    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    merged.setIndex(new THREE.BufferAttribute(indices, 1))
    merged.computeVertexNormals()
    return merged
  }, [])

  const centerGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.07, 0.07)
    geo.rotateX(-Math.PI * 0.34)
    geo.translate(0, 0.155, 0.01)
    return geo
  }, [])

  // Precompute all deterministic botanical transforms
  const layout = useMemo(() => {
    const rand = mulberry32(19980824)
    const blades: { x: number; z: number; s: number; ry: number; shade: number; edge: boolean }[] = []
    const flowers: { x: number; z: number; s: number; ry: number; variant: number }[] = []
    const stalks: { x: number; z: number; s: number; ry: number; tint: number }[] = []

    for (const patch of MEADOW_PATCHES) {
      // Dense tufted grass along perimeter of each oval pool
      const rimCount = 115
      for (let i = 0; i < rimCount; i++) {
        const ang = (i / rimCount) * Math.PI * 2 + (rand() - 0.5) * 0.18
        const r = 0.88 + rand() * 0.18
        const x = patch.x + Math.cos(ang) * patch.rx * r
        const z = patch.z + Math.sin(ang) * patch.rz * r
        if (Math.abs(x) > HALLWAY.halfWidth - 0.12) continue
        blades.push({
          x,
          z,
          s: 0.65 + rand() * 0.72,
          ry: (rand() - 0.5) * 0.85,
          shade: rand(),
          edge: r > 0.96,
        })
      }

      // Sparse delicate interior grass tufts so the sunlit horizontal grass pool shines cleanly
      for (let i = 0; i < 16; i++) {
        const ang = rand() * Math.PI * 2
        const r = Math.sqrt(rand()) * 0.78
        const x = patch.x + Math.cos(ang) * patch.rx * r
        const z = patch.z + Math.sin(ang) * patch.rz * r
        if (Math.abs(x) > HALLWAY.halfWidth - 0.15) continue
        blades.push({
          x,
          z,
          s: 0.45 + rand() * 0.45,
          ry: (rand() - 0.5) * 0.9,
          shade: 0.55 + rand() * 0.45,
          edge: false,
        })
      }

      // 4-petal purple/crimson flowers inside each sunlit patch (matching reference!)
      const flowerCount = 6 + Math.floor(rand() * 3)
      for (let i = 0; i < flowerCount; i++) {
        const ang = rand() * Math.PI * 2
        const r = 0.18 + rand() * 0.68
        const x = patch.x + Math.cos(ang) * patch.rx * r
        const z = patch.z + Math.sin(ang) * patch.rz * r
        if (Math.abs(x) > HALLWAY.halfWidth - 0.25) continue
        flowers.push({
          x,
          z,
          s: 0.85 + rand() * 0.45,
          ry: (rand() - 0.5) * 0.5,
          variant: i % 3,
        })
      }

      // Slender crimson-tipped wildflower stalks rising from the grass
      const stalkCount = 5 + Math.floor(rand() * 3)
      for (let i = 0; i < stalkCount; i++) {
        const ang = rand() * Math.PI * 2
        const r = 0.15 + rand() * 0.7
        const x = patch.x + Math.cos(ang) * patch.rx * r
        const z = patch.z + Math.sin(ang) * patch.rz * r
        if (Math.abs(x) > HALLWAY.halfWidth - 0.25) continue
        stalks.push({
          x,
          z,
          s: 0.78 + rand() * 0.55,
          ry: (rand() - 0.5) * 0.6,
          tint: rand(),
        })
      }
    }

    // Creeping grass tufts & little red flowers along left & right baseboards
    for (let i = 0; i < 240; i++) {
      const side = i % 2 === 0 ? -1 : 1
      const z = HALLWAY.startZ - 3.5 - rand() * (HALLWAY.startZ - HALLWAY.endZ - 6)
      const x = side * (HALLWAY.halfWidth - 0.12 - rand() * 0.36)
      blades.push({
        x,
        z,
        s: 0.55 + rand() * 0.85,
        ry: side * 0.35 + (rand() - 0.5) * 0.4,
        shade: rand() * 0.4,
        edge: true,
      })
      if (i % 14 === 0 && side === -1) {
        flowers.push({
          x: x + 0.18,
          z,
          s: 0.9,
          ry: 0.15,
          variant: 1,
        })
      }
    }

    return { blades, flowers, stalks }
  }, [])

  // Populate instanced meshes whenever mood changes
  useEffect(() => {
    const dummy = new THREE.Object3D()
    const col = new THREE.Color()
    const cBright = new THREE.Color(theme.grassBright)
    const cMid = new THREE.Color(theme.grassMid)
    const cEdge = new THREE.Color(theme.grassEdge)

    if (grassRef.current) {
      layout.blades.forEach((b, i) => {
        dummy.position.set(b.x, 0.0, b.z)
        dummy.rotation.set(0, b.ry, (b.shade - 0.5) * 0.22)
        dummy.scale.set(b.s, b.s, b.s)
        dummy.updateMatrix()
        grassRef.current!.setMatrixAt(i, dummy.matrix)

        if (b.edge) {
          col.copy(cEdge).lerp(cMid, b.shade * 0.65)
        } else {
          col.copy(cMid).lerp(cBright, b.shade)
        }
        grassRef.current!.setColorAt(i, col)
      })
      grassRef.current.instanceMatrix.needsUpdate = true
      if (grassRef.current.instanceColor) grassRef.current.instanceColor.needsUpdate = true
    }

    if (petalRef.current && centerRef.current) {
      const fColors = [
        new THREE.Color('#8e3f5b'), // dusty plum-rose 4-petal flower
        new THREE.Color('#b64253'), // warm crimson wildflower
        new THREE.Color('#7a3b58'), // deep violet-plum flower
      ]
      const cCenter = new THREE.Color('#f4d27a')
      layout.flowers.forEach((f, i) => {
        dummy.position.set(f.x, 0.02, f.z)
        dummy.rotation.set(0, f.ry, 0)
        dummy.scale.set(f.s, f.s, f.s)
        dummy.updateMatrix()
        petalRef.current!.setMatrixAt(i, dummy.matrix)
        petalRef.current!.setColorAt(i, fColors[f.variant])

        centerRef.current!.setMatrixAt(i, dummy.matrix)
        centerRef.current!.setColorAt(i, cCenter)
      })
      petalRef.current.instanceMatrix.needsUpdate = true
      centerRef.current.instanceMatrix.needsUpdate = true
      if (petalRef.current.instanceColor) petalRef.current.instanceColor.needsUpdate = true
      if (centerRef.current.instanceColor) centerRef.current.instanceColor.needsUpdate = true
    }

    if (stalkRef.current) {
      const sColA = new THREE.Color('#c2474e')
      const sColB = new THREE.Color('#d46055')
      layout.stalks.forEach((s, i) => {
        dummy.position.set(s.x, 0.0, s.z)
        dummy.rotation.set(0, s.ry, (s.tint - 0.5) * 0.28)
        dummy.scale.set(s.s, s.s, s.s)
        dummy.updateMatrix()
        stalkRef.current!.setMatrixAt(i, dummy.matrix)
        col.copy(sColA).lerp(sColB, s.tint)
        stalkRef.current!.setColorAt(i, col)
      })
      stalkRef.current.instanceMatrix.needsUpdate = true
      if (stalkRef.current.instanceColor) stalkRef.current.instanceColor.needsUpdate = true
    }
  }, [layout, theme])

  return (
    <group>
      <instancedMesh
        ref={grassRef}
        args={[bladeGeo, swayMat, layout.blades.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={stalkRef}
        args={[stalkGeo, swayMat, layout.stalks.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={petalRef}
        args={[petalGeo, swayMat, layout.flowers.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={centerRef}
        args={[centerGeo, swayMat, layout.flowers.length]}
        frustumCulled={false}
      />
    </group>
  )
}
