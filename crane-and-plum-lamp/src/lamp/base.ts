import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Builds:
 * 1. One smooth LatheGeometry (168 radial segments >= 160) porcelain double gourd:
 *    - Lower bulb: 0.05 to 0.23 m (max r = 0.105 m)
 *    - Gourd waist: 0.245 m (r = 0.038 m)
 *    - Upper bulb & neck: 0.25 to 0.37 m (max r = 0.065 m)
 * 2. Turned antique brass cap & lamp socket (0.37 to 0.44 m, r = 0.03 m)
 */
export function createPorcelainBaseAndSocket(
  porcelainMat: THREE.MeshPhysicalMaterial,
  brassMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'porcelain-double-gourd-and-socket'

  // Smooth C2 spline control points for authentic Qing/Ming double-gourd silhouette (hulu)
  const controlPts = [
    new THREE.Vector2(0.062, 0.048),  // Foot ring seated inside carved rosewood stand
    new THREE.Vector2(0.078, 0.066),
    new THREE.Vector2(0.098, 0.098),
    new THREE.Vector2(0.105, 0.135),  // Lower bulb full belly (r = 0.105 m)
    new THREE.Vector2(0.098, 0.175),
    new THREE.Vector2(0.072, 0.212),
    new THREE.Vector2(0.044, 0.234),
    new THREE.Vector2(0.038, 0.245),  // Gourd waist (y = 0.245 m, r = 0.038 m)
    new THREE.Vector2(0.044, 0.258),
    new THREE.Vector2(0.061, 0.282),
    new THREE.Vector2(0.065, 0.304),  // Upper bulb fullness (r = 0.065 m)
    new THREE.Vector2(0.056, 0.330),
    new THREE.Vector2(0.035, 0.352),
    new THREE.Vector2(0.025, 0.370),  // Neck meeting brass cap
  ]
  const spline = new THREE.SplineCurve(controlPts)
  const profile = spline.getPoints(96)

  // 168 radial segments (>= 160 specified!) for mirror-smooth specular porcelain highlights
  const gourdGeo = new THREE.LatheGeometry(profile, 168)
  gourdGeo.computeVertexNormals()

  const gourdMesh = new THREE.Mesh(gourdGeo, porcelainMat)
  gourdMesh.name = 'cobalt-porcelain-gourd'
  gourdMesh.castShadow = true
  gourdMesh.receiveShadow = true
  group.add(gourdMesh)

  // Turned antique brass cap (0.37..0.40 m) + socket & harp saddle (0.40..0.44 m, r = 0.03 m)
  const brassParts: THREE.BufferGeometry[] = []
  const capProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.025, 0.368),
    new THREE.Vector2(0.030, 0.372), // Lower flared brass lip embracing porcelain neck
    new THREE.Vector2(0.028, 0.380),
    new THREE.Vector2(0.020, 0.390), // Turned cove
    new THREE.Vector2(0.024, 0.398), // Astragal bead
    new THREE.Vector2(0.021, 0.405), // Harp saddle flange
    new THREE.Vector2(0.0185, 0.409),
    new THREE.Vector2(0.0182, 0.432), // Socket barrel
    new THREE.Vector2(0.020, 0.436),  // Knurled socket crown
    new THREE.Vector2(0.0165, 0.442),
    new THREE.Vector2(0.0, 0.442),
  ]
  brassParts.push(new THREE.LatheGeometry(capProfile, 48))

  // Front-right pull-chain nozzle emerging from brass socket
  const nozzle = new THREE.CylinderGeometry(0.0026, 0.0038, 0.014, 12)
  nozzle.rotateZ(-Math.PI * 0.42)
  nozzle.rotateY(-Math.PI * 0.25)
  nozzle.translate(0.018, 0.418, 0.018)
  brassParts.push(nozzle)

  // Arched brass lamp harp rising cleanly from socket saddle (0.404 m) to shade top (0.66 m)
  for (const side of [-1, 1]) {
    const harpCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.021, 0.404, 0),
      new THREE.Vector3(side * 0.064, 0.442, 0),
      new THREE.Vector3(side * 0.068, 0.535, 0),
      new THREE.Vector3(side * 0.046, 0.625, 0),
      new THREE.Vector3(side * 0.008, 0.658, 0),
    ])
    brassParts.push(new THREE.TubeGeometry(harpCurve, 32, 0.0022, 8, false))
  }
  const topStud = new THREE.CylinderGeometry(0.0045, 0.0062, 0.014, 16)
  topStud.translate(0, 0.660, 0)
  brassParts.push(topStud)

  const bNonIdx = brassParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedBrass = mergeGeometries(bNonIdx, false)!
  for (const g of brassParts) g.dispose()
  for (const g of bNonIdx) g.dispose()
  mergedBrass.computeVertexNormals()

  const brassMesh = new THREE.Mesh(mergedBrass, brassMat)
  brassMesh.name = 'brass-cap-socket-harp'
  brassMesh.castShadow = true
  brassMesh.receiveShadow = true
  group.add(brassMesh)

  return {
    group,
    dispose: () => {
      gourdGeo.dispose()
      mergedBrass.dispose()
    },
  }
}
