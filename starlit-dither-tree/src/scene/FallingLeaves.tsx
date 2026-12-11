import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createDitherSurfaceMaterial } from './ditherMaterial'

interface LeafSeed {
  startX: number
  startY: number
  startZ: number
  fallSpeed: number
  driftX: number
  swirlRadius: number
  swirlFreq: number
  phase: number
  scale: number
}

function seeded(n: number) {
  const x = Math.sin(n * 91.3458 + 47.123) * 47453.5453
  return x - Math.floor(x)
}

interface FallingLeavesProps {
  windEnabled: boolean
}

export function FallingLeaves({ windEnabled }: FallingLeavesProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const { leaves, leafGeo, leafMat } = useMemo(() => {
    const count = 42
    const list: LeafSeed[] = []
    for (let i = 0; i < count; i++) {
      // Spawn inside the lower & mid canopy envelope
      const angle = seeded(i * 7 + 1) * Math.PI * 2
      const rad = 0.5 + seeded(i * 7 + 2) * 1.9
      list.push({
        startX: Math.cos(angle) * rad + 0.12,
        startY: 1.65 + seeded(i * 7 + 3) * 1.9,
        startZ: Math.sin(angle) * rad * 0.72,
        fallSpeed: 0.22 + seeded(i * 7 + 4) * 0.24,
        driftX: -0.18 + seeded(i * 7 + 5) * 0.55,
        swirlRadius: 0.22 + seeded(i * 7 + 6) * 0.35,
        swirlFreq: 1.2 + seeded(i * 7 + 7) * 1.4,
        phase: seeded(i * 7 + 8) * 20.0,
        scale: 0.055 + seeded(i * 7 + 9) * 0.045,
      })
    }

    // Crisp diamond-shaped 3D leaf blade
    const geo = new THREE.OctahedronGeometry(1, 0)
    geo.scale(1.25, 0.22, 0.65)

    const mat = createDitherSurfaceMaterial({
      baseLuminance: 1.0,
      sharpMode: true,
      windStrength: 0.0,
    })

    return { leaves: list, leafGeo: geo, leafMat: mat }
  }, [])

  useFrame(({ clock }) => {
    const mesh = meshRef.current
    if (!mesh) return

    const t = windEnabled ? clock.getElapsedTime() : 0

    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i]
      // Cycle duration from canopy down to water surface (y = 0.02)
      const cycleDuration = (l.startY + 0.4) / l.fallSpeed
      const localT = (t + l.phase) % cycleDuration
      const progress = localT / cycleDuration

      let y = l.startY - localT * l.fallSpeed
      const isFloating = y <= 0.03
      if (isFloating) {
        // Rest gently on the water surface before dissolving
        y = 0.025
      }

      const windDrift = l.driftX * localT * (windEnabled ? 1.0 : 0.2)
      const flutterX = Math.sin(localT * l.swirlFreq + l.phase) * l.swirlRadius * (isFloating ? 0.15 : 1.0)
      const flutterZ = Math.cos(localT * l.swirlFreq * 0.85 + l.phase) * l.swirlRadius * 0.75 * (isFloating ? 0.15 : 1.0)

      // Fade scale smoothly at spawn & right after landing on water
      const fadeIn = Math.min(1, progress * 10)
      const fadeOut = progress > 0.88 ? Math.max(0, (1 - progress) / 0.12) : 1
      const s = l.scale * fadeIn * fadeOut

      dummy.position.set(l.startX + windDrift + flutterX, y, l.startZ + flutterZ)
      if (isFloating) {
        dummy.rotation.set(0, l.phase + localT * 0.4, 0)
      } else {
        dummy.rotation.set(
          localT * 1.9 + l.phase,
          localT * 1.4,
          Math.sin(localT * 2.5 + l.phase) * 0.9,
        )
      }
      dummy.scale.setScalar(s)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }

    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh
      ref={meshRef}
      name="falling-leaves"
      args={[leafGeo, leafMat, leaves.length]}
      frustumCulled={false}
    />
  )
}
