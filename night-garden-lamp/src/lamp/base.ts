import * as THREE from 'three'

/**
 * Builds the bevelled green marble foot (0.000 to 0.030 m, r = 0.110 m),
 * turned bronze collar on the foot (0.030 to 0.050 m, r = 0.060 m),
 * and cloth-covered antique power cord leaving the back of the foot and trailing off the table.
 */
export function createBaseAssembly(
  marbleMat: THREE.MeshPhysicalMaterial,
  bronzeMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group
  marbleMesh: THREE.Mesh
  collarMesh: THREE.Mesh
  grommetMesh: THREE.Mesh
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'lamp-base'

  // 1. Bevelled Green Marble Foot: 0.000 -> 0.030 m, outer radius 0.110 m
  const marbleProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.107, 0.0),
    new THREE.Vector2(0.110, 0.0025),
    new THREE.Vector2(0.110, 0.015),
    new THREE.Vector2(0.108, 0.018),
    new THREE.Vector2(0.101, 0.0245), // Stepped ogee bevel
    new THREE.Vector2(0.095, 0.0275),
    new THREE.Vector2(0.088, 0.030),
    new THREE.Vector2(0.058, 0.030),
    new THREE.Vector2(0.0, 0.030),
  ]
  const marbleGeo = new THREE.LatheGeometry(marbleProfile, 72)
  marbleGeo.computeVertexNormals()
  const marbleMesh = new THREE.Mesh(marbleGeo, marbleMat)
  marbleMesh.name = 'marble-foot'
  marbleMesh.castShadow = true
  marbleMesh.receiveShadow = true
  group.add(marbleMesh)

  // 2. Turned Verdigris Bronze Collar on foot: 0.030 -> 0.050 m, r = 0.060 m with beads, cove & fillet
  const collarProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.059, 0.030),
    new THREE.Vector2(0.060, 0.0315),
    new THREE.Vector2(0.058, 0.034),
    new THREE.Vector2(0.053, 0.0365), // Astragal bead
    new THREE.Vector2(0.048, 0.039),
    new THREE.Vector2(0.041, 0.0425), // Concave cove
    new THREE.Vector2(0.034, 0.0465),
    new THREE.Vector2(0.029, 0.0488), // Upper fillet
    new THREE.Vector2(0.024, 0.050),
    new THREE.Vector2(0.0, 0.050),
  ]
  const collarGeo = new THREE.LatheGeometry(collarProfile, 64)
  collarGeo.computeVertexNormals()
  const collarMesh = new THREE.Mesh(collarGeo, bronzeMat)
  collarMesh.name = 'bronze-collar'
  collarMesh.castShadow = true
  collarMesh.receiveShadow = true
  group.add(collarMesh)

  // 3. Small antique bronze cord exit grommet at back (-Z) of marble foot where Verlet power cord emerges
  const grommetGeo = new THREE.CylinderGeometry(0.0056, 0.0064, 0.008, 16)
  grommetGeo.rotateX(Math.PI / 2)
  grommetGeo.translate(0.0, 0.009, -0.107)
  const grommetMesh = new THREE.Mesh(grommetGeo, bronzeMat)
  grommetMesh.name = 'cord-exit-grommet'
  grommetMesh.castShadow = true
  group.add(grommetMesh)

  return {
    group,
    marbleMesh,
    collarMesh,
    grommetMesh,
    dispose: () => {
      marbleGeo.dispose()
      collarGeo.dispose()
      grommetGeo.dispose()
    },
  }
}
