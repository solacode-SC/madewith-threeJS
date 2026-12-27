import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createCanvasTexture, createRng, periodicFbm2D } from '../textures/random'

/**
 * Generates an ornate Ming-palace painted circular ceiling roundel depicting
 * six white red-crowned cranes circling gracefully among layered auspicious clouds (xiangyun)
 * over deep mineral lapis-and-malachite sky with a gilded central lotus medallion.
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
  const R = size * 0.485

  // Deep lapis-azurite to celadon-teal temple dome sky gradient
  const bg = ctx.createRadialGradient(cx, cy, R * 0.06, cx, cy, R * 1.05)
  bg.addColorStop(0, '#36647a')
  bg.addColorStop(0.35, '#254a60')
  bg.addColorStop(0.74, '#1a3247')
  bg.addColorStop(1, '#121f2e')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, size, size)

  // Ornate outer gilded ruyi-lappet & malachite border rings
  ctx.strokeStyle = '#d1ae62'
  ctx.lineWidth = size * 0.013
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.945, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = '#6ba092'
  ctx.lineWidth = size * 0.007
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.89, 0, Math.PI * 2)
  ctx.stroke()

  // 24 gilded lotus-petal lappets around inner perimeter
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(a)
    ctx.fillStyle = i % 2 === 0 ? 'rgba(209, 174, 98, 0.28)' : 'rgba(107, 160, 146, 0.24)'
    ctx.strokeStyle = 'rgba(218, 190, 122, 0.48)'
    ctx.lineWidth = Math.max(1, size * 0.002)
    ctx.beginPath()
    ctx.arc(R * 0.885, 0, R * 0.055, Math.PI * 0.5, Math.PI * 1.5)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  // Layered multi-tone luminous auspicious clouds (xiangyun) orbiting the sky
  const drawAuspiciousCloud = (x: number, y: number, rad: number, rot: number, palette: [string, string]) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)

    // Swirling trailing silk cloud ribbon tail
    ctx.strokeStyle = palette[0]
    ctx.lineWidth = rad * 0.24
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(rad * 0.4, rad * 0.06)
    ctx.bezierCurveTo(rad * 0.95, -rad * 0.28, rad * 1.35, rad * 0.34, rad * 1.85, -rad * 0.04)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(232, 206, 144, 0.56)'
    ctx.lineWidth = Math.max(1.2, size * 0.0025)
    ctx.stroke()

    // Multi-lobed ruyi cloud head with luminous radial pigment shading
    const lobes: Array<[number, number, number]> = [
      [-rad * 0.42, rad * 0.08, rad * 0.32],
      [rad * 0.42, rad * 0.08, rad * 0.34],
      [0, -rad * 0.08, rad * 0.46],
    ]
    for (const [lx, ly, lr] of lobes) {
      const cg = ctx.createRadialGradient(lx, ly - lr * 0.25, lr * 0.1, lx, ly, lr)
      cg.addColorStop(0, palette[1])
      cg.addColorStop(1, palette[0])
      ctx.fillStyle = cg
      ctx.beginPath()
      ctx.arc(lx, ly, lr, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(236, 212, 152, 0.55)'
      ctx.lineWidth = Math.max(1.2, size * 0.0024)
      ctx.stroke()
    }
    ctx.restore()
  }

  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.18
    const dist = i % 2 === 0 ? R * 0.72 : R * 0.34
    const pal: [string, string] =
      i % 3 === 0
        ? ['rgba(88, 144, 134, 0.65)', 'rgba(182, 218, 204, 0.78)']
        : i % 3 === 1
          ? ['rgba(164, 136, 86, 0.55)', 'rgba(238, 224, 186, 0.76)']
          : ['rgba(104, 138, 174, 0.58)', 'rgba(210, 228, 242, 0.75)']
    drawAuspiciousCloud(
      cx + Math.cos(a) * dist,
      cy + Math.sin(a) * dist,
      R * (i % 2 === 0 ? 0.105 : 0.072),
      a + Math.PI * 0.5,
      pal
    )
  }

  // Central sculpted gilded double-tier lotus rosette medallion
  for (let tier = 0; tier < 2; tier++) {
    const count = tier === 0 ? 16 : 10
    const len = tier === 0 ? R * 0.21 : R * 0.13
    for (let p = 0; p < count; p++) {
      const a = (p / count) * Math.PI * 2 + tier * 0.2
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(a)
      const pg = ctx.createLinearGradient(0, 0, len, 0)
      pg.addColorStop(0, tier === 0 ? '#745420' : '#c29238')
      pg.addColorStop(0.7, tier === 0 ? '#d8b464' : '#f2d98e')
      pg.addColorStop(1, '#fff2c4')
      ctx.fillStyle = pg
      ctx.strokeStyle = 'rgba(72, 46, 18, 0.55)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(len * 0.55, -len * 0.24, len, 0)
      ctx.quadraticCurveTo(len * 0.55, len * 0.24, 0, 0)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
  }
  const heartG = ctx.createRadialGradient(cx, cy, 2, cx, cy, R * 0.068)
  heartG.addColorStop(0, '#fae6a8')
  heartG.addColorStop(1, '#a87c2c')
  ctx.fillStyle = heartG
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.068, 0, Math.PI * 2)
  ctx.fill()

  // Six richly feathered soaring white red-crowned cranes circling the central lotus
  const drawFeatheredCrane = (angle: number) => {
    const orbR = R * 0.54
    const x = cx + Math.cos(angle) * orbR
    const y = cy + Math.sin(angle) * orbR
    const sc = R * 0.22

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle + Math.PI * 0.52)

    for (const side of [-1, 1]) {
      // Shaded warm-ivory wing covert body
      const wg = ctx.createLinearGradient(0, 0, -sc * 0.2, side * sc * 0.95)
      wg.addColorStop(0, '#faf4e6')
      wg.addColorStop(0.75, '#e8dec8')
      wg.addColorStop(1, '#d2c4a6')
      ctx.fillStyle = wg
      ctx.beginPath()
      ctx.moveTo(sc * 0.14, 0)
      ctx.quadraticCurveTo(sc * 0.10, side * sc * 0.65, -sc * 0.24, side * sc * 0.98)
      ctx.quadraticCurveTo(-sc * 0.48, side * sc * 0.55, -sc * 0.34, side * sc * 0.12)
      ctx.closePath()
      ctx.fill()

      // Individual fanned primary & secondary ink-black wing feathers
      for (let f = 0; f < 7; f++) {
        const u = f / 6
        const fx = -sc * (0.14 + u * 0.22)
        const fy = side * sc * (0.18 + u * 0.74)
        ctx.fillStyle = '#1b2128'
        ctx.beginPath()
        ctx.ellipse(fx - sc * 0.08, fy, sc * 0.12, sc * 0.036, side * (-0.35 - u * 0.2), 0, Math.PI * 2)
        ctx.fill()
      }

      // Delicate gold-ochre wing feather quills
      ctx.strokeStyle = 'rgba(182, 152, 102, 0.55)'
      ctx.lineWidth = Math.max(0.9, size * 0.0014)
      for (let q = 0; q < 5; q++) {
        const u = (q + 1) / 6
        ctx.beginPath()
        ctx.moveTo(sc * 0.06, side * sc * 0.08)
        ctx.lineTo(-sc * (0.16 + u * 0.12), side * sc * (0.24 + u * 0.58))
        ctx.stroke()
      }
    }

    // Sculpted shaded crane torso & ink-black tail plumes
    const bodyG = ctx.createLinearGradient(sc * 0.3, 0, -sc * 0.45, 0)
    bodyG.addColorStop(0, '#ffffff')
    bodyG.addColorStop(0.7, '#ece3ce')
    bodyG.addColorStop(1, '#c8bba0')
    ctx.fillStyle = bodyG
    ctx.beginPath()
    ctx.ellipse(-sc * 0.04, 0, sc * 0.36, sc * 0.135, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#1b2026'
    ctx.beginPath()
    ctx.ellipse(-sc * 0.38, 0, sc * 0.17, sc * 0.085, 0, 0, Math.PI * 2)
    ctx.fill()

    // Trailing slender ink legs
    ctx.strokeStyle = '#1b2026'
    ctx.lineWidth = Math.max(1.2, sc * 0.028)
    ctx.beginPath()
    ctx.moveTo(-sc * 0.34, -sc * 0.04)
    ctx.lineTo(-sc * 0.80, -sc * 0.08)
    ctx.moveTo(-sc * 0.34, sc * 0.04)
    ctx.lineTo(-sc * 0.78, sc * 0.07)
    ctx.stroke()

    // Extended graceful neck, black throat stripe, crimson crown & golden beak
    ctx.strokeStyle = '#faf4e6'
    ctx.lineWidth = sc * 0.088
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(sc * 0.24, 0)
    ctx.quadraticCurveTo(sc * 0.52, -sc * 0.04, sc * 0.75, 0)
    ctx.stroke()

    ctx.strokeStyle = '#1e242b'
    ctx.lineWidth = sc * 0.042
    ctx.beginPath()
    ctx.moveTo(sc * 0.36, sc * 0.022)
    ctx.lineTo(sc * 0.66, sc * 0.016)
    ctx.stroke()

    ctx.fillStyle = '#c42e38' // Red crown
    ctx.beginPath()
    ctx.arc(sc * 0.74, -sc * 0.022, sc * 0.045, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#d4b262' // Ochre-gold beak
    ctx.lineWidth = Math.max(1.2, sc * 0.024)
    ctx.beginPath()
    ctx.moveTo(sc * 0.78, 0)
    ctx.lineTo(sc * 0.98, 0.01 * sc)
    ctx.stroke()

    ctx.restore()
  }

  for (let i = 0; i < 6; i++) {
    drawFeatheredCrane((i / 6) * Math.PI * 2 + 0.25)
  }

  // Aged timber-lacquer patina overlay
  const img = ctx.getImageData(0, 0, size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const m = (periodicFbm2D(x / size, y / size, 10, 10, 2, 731) - 0.5) * 12 + (rng() - 0.5) * 3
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
 * - Central painted roundel of 6 circling cranes among stylised clouds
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

  const beamParts: THREE.BufferGeometry[] = []
  const beamPositions = [-1.74, -0.78, 0.78, 1.74]
  const beamW = 0.11
  const beamH = 0.11

  for (const pos of beamPositions) {
    const bx = new THREE.BoxGeometry(roomSize, beamH, beamW)
    bx.translate(0, ceilY - beamH * 0.5, pos)
    beamParts.push(bx)
    const bz = new THREE.BoxGeometry(beamW, beamH, roomSize)
    bz.translate(pos, ceilY - beamH * 0.5, 0)
    beamParts.push(bz)
  }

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

  addOctagonRing(0.68, 0.068, 0.055, 0.082, Math.PI / 8)
  addOctagonRing(0.58, 0.048, 0.036, 0.058, 0)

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

  const ringGeo = new THREE.TorusGeometry(0.545, 0.016, 12, 64)
  ringGeo.rotateX(Math.PI / 2)
  ringGeo.translate(0, ceilY - 0.018, 0)
  const ringMesh = new THREE.Mesh(ringGeo, brassMat)
  group.add(ringMesh)

  const roundelCanvas = paintCeilingRoundelCanvas(Math.min(1024, texRes))
  const roundelTex = createCanvasTexture(
    roundelCanvas,
    true,
    THREE.ClampToEdgeWrapping,
    THREE.ClampToEdgeWrapping
  )
  const roundelMat = new THREE.MeshStandardMaterial({
    map: roundelTex,
    roughness: 0.58,
    metalness: 0.08,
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
