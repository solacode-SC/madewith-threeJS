import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Builds sculpted 3D carved Chinese cloud scrolls (xiangyun / ruyi volutes) framing
 * the round 0.70 m mirror on the back wall at (0, 1.45, -1.788).
 * Merged into a single draw call with crisp relief shadows.
 */
export function createMirrorCloudCarving(
  bronzeMat: THREE.MeshStandardMaterial,
  centerY = 1.45,
  mirrorRadius = 0.35,
  wallZ = -1.796
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'mirror-carved-cloud-scrolls'

  const parts: THREE.BufferGeometry[] = []
  const outerR = mirrorRadius + 0.036

  // 8 symmetrical carved ruyi cloud-head brackets orbiting the bronze mirror rim
  const addScrollCluster = (angle: number, scale: number) => {
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const tx = -sin
    const ty = cos

    // Sweeping twin S-scroll arms hugging the outer bronze bezel
    for (const side of [-1, 1]) {
      const pts: THREE.Vector3[] = []
      for (let i = 0; i <= 14; i++) {
        const t = i / 14
        const aOff = angle + side * (0.04 + t * 0.27) * scale
        const r = outerR + (0.012 + Math.sin(t * Math.PI) * 0.042 - t * 0.018) * scale
        const z = 0.014 + Math.sin(t * Math.PI) * 0.010
        pts.push(new THREE.Vector3(Math.cos(aOff) * r, Math.sin(aOff) * r, z))
      }
      parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.0095 * scale, 8, false))

      // Curled cloud-volute eye at scroll tip
      const tipA = angle + side * 0.25 * scale
      const tipR = outerR + 0.024 * scale
      const vol = new THREE.TorusGeometry(0.016 * scale, 0.0068 * scale, 8, 16, Math.PI * 1.55)
      vol.rotateZ(tipA + (side > 0 ? 0.5 : Math.PI - 0.5))
      vol.translate(Math.cos(tipA) * tipR, Math.sin(tipA) * tipR, 0.016)
      parts.push(vol)
    }

    // Central trefoil cloud-head jewel boss (ruyi crest)
    const bossR = outerR + 0.042 * scale
    const boss = new THREE.SphereGeometry(0.021 * scale, 12, 10)
    boss.scale(1.15, 0.85, 0.52)
    boss.rotateZ(angle - Math.PI / 2)
    boss.translate(cos * bossR, sin * bossR, 0.018)
    parts.push(boss)

    // Flanking small scrolled pearls
    for (const s of [-1, 1]) {
      const pR = outerR + 0.030 * scale
      const px = cos * pR + tx * s * 0.028 * scale
      const py = sin * pR + ty * s * 0.028 * scale
      const pearl = new THREE.SphereGeometry(0.013 * scale, 10, 8)
      pearl.scale(1.0, 1.0, 0.55)
      pearl.translate(px, py, 0.016)
      parts.push(pearl)
    }
  }

  // Cardinal crests larger (top, bottom, left, right) + diagonal lighter cloud swirls
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const isCardinal = i % 2 === 0
    addScrollCluster(a, isCardinal ? 1.08 : 0.78)
  }

  // Subtle decorative outer beaded cloud-fillet ring connecting the carvings
  const outerRing = new THREE.TorusGeometry(outerR + 0.012, 0.0065, 8, 96)
  outerRing.translate(0, 0, 0.012)
  parts.push(outerRing)

  const nonIdx = parts.map((g) => (g.index ? g.toNonIndexed() : g))
  const merged = mergeGeometries(nonIdx, false)!
  for (const g of parts) g.dispose()
  for (const g of nonIdx) g.dispose()
  merged.computeVertexNormals()

  const mesh = new THREE.Mesh(merged, bronzeMat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  group.position.set(0, centerY, wallZ)

  return {
    group,
    dispose: () => {
      merged.dispose()
    },
  }
}
