import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SIDE_WALL_X } from './persianWall'

export interface PersianMirrorAssembly {
  group: THREE.Group
  setQuality: (high: boolean) => void
  dispose: () => void
}

/**
 * Generates a classic Safavid four-centred pointed arch contour for the wall-integrated mirror.
 */
function sampleMirrorArch(
  halfW: number,
  baseH: number,
  springH: number,
  apexH: number,
  segs = 20
): THREE.Vector2[] {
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
 * Builds a wall-integrated Safavid Persian Ayeneh arched mirror set directly into the left wall's
 * carved stucco arcade (x = -SIDE_WALL_X, z = +0.28 m, y = 0.34..1.16 m, facing +X into the room).
 * Integrates seamlessly with the stucco dado rail and reflects the glowing Night Garden lamp,
 * swinging bead fringe, walnut table, and opposite Persian walls live in real time!
 */
export function createPersianMirrorAssembly(highQuality: boolean): PersianMirrorAssembly {
  const group = new THREE.Group()
  group.name = 'wall-integrated-persian-mirror'

  // Integrated flush into the left Safavid wall (facing +X straight toward the lamp & salon!)
  group.position.set(-SIDE_WALL_X + 0.003, 0.0, 0.28)
  group.rotation.y = Math.PI / 2

  const geometries: THREE.BufferGeometry[] = []
  const materials: THREE.Material[] = []

  // Materials matching the Safavid room palette (ivory stucco surround + aged brass & turquoise inlay)
  const stuccoSurroundMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dbd0b8'),
    roughness: 0.85,
    metalness: 0.0,
    envMapIntensity: 0.28,
  })
  const antiqueBrassMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a48448'),
    metalness: 0.92,
    roughness: 0.34,
    envMapIntensity: 1.35,
  })
  const turquoiseInlayMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1f8696'),
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 0.9,
    clearcoatRoughness: 0.06,
  })
  const fallbackSilverMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d8dde6'),
    metalness: 0.96,
    roughness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 1.9,
  })
  materials.push(stuccoSurroundMat, antiqueBrassMat, turquoiseInlayMat, fallbackSilverMat)

  // Arch dimensions integrated neatly between dado rail (y = 0.28) and mid frieze rail (y = 1.16)
  // Width = 0.64 m, Height = 0.82 m (y = 0.31 .. 1.13 m)
  const stuccoPts = sampleMirrorArch(0.32, 0.31, 0.84, 1.12, 20)
  const brassPts = sampleMirrorArch(0.285, 0.34, 0.825, 1.085, 20)
  const glassPts = sampleMirrorArch(0.262, 0.36, 0.815, 1.06, 20)

  // 1. Carved Ivory Stucco Architectural Arch Niche Surround flush with the left wall
  const surroundShape = new THREE.Shape()
  surroundShape.moveTo(stuccoPts[0].x, stuccoPts[0].y)
  for (let i = 1; i < stuccoPts.length; i++) surroundShape.lineTo(stuccoPts[i].x, stuccoPts[i].y)
  surroundShape.closePath()

  const surroundHole = new THREE.Path()
  surroundHole.moveTo(brassPts[0].x, brassPts[0].y)
  for (let i = 1; i < brassPts.length; i++) surroundHole.lineTo(brassPts[i].x, brassPts[i].y)
  surroundHole.closePath()
  surroundShape.holes.push(surroundHole)

  const surroundGeo = new THREE.ExtrudeGeometry(surroundShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 16,
  })
  // Slight projecting sill resting atop the dado rail
  const sillGeo = new THREE.BoxGeometry(0.70, 0.022, 0.028)
  sillGeo.translate(0, 0.305, 0.012)
  const sNonIdx = [surroundGeo.toNonIndexed(), sillGeo.toNonIndexed()]
  const mergedSurround = mergeGeometries(sNonIdx, false)!
  surroundGeo.dispose()
  sillGeo.dispose()
  for (const g of sNonIdx) g.dispose()
  mergedSurround.computeVertexNormals()
  geometries.push(mergedSurround)

  const surroundMesh = new THREE.Mesh(mergedSurround, stuccoSurroundMat)
  surroundMesh.castShadow = true
  surroundMesh.receiveShadow = true
  group.add(surroundMesh)

  // 2. Recessed Antique Brass & Beaded Inner Frame hugging the mirror glass
  const brassShape = new THREE.Shape()
  brassShape.moveTo(brassPts[0].x, brassPts[0].y)
  for (let i = 1; i < brassPts.length; i++) brassShape.lineTo(brassPts[i].x, brassPts[i].y)
  brassShape.closePath()

  const brassHole = new THREE.Path()
  brassHole.moveTo(glassPts[0].x, glassPts[0].y)
  for (let i = 1; i < glassPts.length; i++) brassHole.lineTo(glassPts[i].x, glassPts[i].y)
  brassHole.closePath()
  brassShape.holes.push(brassHole)

  const brassFrame = new THREE.ExtrudeGeometry(brassShape, {
    depth: 0.013,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
    curveSegments: 16,
  })

  // Delicate inner beaded brass arch fillet
  const inner3D = glassPts.map((p) => new THREE.Vector3(p.x, p.y, 0.012))
  inner3D.push(inner3D[0].clone())
  const innerBead = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(inner3D), 80, 0.0042, 8, false)

  const bNonIdx = [brassFrame.toNonIndexed(), innerBead.toNonIndexed()]
  const mergedBrass = mergeGeometries(bNonIdx, false)!
  brassFrame.dispose()
  innerBead.dispose()
  for (const g of bNonIdx) g.dispose()
  mergedBrass.computeVertexNormals()
  geometries.push(mergedBrass)

  const brassMesh = new THREE.Mesh(mergedBrass, antiqueBrassMat)
  brassMesh.castShadow = true
  brassMesh.receiveShadow = true
  group.add(brassMesh)

  // 3. Turquoise enamel inlay cabochons echoing the glazed Persian tilework
  const cabParts: THREE.BufferGeometry[] = []
  const cabCoords: Array<[number, number]> = [
    [0, 1.076],
    [-0.273, 0.82],
    [0.273, 0.82],
    [-0.273, 0.56],
    [0.273, 0.56],
    [-0.273, 0.35],
    [0.273, 0.35],
    [0, 0.348],
  ]
  for (const [cx, cy] of cabCoords) {
    const cab = new THREE.SphereGeometry(0.0068, 12, 10)
    cab.scale(1.0, 1.25, 0.5)
    cab.translate(cx, cy, 0.016)
    cabParts.push(cab)
  }
  const cNonIdx = cabParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const mergedCabs = mergeGeometries(cNonIdx, false)!
  for (const g of cabParts) g.dispose()
  for (const g of cNonIdx) g.dispose()
  geometries.push(mergedCabs)
  group.add(new THREE.Mesh(mergedCabs, turquoiseInlayMat))

  // 4. Recessed Real-Time Arched Mirror Glass (Reflector in High quality, crisp silver fallback in Low)
  const mirrorShape = new THREE.Shape()
  mirrorShape.moveTo(glassPts[0].x, glassPts[0].y)
  for (let i = 1; i < glassPts.length; i++) mirrorShape.lineTo(glassPts[i].x, glassPts[i].y)
  mirrorShape.closePath()

  const mirrorGeo = new THREE.ShapeGeometry(mirrorShape, 20)
  geometries.push(mirrorGeo)

  const reflector = new Reflector(mirrorGeo, {
    color: 0xdde1e8,
    textureWidth: 1024,
    textureHeight: 1024,
    clipBias: 0.0025,
    multisample: 2,
  })
  reflector.name = 'wall-mirror-reflector'
  reflector.position.z = 0.008
  reflector.visible = highQuality
  group.add(reflector)

  const fallbackGlass = new THREE.Mesh(mirrorGeo, fallbackSilverMat)
  fallbackGlass.position.z = 0.008
  fallbackGlass.visible = !highQuality
  group.add(fallbackGlass)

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
