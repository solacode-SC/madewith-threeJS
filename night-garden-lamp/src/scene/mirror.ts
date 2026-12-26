import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export interface PersianMirrorAssembly {
  group: THREE.Group
  setQuality: (high: boolean) => void
  dispose: () => void
}

/**
 * Generates a pointed Persian four-centred arch contour for the antique Ayeneh salon mirror.
 */
function sampleMirrorArch(halfW: number, baseH: number, springH: number, apexH: number, segs = 18): THREE.Vector2[] {
  const pts: THREE.Vector2[] = []
  pts.push(new THREE.Vector2(-halfW, baseH))
  const leftCurve = new THREE.CubicBezierCurve(
    new THREE.Vector2(-halfW, springH),
    new THREE.Vector2(-halfW, springH + (apexH - springH) * 0.62),
    new THREE.Vector2(-halfW * 0.42, springH + (apexH - springH) * 0.88),
    new THREE.Vector2(0, apexH)
  )
  const rightCurve = new THREE.CubicBezierCurve(
    new THREE.Vector2(0, apexH),
    new THREE.Vector2(halfW * 0.42, springH + (apexH - springH) * 0.88),
    new THREE.Vector2(halfW, springH + (apexH - springH) * 0.62),
    new THREE.Vector2(halfW, springH)
  )
  const lp = leftCurve.getPoints(segs)
  const rp = rightCurve.getPoints(segs)
  for (let i = 0; i < lp.length; i++) pts.push(lp[i])
  for (let i = 1; i < rp.length; i++) pts.push(rp[i])
  pts.push(new THREE.Vector2(halfW, baseH))
  return pts
}

/**
 * Builds an ornate antique Persian arched brass & turquoise-inlaid mirror (Ayeneh)
 * standing on the back-left of the walnut table, angled optically toward the lamp and viewer
 * so its real-time Three.js Reflector pane mirrors the glowing silk dome, moving bead fringe,
 * and Safavid wall behind it!
 */
export function createPersianMirrorAssembly(highQuality: boolean): PersianMirrorAssembly {
  const group = new THREE.Group()
  group.name = 'antique-persian-mirror'

  // Optically angled on back-left of the walnut tabletop so from both the hero 3/4 view and Mirror preset
  // it reflects the glowing Night Garden silk dome, embroidered flowers, and sparkling glass beads LIVE!
  group.position.set(-0.48, 0.0, -0.15)
  group.rotation.y = 0.99 // ~56.7° facing right-forward toward lamp & camera

  const tiltGroup = new THREE.Group()
  tiltGroup.rotation.x = -0.145 // Classic antique vanity easel tilt (~8.3° upward) framing the silk dome
  group.add(tiltGroup)

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []

  // Materials
  const antiqueBrassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9f8048'),
    metalness: 0.92,
    roughness: 0.34,
    envMapIntensity: 1.35,
  })
  const turquoiseCabMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#248c9c'),
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 0.9,
    clearcoatRoughness: 0.06,
  })
  const woodBackMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#342218'),
    roughness: 0.68,
    metalness: 0.04,
  })
  const fallbackSilverMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d8dde6'),
    metalness: 0.96,
    roughness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 1.9,
  })
  materials.push(antiqueBrassMat, turquoiseCabMat, woodBackMat, fallbackSilverMat)

  // Mirror dimensions: ~0.27 m wide × 0.44 m tall
  const outerPts = sampleMirrorArch(0.135, 0.022, 0.295, 0.425, 18)
  const innerPts = sampleMirrorArch(0.114, 0.042, 0.288, 0.398, 18)

  // 1. Extruded Carved Brass Arched Frame (outer contour with pointed arch cutout for glass)
  const frameShape = new THREE.Shape()
  frameShape.moveTo(outerPts[0].x, outerPts[0].y)
  for (let i = 1; i < outerPts.length; i++) frameShape.lineTo(outerPts[i].x, outerPts[i].y)
  frameShape.closePath()

  const glassHole = new THREE.Path()
  glassHole.moveTo(innerPts[0].x, innerPts[0].y)
  for (let i = 1; i < innerPts.length; i++) glassHole.lineTo(innerPts[i].x, innerPts[i].y)
  glassHole.closePath()
  frameShape.holes.push(glassHole)

  const frameExtrude = new THREE.ExtrudeGeometry(frameShape, {
    depth: 0.015,
    bevelEnabled: true,
    bevelThickness: 0.0045,
    bevelSize: 0.004,
    bevelSegments: 3,
    curveSegments: 16,
  })
  frameExtrude.translate(0, 0, -0.014)

  const brassParts: THREE.BufferGeometry[] = [frameExtrude]

  // Projecting beaded inner brass fillet framing the mirror glass cleanly
  const inner3D = innerPts.map((p) => new THREE.Vector3(p.x, p.y, 0.004))
  inner3D.push(inner3D[0].clone())
  brassParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(inner3D), 72, 0.0036, 8, false))

  // Sculpted lotus-finial crest crowning the pointed arch apex (y = 0.425 .. 0.478 m)
  const crestProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.422),
    new THREE.Vector2(0.018, 0.426),
    new THREE.Vector2(0.024, 0.436),
    new THREE.Vector2(0.014, 0.448),
    new THREE.Vector2(0.018, 0.456),
    new THREE.Vector2(0.009, 0.468),
    new THREE.Vector2(0.001, 0.478),
  ]
  const crestGeo = new THREE.LatheGeometry(crestProfile, 16)
  crestGeo.scale(1.0, 1.0, 0.45)
  crestGeo.translate(0, 0, -0.004)
  brassParts.push(crestGeo)

  // Two scrolled brass feet resting solidly on the walnut tabletop at y = 0.000 m
  for (const side of [-1, 1]) {
    const foot = new THREE.CylinderGeometry(0.009, 0.014, 0.024, 14)
    foot.translate(side * 0.105, 0.012, -0.005)
    brassParts.push(foot)
  }

  const brassNonIdx = brassParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedBrass = mergeGeometries(brassNonIdx, false)!
  for (const g of brassParts) g.dispose()
  for (const g of brassNonIdx) g.dispose()
  mergedBrass.computeVertexNormals()
  geometries.push(mergedBrass)

  const brassMesh = new THREE.Mesh(mergedBrass, antiqueBrassMat)
  brassMesh.castShadow = true
  brassMesh.receiveShadow = true
  tiltGroup.add(brassMesh)

  // 2. Turquoise enamel cabochon accents set into the brass arch frame (apex & shoulders)
  const cabParts: THREE.BufferGeometry[] = []
  const cabPositions: Array<[number, number, number]> = [
    [0, 0.412, 0.005],
    [-0.124, 0.285, 0.005],
    [0.124, 0.285, 0.005],
    [-0.124, 0.055, 0.005],
    [0.124, 0.055, 0.005],
    [0, 0.032, 0.005],
  ]
  for (const [cx, cy, cz] of cabPositions) {
    const cab = new THREE.SphereGeometry(0.0052, 12, 10)
    cab.scale(1.0, 1.25, 0.55)
    cab.translate(cx, cy, cz)
    cabParts.push(cab)
  }
  const cabNonIdx = cabParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedCabs = mergeGeometries(cabNonIdx, false)!
  for (const g of cabParts) g.dispose()
  for (const g of cabNonIdx) g.dispose()
  geometries.push(mergedCabs)
  const cabMesh = new THREE.Mesh(mergedCabs, turquoiseCabMat)
  tiltGroup.add(cabMesh)

  // 3. Solid walnut backplate & hinged rear easel strut (resting cleanly on y = 0.000 m)
  const backShape = new THREE.Shape()
  backShape.moveTo(outerPts[0].x * 0.96, outerPts[0].y + 0.004)
  for (let i = 1; i < outerPts.length; i++) {
    backShape.lineTo(outerPts[i].x * 0.96, outerPts[i].y - 0.004)
  }
  backShape.closePath()
  const backGeo = new THREE.ExtrudeGeometry(backShape, {
    depth: 0.006,
    bevelEnabled: false,
    curveSegments: 14,
  })
  backGeo.translate(0, 0, -0.021)

  const easelStrut = new THREE.BoxGeometry(0.036, 0.25, 0.010)
  easelStrut.rotateX(0.36)
  easelStrut.translate(0, 0.12, -0.068)

  const backNonIdx = [backGeo.toNonIndexed(), easelStrut.toNonIndexed()]
  const mergedBack = mergeGeometries(backNonIdx, false)!
  backGeo.dispose()
  easelStrut.dispose()
  for (const g of backNonIdx) g.dispose()
  mergedBack.computeVertexNormals()
  geometries.push(mergedBack)

  const backMesh = new THREE.Mesh(mergedBack, woodBackMat)
  backMesh.castShadow = true
  backMesh.receiveShadow = true
  tiltGroup.add(backMesh)

  // 4. Pointed Arch Mirror Glass Geometry (real-time Reflector in High quality + glossy fallback in Low)
  const mirrorShape = new THREE.Shape()
  mirrorShape.moveTo(innerPts[0].x, innerPts[0].y)
  for (let i = 1; i < innerPts.length; i++) mirrorShape.lineTo(innerPts[i].x, innerPts[i].y)
  mirrorShape.closePath()

  const mirrorGeo = new THREE.ShapeGeometry(mirrorShape, 20)
  geometries.push(mirrorGeo)

  const reflector = new Reflector(mirrorGeo, {
    color: 0xdce0e8, // Crisp subtly-warm antique silvered glass
    textureWidth: 768,
    textureHeight: 1024,
    clipBias: 0.0025,
    multisample: 2,
  })
  reflector.name = 'persian-mirror-reflector'
  reflector.position.z = 0.0012
  reflector.visible = highQuality
  tiltGroup.add(reflector)

  const fallbackGlass = new THREE.Mesh(mirrorGeo, fallbackSilverMat)
  fallbackGlass.position.z = 0.0012
  fallbackGlass.visible = !highQuality
  tiltGroup.add(fallbackGlass)

  return {
    group,
    setQuality: (high: boolean) => {
      reflector.visible = high
      fallbackGlass.visible = !high
    },
    dispose: () => {
      reflector.dispose()
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
    },
  }
}
