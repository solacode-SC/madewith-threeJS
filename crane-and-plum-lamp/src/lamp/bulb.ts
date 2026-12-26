import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Builds the incandescent lamp bulb centred at local y = 0.50 m (r = 0.03 m)
 * with warm glowing glass envelope & coiled tungsten filament.
 */
export function createBulbAssembly(
  bulbGlassMat: THREE.MeshPhysicalMaterial,
  filamentMat: THREE.MeshStandardMaterial,
  wireMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'incandescent-bulb'

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.013, 0.440),
    new THREE.Vector2(0.016, 0.456),
    new THREE.Vector2(0.025, 0.476),
    new THREE.Vector2(0.030, 0.498),
    new THREE.Vector2(0.029, 0.514),
    new THREE.Vector2(0.022, 0.526),
    new THREE.Vector2(0.010, 0.533),
    new THREE.Vector2(0.0, 0.535),
  ]
  const glassGeo = new THREE.LatheGeometry(profile, 36)
  glassGeo.computeVertexNormals()
  const glassMesh = new THREE.Mesh(glassGeo, bulbGlassMat)
  glassMesh.renderOrder = 2
  group.add(glassMesh)

  const supParts: THREE.BufferGeometry[] = []
  const post = new THREE.CylinderGeometry(0.0022, 0.0036, 0.044, 10)
  post.translate(0, 0.468, 0)
  supParts.push(post)
  for (const side of [-1, 1]) {
    supParts.push(
      new THREE.TubeGeometry(
        new THREE.LineCurve3(
          new THREE.Vector3(side * 0.0026, 0.460, 0),
          new THREE.Vector3(side * 0.0095, 0.506, 0)
        ),
        4,
        0.0005,
        6,
        false
      )
    )
  }
  const sNonIdx = supParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const supGeo = mergeGeometries(sNonIdx, false)!
  for (const g of supParts) g.dispose()
  for (const g of sNonIdx) g.dispose()
  group.add(new THREE.Mesh(supGeo, wireMat))

  const filPts: THREE.Vector3[] = []
  for (let i = 0; i <= 48; i++) {
    const u = i / 48
    const ang = u * Math.PI * 10
    const arch = Math.sin(u * Math.PI)
    filPts.push(
      new THREE.Vector3(
        Math.cos(u * Math.PI) * -0.0095 + Math.cos(ang) * 0.0014,
        0.492 + arch * 0.018 + Math.sin(ang) * 0.0014,
        Math.sin(ang) * 0.0045
      )
    )
  }
  const filGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(filPts), 72, 0.00068, 6, false)
  group.add(new THREE.Mesh(filGeo, filamentMat))

  return {
    group,
    dispose: () => {
      glassGeo.dispose()
      supGeo.dispose()
      filGeo.dispose()
    },
  }
}
