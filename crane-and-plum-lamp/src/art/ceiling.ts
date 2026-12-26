import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createCanvasTexture, createRng, periodicFbm2D } from '../textures/random'

/**
 * Generates the painted circular ceiling roundel depicting white red-crowned cranes
 * circling among stylised auspicious clouds (xiangyun) on deep mineral blue-celadon ground.
 * Strictly zero characters or seals.
 */
function paintCeilingRoundelCanvas(size: number): HTMLCanvasElement {
  const rng = createRng(54109)
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!

  const cx = size * 0.5
  const cy = size * 0.5
  const R = size * 0.48

  // Deep mineral indigo-teal temple-ceiling ground
  const bg = ctx.createRadialGradient(cx, cy, R * 0.08, cx, cy, R * 1.04)
  bg.addColorStop(0, '#2a4a5e')
  bg.addColorStop(0.58, '#1e3548')
  bg.addColorStop(1, '#162433')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, size, size)

  // Concentric antique-gold & celadon decorative border rings
  ctx.strokeStyle = '#c5a15a'
  ctx.lineWidth = size * 0.012
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.94, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = '#7ea398'
  ctx.lineWidth = size * 0.006
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.89, 0, Math.PI * 2)
  ctx.stroke()

  // Central carved-style golden lotus/sunburst rosette medallion
  for (let p = 0; p < 12; p++) {
    const a = (p / 12) * Math.PI * 2
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(a)
    ctx.fillStyle = p % 2 === 0 ? 'rgba(197, 161, 90, 0.55)' : 'rgba(126, 163, 152, 0.45)'
    ctx.beginPath()
    ctx.ellipse(R * 0.13, 0, R * 0.10, R * 0.042, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = '#c5a15a'
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.06, 0, Math.PI * 2)
  ctx.fill()

  // Stylised swirling auspicious clouds (xiangyun) in celadon, ivory & pale ochre
  const drawCloudScroll = (x: number, y: number, rad: number, rot: number, tint: string) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.fillStyle = tint
    ctx.strokeStyle = 'rgba(218, 192, 128, 0.52)'
    ctx.lineWidth = Math.max(1.2, size * 0.0032)

    ctx.beginPath()
    ctx.arc(0, 0, rad * 0.42, Math.PI * 0.75, Math.PI * 2.25)
    ctx.arc(rad * 0.44, rad * 0.08, rad * 0.30, Math.PI * 1.1, Math.PI * 2.4)
    ctx.arc(-rad * 0.42, rad * 0.08, rad * 0.28, Math.PI * 0.6, Math.PI * 1.95)
    ctx.fill()
    ctx.stroke()

    // Trailing ribbon tail
    ctx.beginPath()
    ctx.moveTo(rad * 0.65, rad * 0.08)
    ctx.bezierCurveTo(rad * 1.1, -rad * 0.22, rad * 1.35, rad * 0.32, rad * 1.75, rad * 0.04)
    ctx.stroke()
    ctx.restore()
  }

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.15
    const dist = i % 2 === 0 ? R * 0.72 : R * 0.34
    drawCloudScroll(
      cx + Math.cos(a) * dist,
      cy + Math.sin(a) * dist,
      R * (i % 2 === 0 ? 0.11 : 0.075),
      a + Math.PI * 0.5,
      i % 3 === 0 ? 'rgba(138, 174, 164, 0.46)' : 'rgba(216, 206, 184, 0.36)'
    )
  }

  // Four soaring white red-crowned cranes circling gracefully around the centre
  const drawCirclingCrane = (angle: number) => {
    const orbR = R * 0.54
    const x = cx + Math.cos(angle) * orbR
    const y = cy + Math.sin(angle) * orbR
    const sc = R * 0.24

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle + Math.PI * 0.52) // Tangent to the circular flight path

    // Spread wings (ivory plumage with ink-black secondary tips)
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#ede5d2'
      ctx.strokeStyle = 'rgba(204, 178, 120, 0.65)'
      ctx.lineWidth = Math.max(1.2, size * 0.0025)
      ctx.beginPath()
      ctx.moveTo(sc * 0.12, 0)
      ctx.quadraticCurveTo(sc * 0.08, side * sc * 0.62, -sc * 0.26, side * sc * 0.96)
      ctx.quadraticCurveTo(-sc * 0.48, side * sc * 0.52, -sc * 0.34, side * sc * 0.12)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Ink-black trailing flight feathers
      ctx.fillStyle = '#20262c'
      ctx.beginPath()
      ctx.moveTo(-sc * 0.16, side * sc * 0.22)
      ctx.quadraticCurveTo(-sc * 0.34, side * sc * 0.68, -sc * 0.28, side * sc * 0.92)
      ctx.quadraticCurveTo(-sc * 0.46, side * sc * 0.48, -sc * 0.32, side * sc * 0.10)
      ctx.closePath()
      ctx.fill()
    }

    // Slender crane body + black tail plume
    ctx.fillStyle = '#f2ebdc'
    ctx.beginPath()
    ctx.ellipse(-sc * 0.05, 0, sc * 0.36, sc * 0.13, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#1f252b'
    ctx.beginPath()
    ctx.ellipse(-sc * 0.38, 0, sc * 0.16, sc * 0.08, 0, 0, Math.PI * 2)
    ctx.fill()

    // Trailing legs
    ctx.strokeStyle = '#1f252b'
    ctx.lineWidth = Math.max(1.2, sc * 0.03)
    ctx.beginPath()
    ctx.moveTo(-sc * 0.35, -sc * 0.04)
    ctx.lineTo(-sc * 0.78, -sc * 0.08)
    ctx.moveTo(-sc * 0.35, sc * 0.04)
    ctx.lineTo(-sc * 0.76, sc * 0.07)
    ctx.stroke()

    // Extended neck, black throat, red crown, ochre beak
    ctx.strokeStyle = '#f2ebdc'
    ctx.lineWidth = sc * 0.085
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(sc * 0.24, 0)
    ctx.quadraticCurveTo(sc * 0.52, -sc * 0.04, sc * 0.74, 0)
    ctx.stroke()

    ctx.strokeStyle = '#23282e'
    ctx.lineWidth = sc * 0.04
    ctx.beginPath()
    ctx.moveTo(sc * 0.36, sc * 0.02)
    ctx.lineTo(sc * 0.64, sc * 0.015)
    ctx.stroke()

    ctx.fillStyle = '#b9343c' // Red crown
    ctx.beginPath()
    ctx.arc(sc * 0.74, -sc * 0.02, sc * 0.042, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#c8a65a' // Beak
    ctx.lineWidth = Math.max(1.2, sc * 0.025)
    ctx.beginPath()
    ctx.moveTo(sc * 0.78, 0)
    ctx.lineTo(sc * 0.96, 0.01 * sc)
    ctx.stroke()

    ctx.restore()
  }

  for (let i = 0; i < 4; i++) {
    drawCirclingCrane((i / 4) * Math.PI * 2 + 0.35)
  }

  // Aged timber-lacquer mineral patina overlay
  const img = ctx.getImageData(0, 0, size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const m = (periodicFbm2D(x / size, y / size, 9, 9, 2, 731) - 0.5) * 14 + (rng() - 0.5) * 3
      const i = (y * size + x) * 4
      img.data[i] = Math.min(255, Math.max(0, img.data[i] + m))
      img.data[i + 1] = Math.min(255, Math.max(0, img.data[i + 1] + m))
      img.data[i + 2] = Math.min(255, Math.max(0, img.data[i + 2] + m))
    }
  }
  ctx.putImageData(img, 0, 0)

  return c
}

/**
 * Builds the 3.6 × 3.6 m real 3D timber coffered ceiling at y = 2.80 m with:
 * - Intersecting deep rosewood coffer beams (3 × 3 bays)
 * - Carved stepped octagonal dome frames (zaojing) in the central coffer
 * - Central painted roundel of cranes circling among stylised clouds
 */
export function createCofferedCeiling(
  texRes: number,
  rosewoodMat: THREE.MeshPhysicalMaterial,
  brassMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'timber-coffered-ceiling'

  const roomSize = 3.6
  const ceilY = 2.8

  // 1. Recessed timber ceiling deck slightly above the beams (y = 2.80 m)
  const deckMat = new THREE.MeshStandardMaterial({
    color: '#342119',
    roughness: 0.72,
    metalness: 0.04,
  })
  const deckGeo = new THREE.PlaneGeometry(roomSize, roomSize)
  deckGeo.rotateX(Math.PI / 2)
  deckGeo.translate(0, ceilY, 0)
  const deckMesh = new THREE.Mesh(deckGeo, deckMat)
  deckMesh.receiveShadow = true
  group.add(deckMesh)

  // 2. Real 3D rosewood coffer beams + perimeter cornice + stepped carved octagonal frames (merged!)
  const beamParts: THREE.BufferGeometry[] = []
  const beamPositions = [-1.74, -0.78, 0.78, 1.74]
  const beamW = 0.11
  const beamH = 0.11

  for (const pos of beamPositions) {
    // Beams along X
    const bx = new THREE.BoxGeometry(roomSize, beamH, beamW)
    bx.translate(0, ceilY - beamH * 0.5, pos)
    beamParts.push(bx)
    // Beams along Z
    const bz = new THREE.BoxGeometry(beamW, beamH, roomSize)
    bz.translate(pos, ceilY - beamH * 0.5, 0)
    beamParts.push(bz)
  }

  // Stepped carved octagonal frames (Zaojing) inside the central 1.45 × 1.45 m coffer bay
  const addOctagonRing = (radius: number, thick: number, dropY: number, height: number, rotOffset = Math.PI / 8) => {
    const sides = 8
    const sideLen = 2 * radius * Math.tan(Math.PI / sides) + thick * 0.45
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + rotOffset
      const seg = new THREE.BoxGeometry(sideLen, height, thick)
      seg.rotateY(-a)
      seg.translate(Math.sin(a) * radius, ceilY - dropY, Math.cos(a) * radius)
      beamParts.push(seg)
    }
  }

  // Outer carved octagonal frame + rotated inner stepped octagonal frame
  addOctagonRing(0.68, 0.068, 0.055, 0.082, Math.PI / 8)
  addOctagonRing(0.58, 0.048, 0.036, 0.058, 0)

  // Subtle coffer moulding strips inside the 8 peripheral bays
  const bayCenters: Array<[number, number]> = [
    [-1.26, -1.26],
    [0, -1.26],
    [1.26, -1.26],
    [-1.26, 0],
    [1.26, 0],
    [-1.26, 1.26],
    [0, 1.26],
    [1.26, 1.26],
  ]
  for (const [bx, bz] of bayCenters) {
    const wBay = bx === 0 ? 1.32 : 0.72
    const dBay = bz === 0 ? 1.32 : 0.72
    for (const sy of [-1, 1]) {
      const mX = new THREE.BoxGeometry(wBay, 0.035, 0.032)
      mX.translate(bx, ceilY - 0.02, bz + sy * (dBay * 0.5 - 0.02))
      beamParts.push(mX)
    }
    for (const sx of [-1, 1]) {
      const mZ = new THREE.BoxGeometry(0.032, 0.035, dBay)
      mZ.translate(bx + sx * (wBay * 0.5 - 0.02), ceilY - 0.02, bz)
      beamParts.push(mZ)
    }
  }

  const bNonIdx = beamParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const beamsGeo = mergeGeometries(bNonIdx, false)!
  for (const g of beamParts) g.dispose()
  for (const g of bNonIdx) g.dispose()
  beamsGeo.computeVertexNormals()

  const beamsMesh = new THREE.Mesh(beamsGeo, rosewoodMat)
  beamsMesh.castShadow = true
  beamsMesh.receiveShadow = true
  group.add(beamsMesh)

  // 3. Aged-gold circular trim ring hugging the painted roundel
  const ringGeo = new THREE.TorusGeometry(0.545, 0.016, 12, 64)
  ringGeo.rotateX(Math.PI / 2)
  ringGeo.translate(0, ceilY - 0.018, 0)
  const ringMesh = new THREE.Mesh(ringGeo, brassMat)
  group.add(ringMesh)

  // 4. Central painted roundel of cranes circling among stylised clouds (facing straight down -Y)
  const roundelCanvas = paintCeilingRoundelCanvas(texRes)
  const roundelTex = createCanvasTexture(
    roundelCanvas,
    true,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  )
  const roundelMat = new THREE.MeshStandardMaterial({
    map: roundelTex,
    roughness: 0.62,
    metalness: 0.06,
  })
  const roundelGeo = new THREE.CircleGeometry(0.545, 64)
  roundelGeo.rotateX(Math.PI / 2)
  roundelGeo.translate(0, ceilY - 0.012, 0)
  const roundelMesh = new THREE.Mesh(roundelGeo, roundelMat)
  roundelMesh.name = 'ceiling-cranes-roundel'
  roundelMesh.receiveShadow = true
  group.add(roundelMesh)

  return {
    group,
    dispose: () => {
      deckGeo.dispose()
      deckMat.dispose()
      beamsGeo.dispose()
      ringGeo.dispose()
      roundelGeo.dispose()
      roundelTex.dispose()
      roundelMat.dispose()
    },
  }
}
