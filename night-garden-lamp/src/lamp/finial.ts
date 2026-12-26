import * as THREE from 'three'

/**
 * Builds the antique finial (0.580 to 0.635 m, max radius 0.016 m):
 * - Turned antique silver cup with beaded collar & scalloped seat
 * - Faceted transmissive cobalt glass drop rising to a jewelled point
 */
export function createFinialAssembly(
  silverMat: THREE.MeshStandardMaterial,
  cobaltGlassMat: THREE.MeshPhysicalMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'lamp-finial'

  // 1. Turned silver cup & beaded base (0.580 .. 0.602 m)
  const cupProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.580),
    new THREE.Vector2(0.013, 0.580),
    new THREE.Vector2(0.0145, 0.583), // Base bead
    new THREE.Vector2(0.010, 0.587),  // Waist cove
    new THREE.Vector2(0.0085, 0.591),
    new THREE.Vector2(0.0135, 0.596), // Flared jewel cup
    new THREE.Vector2(0.0155, 0.600),
    new THREE.Vector2(0.013, 0.6025),
    new THREE.Vector2(0.009, 0.599),
  ]
  const cupGeo = new THREE.LatheGeometry(cupProfile, 40)
  cupGeo.computeVertexNormals()
  const cupMesh = new THREE.Mesh(cupGeo, silverMat)
  cupMesh.name = 'finial-silver-cup'
  cupMesh.castShadow = true
  cupMesh.receiveShadow = true
  group.add(cupMesh)

  // 2. Faceted cobalt glass drop (0.598 .. 0.635 m, radius 0.0158 m, 12 crisp cut facets)
  const dropProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.008, 0.598),
    new THREE.Vector2(0.0152, 0.606),
    new THREE.Vector2(0.0160, 0.613),
    new THREE.Vector2(0.0130, 0.622),
    new THREE.Vector2(0.0068, 0.630),
    new THREE.Vector2(0.0005, 0.635),
  ]
  // Low radial segment count (12) + non-indexed flat normals -> crisp real cut-glass facets!
  const rawDrop = new THREE.LatheGeometry(dropProfile, 12)
  const dropGeo = rawDrop.toNonIndexed()
  rawDrop.dispose()
  dropGeo.computeVertexNormals()

  const dropMesh = new THREE.Mesh(dropGeo, cobaltGlassMat)
  dropMesh.name = 'finial-cobalt-drop'
  dropMesh.castShadow = true
  group.add(dropMesh)

  // Tiny silver tip cap crowning the faceted drop
  const capGeo = new THREE.SphereGeometry(0.0022, 12, 10)
  capGeo.translate(0, 0.6345, 0)
  const capMesh = new THREE.Mesh(capGeo, silverMat)
  group.add(capMesh)

  return {
    group,
    dispose: () => {
      cupGeo.dispose()
      dropGeo.dispose()
      capGeo.dispose()
    },
  }
}
