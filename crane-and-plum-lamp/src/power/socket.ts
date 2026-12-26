import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const SOCKET_POS = new THREE.Vector3(0.55, 0.95, -1.80)
export const PIN_SPACING = 0.019 // 19 mm European Type C/F pin spacing

export interface WallSocketHandle {
  group: THREE.Group
  socketWorldPos: THREE.Vector3
  setDragHighlight: (active: boolean, nearSnap: boolean) => void
  dispose: () => void
}

/**
 * Builds the clearly visible European Type C/F wall socket mounted on the back wall
 * at x = +0.55, y = 0.95, z = -1.80:
 * - Darker recessed plaster mounting surround so the brass plate pops at first glance
 * - 90 mm polished brass faceplate with chamfered perimeter & 2 slotted brass screws
 * - Recessed 42 mm circular well with dark pin holes (19 mm apart) & subtle grounding clips
 * - Soft luminous alignment ring that appears while dragging the plug
 */
export function createWallSocket(
  brassMat: THREE.MeshStandardMaterial
): WallSocketHandle {
  const group = new THREE.Group()
  group.name = 'european-wall-socket'
  group.position.copy(SOCKET_POS)

  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []

  // 1. Darker warm-slate mineral plaster accent panel (138 × 138 mm) framing the brass faceplate
  const panelMat = new THREE.MeshStandardMaterial({
    color: '#6b6358',
    roughness: 0.92,
    metalness: 0.0,
  })
  mats.push(panelMat)
  const panelGeo = new THREE.BoxGeometry(0.138, 0.138, 0.005)
  panelGeo.translate(0, 0, 0.0025)
  geos.push(panelGeo)
  const panelMesh = new THREE.Mesh(panelGeo, panelMat)
  panelMesh.receiveShadow = true
  panelMesh.castShadow = true
  group.add(panelMesh)

  // Thin dark rosewood trim frame around the darker plaster accent panel
  const borderMat = new THREE.MeshStandardMaterial({
    color: '#341914',
    roughness: 0.48,
    metalness: 0.05,
  })
  mats.push(borderMat)
  const bParts: THREE.BufferGeometry[] = []
  const bw = 0.146
  const bt = 0.008
  const bTop = new THREE.BoxGeometry(bw, bt, 0.008)
  bTop.translate(0, bw * 0.5 - bt * 0.5, 0.004)
  const bBot = new THREE.BoxGeometry(bw, bt, 0.008)
  bBot.translate(0, -bw * 0.5 + bt * 0.5, 0.004)
  const bL = new THREE.BoxGeometry(bt, bw - bt * 2, 0.008)
  bL.translate(-bw * 0.5 + bt * 0.5, 0, 0.004)
  const bR = new THREE.BoxGeometry(bt, bw - bt * 2, 0.008)
  bR.translate(bw * 0.5 - bt * 0.5, 0, 0.004)
  bParts.push(bTop, bBot, bL, bR)
  const bNonIdx = bParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const borderGeo = mergeGeometries(bNonIdx, false)!
  for (const g of bParts) g.dispose()
  for (const g of bNonIdx) g.dispose()
  geos.push(borderGeo)
  const borderMesh = new THREE.Mesh(borderGeo, borderMat)
  borderMesh.castShadow = true
  group.add(borderMesh)

  // 2. 90 mm Polished Brass Faceplate with central circular cutout (r = 0.021 m) for recessed well
  const polishedBrassMat = brassMat.clone()
  polishedBrassMat.color = new THREE.Color('#dfbe70')
  polishedBrassMat.roughness = 0.24
  polishedBrassMat.metalness = 1.0
  mats.push(polishedBrassMat)

  const plateSize = 0.090
  const halfP = plateSize * 0.5
  const cornerR = 0.007
  const plateShape = new THREE.Shape()
  plateShape.moveTo(-halfP + cornerR, -halfP)
  plateShape.lineTo(halfP - cornerR, -halfP)
  plateShape.quadraticCurveTo(halfP, -halfP, halfP, -halfP + cornerR)
  plateShape.lineTo(halfP, halfP - cornerR)
  plateShape.quadraticCurveTo(halfP, halfP, halfP - cornerR, halfP)
  plateShape.lineTo(-halfP + cornerR, halfP)
  plateShape.quadraticCurveTo(-halfP, halfP, -halfP, halfP - cornerR)
  plateShape.lineTo(-halfP, -halfP + cornerR)
  plateShape.quadraticCurveTo(-halfP, -halfP, -halfP + cornerR, -halfP)

  const wellHole = new THREE.Path()
  wellHole.absarc(0, 0, 0.0215, 0, Math.PI * 2, true)
  plateShape.holes.push(wellHole)

  const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.007,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0018,
    bevelSegments: 2,
    curveSegments: 32,
  })
  plateGeo.translate(0, 0, 0.005)
  plateGeo.computeVertexNormals()
  geos.push(plateGeo)

  // Two slotted brass mounting screws + top/bottom Schuko earth clips (merged with faceplate)
  const brassParts: THREE.BufferGeometry[] = [plateGeo.toNonIndexed()]
  for (const sx of [-0.032, 0.032]) {
    const screw = new THREE.CylinderGeometry(0.0032, 0.0032, 0.0035, 14)
    screw.rotateX(Math.PI / 2)
    screw.translate(sx, 0, 0.0145)
    brassParts.push(screw.toNonIndexed())
    screw.dispose()
  }
  for (const sy of [-0.0195, 0.0195]) {
    const clip = new THREE.BoxGeometry(0.0055, 0.003, 0.010)
    clip.translate(0, sy, 0.0085)
    brassParts.push(clip.toNonIndexed())
    clip.dispose()
  }
  const mergedPlate = mergeGeometries(brassParts, false)!
  for (const g of brassParts) g.dispose()
  geos.push(mergedPlate)

  const plateMesh = new THREE.Mesh(mergedPlate, polishedBrassMat)
  plateMesh.castShadow = true
  plateMesh.receiveShadow = true
  group.add(plateMesh)

  // 3. Recessed ceramic socket well & two crisp dark 4.8 mm pin holes (19 mm spacing)
  const wellMat = new THREE.MeshStandardMaterial({
    color: '#2b2824',
    roughness: 0.65,
    metalness: 0.08,
  })
  const holeMat = new THREE.MeshBasicMaterial({ color: '#080706' })
  mats.push(wellMat, holeMat)

  const wellParts: THREE.BufferGeometry[] = []
  const wellCyl = new THREE.CylinderGeometry(0.0218, 0.0218, 0.010, 32, 1, true)
  wellCyl.rotateX(Math.PI / 2)
  wellCyl.scale(-1, 1, 1) // Inward-facing wall of the recess
  wellCyl.translate(0, 0, 0.009)
  wellParts.push(wellCyl.toNonIndexed())
  wellCyl.dispose()

  const wellFloor = new THREE.CircleGeometry(0.0218, 32)
  wellFloor.translate(0, 0, 0.0052)
  wellParts.push(wellFloor.toNonIndexed())
  wellFloor.dispose()

  const wellGeo = mergeGeometries(wellParts, false)!
  for (const g of wellParts) g.dispose()
  geos.push(wellGeo)
  const wellMesh = new THREE.Mesh(wellGeo, wellMat)
  wellMesh.receiveShadow = true
  group.add(wellMesh)

  // Two dark round European pin holes + tiny brass screw slots
  const holeParts: THREE.BufferGeometry[] = []
  for (const sx of [-PIN_SPACING * 0.5, PIN_SPACING * 0.5]) {
    const hole = new THREE.CircleGeometry(0.0032, 18)
    hole.translate(sx, 0, 0.0058)
    holeParts.push(hole.toNonIndexed())
    hole.dispose()
  }
  for (const sx of [-0.032, 0.032]) {
    const slot = new THREE.PlaneGeometry(0.0046, 0.0008)
    slot.rotateZ(0.45)
    slot.translate(sx, 0, 0.0165)
    holeParts.push(slot.toNonIndexed())
    slot.dispose()
  }
  const holeGeo = mergeGeometries(holeParts, false)!
  for (const g of holeParts) g.dispose()
  geos.push(holeGeo)
  group.add(new THREE.Mesh(holeGeo, holeMat))

  // 4. Soft glowing target ring marking the socket while dragging the plug
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f4d48c'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  mats.push(ringMat)
  const ringGeo = new THREE.RingGeometry(0.028, 0.036, 48)
  ringGeo.translate(0, 0, 0.0175)
  geos.push(ringGeo)
  const ringMesh = new THREE.Mesh(ringGeo, ringMat)
  ringMesh.visible = false
  group.add(ringMesh)

  const idleRingColor = new THREE.Color('#e8c87d')
  const snapRingColor = new THREE.Color('#9df0ba')

  return {
    group,
    socketWorldPos: SOCKET_POS.clone(),
    setDragHighlight: (active, nearSnap) => {
      ringMesh.visible = active
      if (active) {
        ringMat.color.copy(nearSnap ? snapRingColor : idleRingColor)
        ringMat.opacity = nearSnap ? 0.85 : 0.42
        const s = nearSnap ? 1.12 : 1.0
        ringMesh.scale.set(s, s, 1)
      }
    },
    dispose: () => {
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
    },
  }
}
