import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { PIN_SPACING } from './socket'

export interface PowerPlugHandle {
  group: THREE.Group
  hitTarget: THREE.Mesh
  /** Local offset of the cord exit tip on the strain relief (plug +Z faces out from wall) */
  strainTipLocal: THREE.Vector3
  dispose: () => void
}

/**
 * Builds the ivory ceramic European Type C/F plug:
 * - Local origin is the mating face of the ceramic body (pins extend along -Z into the socket,
 *   plug body & grip ridges extend along +Z into the room)
 * - Two 19 mm solid brass round pins (4 mm Ø, 19 mm centre-to-centre)
 * - Ivory glazed ceramic body with finger grip ridges
 * - Ribbed dark rubber strain relief where the red-and-gold cord enters
 */
export function createPowerPlug(
  brassMat: THREE.MeshStandardMaterial
): PowerPlugHandle {
  const group = new THREE.Group()
  group.name = 'ivory-ceramic-power-plug'

  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []

  // --- 1. IVORY CERAMIC BODY WITH ERGONOMIC GRIP RIDGES (+Z from 0 to +0.042 m) ---
  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: '#efe7d6',
    roughness: 0.18,
    metalness: 0.0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  })
  mats.push(ceramicMat)

  const bodyParts: THREE.BufferGeometry[] = []
  // Turned ivory ceramic plug profile (rotated so axis points along +Z)
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.0185, 0.0),    // Front face entering the socket well
    new THREE.Vector2(0.0195, 0.008),  // Socket-mating barrel
    new THREE.Vector2(0.0195, 0.015),
    new THREE.Vector2(0.0225, 0.019),  // Flared finger-grip flange
    new THREE.Vector2(0.0218, 0.028),
    new THREE.Vector2(0.0185, 0.037),  // Tapered ceramic dome
    new THREE.Vector2(0.0105, 0.042),  // Collar meeting rubber strain relief
    new THREE.Vector2(0.0, 0.042),
  ]
  const bodyLathe = new THREE.LatheGeometry(profile, 36)
  bodyLathe.rotateX(Math.PI / 2)
  bodyParts.push(bodyLathe.toNonIndexed())
  bodyLathe.dispose()

  // Tactile horizontal grip ridges on left & right finger flanks
  for (const sx of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      const ridge = new THREE.BoxGeometry(0.0024, 0.012, 0.0022)
      ridge.translate(sx * 0.022, 0, 0.0205 + r * 0.0044)
      bodyParts.push(ridge.toNonIndexed())
      ridge.dispose()
    }
  }

  const ceramicGeo = mergeGeometries(bodyParts, false)!
  for (const g of bodyParts) g.dispose()
  ceramicGeo.computeVertexNormals()
  geos.push(ceramicGeo)

  const ceramicMesh = new THREE.Mesh(ceramicGeo, ceramicMat)
  ceramicMesh.castShadow = true
  ceramicMesh.receiveShadow = true
  group.add(ceramicMesh)

  // --- 2. TWO 19 MM SOLID BRASS PINS (extending -Z into the socket well) ---
  const pinParts: THREE.BufferGeometry[] = []
  for (const sx of [-PIN_SPACING * 0.5, PIN_SPACING * 0.5]) {
    const shaft = new THREE.CylinderGeometry(0.0022, 0.0022, 0.017, 14)
    shaft.rotateX(Math.PI / 2)
    shaft.translate(sx, 0, -0.0085)
    pinParts.push(shaft.toNonIndexed())
    shaft.dispose()

    const tip = new THREE.SphereGeometry(0.0022, 12, 8)
    tip.translate(sx, 0, -0.017)
    pinParts.push(tip.toNonIndexed())
    tip.dispose()
  }
  const pinsGeo = mergeGeometries(pinParts, false)!
  for (const g of pinParts) g.dispose()
  geos.push(pinsGeo)

  const pinsMesh = new THREE.Mesh(pinsGeo, brassMat)
  pinsMesh.castShadow = true
  group.add(pinsMesh)

  // --- 3. RIBBED DARK RUBBER STRAIN RELIEF (+Z from 0.042 to 0.068 m) ---
  const rubberMat = new THREE.MeshStandardMaterial({
    color: '#25211f',
    roughness: 0.72,
    metalness: 0.04,
  })
  mats.push(rubberMat)

  const srProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0095, 0.041),
    new THREE.Vector2(0.0095, 0.045),
    new THREE.Vector2(0.0074, 0.047),
    new THREE.Vector2(0.0086, 0.050),
    new THREE.Vector2(0.0066, 0.053),
    new THREE.Vector2(0.0076, 0.056),
    new THREE.Vector2(0.0058, 0.059),
    new THREE.Vector2(0.0064, 0.062),
    new THREE.Vector2(0.0046, 0.068),
    new THREE.Vector2(0.0, 0.068),
  ]
  const srGeo = new THREE.LatheGeometry(srProfile, 22)
  srGeo.rotateX(Math.PI / 2)
  srGeo.computeVertexNormals()
  geos.push(srGeo)
  const srMesh = new THREE.Mesh(srGeo, rubberMat)
  srMesh.castShadow = true
  group.add(srMesh)

  // --- 4. GENEROUS INVISIBLE POINTER / TOUCH HIT TARGET ---
  const hitMat = new THREE.MeshBasicMaterial({ visible: false })
  mats.push(hitMat)
  const hitGeo = new THREE.SphereGeometry(0.052, 12, 10)
  hitGeo.translate(0, 0, 0.026)
  geos.push(hitGeo)
  const hitTarget = new THREE.Mesh(hitGeo, hitMat)
  hitTarget.name = 'power-plug-hit-target'
  group.add(hitTarget)

  return {
    group,
    hitTarget,
    strainTipLocal: new THREE.Vector3(0, 0, 0.068),
    dispose: () => {
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
    },
  }
}
