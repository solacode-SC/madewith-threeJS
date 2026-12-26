import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Builds the carved Chinese rosewood stand with four curved feet (0.00 to 0.05 m, r = 0.10 m)
 * measured from the rosewood altar tabletop (local y = 0).
 */
export function createRosewoodStand(
  rosewoodMat: THREE.MeshPhysicalMaterial,
  brassMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'carved-rosewood-stand'

  const woodParts: THREE.BufferGeometry[] = []

  // Top moulded circular waist & dish seat supporting the porcelain gourd (y = 0.028 .. 0.052 m)
  const ringProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.068, 0.028),
    new THREE.Vector2(0.095, 0.028),
    new THREE.Vector2(0.100, 0.032), // Carved rounded bead waist
    new THREE.Vector2(0.096, 0.037),
    new THREE.Vector2(0.100, 0.043),
    new THREE.Vector2(0.094, 0.049), // Recessed upper lip cupping porcelain foot
    new THREE.Vector2(0.084, 0.050),
    new THREE.Vector2(0.065, 0.047),
    new THREE.Vector2(0.0, 0.047),
  ]
  woodParts.push(new THREE.LatheGeometry(ringProfile, 64))

  // Lower carved circular stretcher ring linking the four cabriole feet
  const stretcher = new THREE.TorusGeometry(0.084, 0.0045, 10, 48)
  stretcher.rotateX(Math.PI / 2)
  stretcher.translate(0, 0.011, 0)
  woodParts.push(stretcher)

  // Four gracefully scrolled curved ruyi / cabriole feet resting cleanly at y = 0.000 m
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4
    const cos = Math.cos(ang)
    const sin = Math.sin(ang)
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cos * 0.086, 0.034, sin * 0.086),
      new THREE.Vector3(cos * 0.102, 0.022, sin * 0.102),
      new THREE.Vector3(cos * 0.096, 0.008, sin * 0.096),
      new THREE.Vector3(cos * 0.084, 0.005, sin * 0.084),
    ])
    woodParts.push(new THREE.TubeGeometry(curve, 18, 0.0085, 10, false))

    // Flat carved foot pad sitting flush on table y = 0.000
    const pad = new THREE.CylinderGeometry(0.010, 0.011, 0.006, 12)
    pad.translate(cos * 0.088, 0.003, sin * 0.088)
    woodParts.push(pad)
  }

  const nonIdx = woodParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedWood = mergeGeometries(nonIdx, false)!
  for (const g of woodParts) g.dispose()
  for (const g of nonIdx) g.dispose()
  mergedWood.computeVertexNormals()

  const standMesh = new THREE.Mesh(mergedWood, rosewoodMat)
  standMesh.castShadow = true
  standMesh.receiveShadow = true
  group.add(standMesh)

  // Small rear brass cord grommet at back (-Z) of the stand where the red-and-gold cord exits
  const gromGeo = new THREE.CylinderGeometry(0.005, 0.0058, 0.007, 14)
  gromGeo.rotateX(Math.PI / 2)
  gromGeo.translate(0, 0.014, -0.095)
  const gromMesh = new THREE.Mesh(gromGeo, brassMat)
  group.add(gromMesh)

  return {
    group,
    dispose: () => {
      mergedWood.dispose()
      gromGeo.dispose()
    },
  }
}
