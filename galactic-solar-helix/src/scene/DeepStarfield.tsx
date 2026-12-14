import { useMemo } from 'react'
import * as THREE from 'three'

export function DeepStarfield() {
  const geometry = useMemo(() => {
    const count = 4200
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)

    const palette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#ffe8c2'),
      new THREE.Color('#c8deff'),
      new THREE.Color('#ffd0a6'),
    ]

    for (let i = 0; i < count; i++) {
      const r = 110 + Math.random() * 140
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.cos(phi)
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)

      const col = palette[i % palette.length]
      const dim = 0.35 + Math.random() * 0.65
      colors[i * 3] = col.r * dim
      colors[i * 3 + 1] = col.g * dim
      colors[i * 3 + 2] = col.b * dim
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return geo
  }, [])

  return (
    <points geometry={geometry} name="deep-starfield">
      <pointsMaterial
        size={0.55}
        vertexColors
        transparent
        opacity={0.78}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  )
}
