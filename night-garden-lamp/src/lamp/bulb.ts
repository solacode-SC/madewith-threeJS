import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Builds the antique Edison incandescent bulb centred at y = 0.460 m (radius 0.030 m):
 * - Delicate warm glass globe
 * - Visible internal glass stem + coiled tungsten hairpin filament glowing warmly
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

  // Classic A19 teardrop bulb envelope centred around y = 0.460 m, max radius 0.030 m
  const bulbProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.013, 0.422),
    new THREE.Vector2(0.015, 0.432),
    new THREE.Vector2(0.022, 0.443),
    new THREE.Vector2(0.0285, 0.453),
    new THREE.Vector2(0.030, 0.462),
    new THREE.Vector2(0.0285, 0.473),
    new THREE.Vector2(0.022, 0.483),
    new THREE.Vector2(0.011, 0.489),
    new THREE.Vector2(0.0, 0.491),
  ]
  const glassGeo = new THREE.LatheGeometry(bulbProfile, 36)
  glassGeo.computeVertexNormals()
  const glassMesh = new THREE.Mesh(glassGeo, bulbGlassMat)
  glassMesh.name = 'bulb-glass'
  glassMesh.renderOrder = 2
  group.add(glassMesh)

  // Internal support lead wires
  const supportParts: THREE.BufferGeometry[] = []
  const post = new THREE.CylinderGeometry(0.0022, 0.0036, 0.034, 10)
  post.translate(0, 0.442, 0)
  supportParts.push(post)
  for (const side of [-1, 1]) {
    const wire = new THREE.TubeGeometry(
      new THREE.LineCurve3(
        new THREE.Vector3(side * 0.0025, 0.436, 0),
        new THREE.Vector3(side * 0.0095, 0.468, 0)
      ),
      4,
      0.0005,
      6,
      false
    )
    supportParts.push(wire)
  }
  const supNonIdx = supportParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const supportGeo = mergeGeometries(supNonIdx, false)!
  for (const g of supportParts) g.dispose()
  for (const g of supNonIdx) g.dispose()
  const supportMesh = new THREE.Mesh(supportGeo, wireMat)
  group.add(supportMesh)

  // Sculpted glowing tungsten squirrel-cage filament arch centred at y = 0.460 m
  const filPts: THREE.Vector3[] = []
  const loops = 5
  for (let i = 0; i <= 48; i++) {
    const u = i / 48
    const ang = u * Math.PI * 2 * loops
    const arch = Math.sin(u * Math.PI)
    const x = Math.cos(u * Math.PI) * -0.0095 + Math.cos(ang) * 0.0014
    const y = 0.456 + arch * 0.016 + Math.sin(ang) * 0.0014
    const z = Math.sin(ang) * 0.0045
    filPts.push(new THREE.Vector3(x, y, z))
  }
  const filCurve = new THREE.CatmullRomCurve3(filPts)
  const filGeo = new THREE.TubeGeometry(filCurve, 72, 0.00065, 6, false)
  const filMesh = new THREE.Mesh(filGeo, filamentMat)
  filMesh.name = 'bulb-filament'
  group.add(filMesh)

  return {
    group,
    dispose: () => {
      glassGeo.dispose()
      supportGeo.dispose()
      filGeo.dispose()
    },
  }
}
