import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SalonTextures } from '../textures/salonTextures'
import { ROOM_D, ROOM_HALF_X } from './europeanRoom'

export const CONSOLE_TOP_Y = 0.76
export const CONSOLE_Z = 0.40

export interface SalonFurnitureHandle {
  group: THREE.Group
  dispose: () => void
}

function bevelBox(w: number, h: number, d: number, b = 0.004): THREE.BufferGeometry {
  const bv = Math.min(b, w * 0.2, h * 0.2, d * 0.35)
  const iw = Math.max(0.001, w - bv * 2)
  const ih = Math.max(0.001, h - bv * 2)
  const id = Math.max(0.001, d - bv * 2)
  const sh = new THREE.Shape()
  sh.moveTo(-iw * 0.5, -ih * 0.5)
  sh.lineTo(iw * 0.5, -ih * 0.5)
  sh.lineTo(iw * 0.5, ih * 0.5)
  sh.lineTo(-iw * 0.5, ih * 0.5)
  sh.closePath()
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: bv,
    bevelSize: bv,
    bevelSegments: 1,
    curveSegments: 2,
  })
  g.translate(0, 0, -id * 0.5)
  g.computeVertexNormals()
  return g
}

/**
 * Curated Classical European Salon Furnishings & Tabletop Styling:
 * - Louis XVI Walnut & Verde Antico Marble Console Table (supports the Hero Ruby Lamp at y = 0.76 m!)
 * - Stacked gold-stamped leather antique French books, brass spectacles, crimson rose in porcelain bud vase,
 *   engraved brass tray with crystal decanter & cognac tumbler, gold-rimmed teacup & saucer
 * - Tufted Burgundy-Velvet Louis XVI Bergère Armchair + Round Brass/Carrara Marble Guéridon Side Table
 * - Louis XVI Gilded Mantel Clock & twin brass candlesticks on the Carrara marble fireplace shelf
 * - Classic Walnut Parisian Bookcase along the rear-left wall stocked with antique leather volumes
 */
export function createSalonFurniture(tex: SalonTextures): SalonFurnitureHandle {
  const group = new THREE.Group()
  group.name = 'european-salon-furniture'

  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []

  const toNI = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g.clone())
  const mergeAndPush = (parts: THREE.BufferGeometry[]) => {
    const ni = parts.map(toNI)
    const m = mergeGeometries(ni, false)!
    for (const p of parts) p.dispose()
    for (const p of ni) p.dispose()
    geos.push(m)
    return m
  }

  // --- SHARED MATERIALS ---
  const walnutMat = new THREE.MeshStandardMaterial({
    map: tex.walnutColor,
    normalMap: tex.walnutNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.36,
    metalness: 0.04,
    envMapIntensity: 1.1,
  })
  const verdeMarbleMat = new THREE.MeshStandardMaterial({
    map: tex.verdeMarbleColor,
    roughness: 0.12,
    metalness: 0.05,
    envMapIntensity: 1.55,
  })
  const carraraMat = new THREE.MeshStandardMaterial({
    map: tex.carraraColor,
    roughness: 0.14,
    metalness: 0.04,
    envMapIntensity: 1.35,
  })
  const giltMat = new THREE.MeshStandardMaterial({
    color: '#cfa34e',
    metalness: 0.94,
    roughness: 0.28,
    envMapIntensity: 1.45,
  })
  const velvetMat = new THREE.MeshPhysicalMaterial({
    color: '#641424',
    roughness: 0.84,
    metalness: 0.0,
    sheen: 1.0,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color('#c8445c'),
  })
  const tuftedVelvetMat = new THREE.MeshPhysicalMaterial({
    color: '#641424',
    normalMap: tex.tuftedVelvetNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.82,
    metalness: 0.0,
    sheen: 1.0,
    sheenRoughness: 0.40,
    sheenColor: new THREE.Color('#cc4860'),
  })
  // Woven French ivory-and-gold damask brocade texture for the sculpted throw pillow!
  const pilC = document.createElement('canvas')
  pilC.width = 256
  pilC.height = 256
  const pc = pilC.getContext('2d')!
  pc.fillStyle = '#e7dac0'
  pc.fillRect(0, 0, 256, 256)
  // Fine silk weave crosshatch
  for (let y = 0; y < 256; y += 3) {
    pc.fillStyle = y % 6 === 0 ? 'rgba(255,250,238,0.14)' : 'rgba(130,104,64,0.08)'
    pc.fillRect(0, y, 256, 1.5)
  }
  // Classic Louis XVI antique-gold damask floral diamond motifs
  pc.strokeStyle = 'rgba(176, 134, 62, 0.55)'
  pc.fillStyle = 'rgba(184, 144, 72, 0.42)'
  pc.lineWidth = 2
  for (let gy = 32; gy < 256; gy += 64) {
    for (let gx = 32; gx < 256; gx += 64) {
      pc.beginPath()
      pc.moveTo(gx, gy - 22)
      pc.quadraticCurveTo(gx + 14, gy, gx, gy + 22)
      pc.quadraticCurveTo(gx - 14, gy, gx, gy - 22)
      pc.fill()
      pc.stroke()
      pc.beginPath()
      pc.arc(gx + 32, gy + 32, 6, 0, Math.PI * 2)
      pc.fill()
    }
  }
  const brocadeTex = new THREE.CanvasTexture(pilC)
  brocadeTex.colorSpace = THREE.SRGBColorSpace
  const brocadePillowMat = new THREE.MeshPhysicalMaterial({
    map: brocadeTex,
    roughness: 0.66,
    metalness: 0.06,
    sheen: 0.9,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color('#fff2d2'),
  })
  const sageVelvetMat = new THREE.MeshStandardMaterial({
    color: '#5a7466',
    roughness: 0.84,
    metalness: 0.02,
  })
  const navyLeatherMat = new THREE.MeshStandardMaterial({ color: '#213148', roughness: 0.62 })
  const parchmentMat = new THREE.MeshStandardMaterial({ color: '#ede3cc', roughness: 0.88 })
  const porcelainMat = new THREE.MeshStandardMaterial({
    color: '#f5f0e6',
    roughness: 0.10,
    metalness: 0.04,
    envMapIntensity: 1.45,
  })
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: '#cfe2ec',
    roughness: 0.02,
    metalness: 0.14,
    transparent: true,
    opacity: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    envMapIntensity: 2.8,
    depthWrite: false,
  })
  const cognacMat = new THREE.MeshStandardMaterial({
    color: '#7c2b08',
    roughness: 0.05,
    metalness: 0.10,
    transparent: true,
    opacity: 0.94,
  })
  const roseMat = new THREE.MeshStandardMaterial({ color: '#8f1224', roughness: 0.48, side: THREE.DoubleSide })
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3b5834', roughness: 0.64, side: THREE.DoubleSide })

  mats.push(
    walnutMat,
    verdeMarbleMat,
    carraraMat,
    giltMat,
    velvetMat,
    tuftedVelvetMat,
    brocadePillowMat,
    sageVelvetMat,
    navyLeatherMat,
    parchmentMat,
    porcelainMat,
    crystalMat,
    cognacMat,
    roseMat,
    leafMat
  )

  const walnutParts: THREE.BufferGeometry[] = []
  const giltParts: THREE.BufferGeometry[] = []

  // =========================================================================
  // 1. HERO LOUIS XVI WALNUT & VERDE ANTICO MARBLE CONSOLE TABLE (y = 0..0.76, z = 0.40)
  // =========================================================================
  const tW = 1.28
  const tD = 0.56
  const slabThick = 0.030

  // Bevelled Verde Antico green marble tabletop
  const marbleSlab = bevelBox(tW, slabThick, tD, 0.006)
  marbleSlab.translate(0, CONSOLE_TOP_Y - slabThick * 0.5, CONSOLE_Z)
  geos.push(marbleSlab)
  const marbleMesh = new THREE.Mesh(marbleSlab, verdeMarbleMat)
  marbleMesh.castShadow = true
  marbleMesh.receiveShadow = true
  group.add(marbleMesh)

  // Walnut frieze apron + gilded beading + central rosette medallion
  const apronH = 0.092
  const apronY = CONSOLE_TOP_Y - slabThick - apronH * 0.5
  const apronBox = bevelBox(tW - 0.08, apronH, tD - 0.08, 0.004)
  apronBox.translate(0, apronY, CONSOLE_Z)
  walnutParts.push(apronBox)

  // Gilded bronze moulding rim & central carved Louis XVI rosette on front apron
  const frontBead = bevelBox(tW - 0.14, 0.009, 0.010, 0.002)
  frontBead.translate(0, apronY - apronH * 0.36, CONSOLE_Z + (tD - 0.08) * 0.5 + 0.003)
  const rosette = new THREE.SphereGeometry(0.032, 16, 10)
  rosette.scale(1.6, 0.85, 0.35)
  rosette.translate(0, apronY, CONSOLE_Z + (tD - 0.08) * 0.5 + 0.005)
  giltParts.push(frontBead, rosette)

  // 4 Turned & Tapered Fluted Walnut Legs + Gilded Brass Collar Rings & Sabot Feet!
  const legH = CONSOLE_TOP_Y - slabThick - apronH
  for (const lx of [-tW * 0.44, tW * 0.44]) {
    for (const lz of [CONSOLE_Z - tD * 0.38, CONSOLE_Z + tD * 0.38]) {
      const legProf = [
        new THREE.Vector2(0.015, 0),
        new THREE.Vector2(0.019, 0.06),
        new THREE.Vector2(0.028, legH - 0.08),
        new THREE.Vector2(0.034, legH - 0.04),
        new THREE.Vector2(0.032, legH),
      ]
      const leg = new THREE.LatheGeometry(legProf, 16)
      leg.translate(lx, 0, lz)
      walnutParts.push(leg)

      // Brass sabot foot + upper neck collar
      const sabot = new THREE.CylinderGeometry(0.019, 0.016, 0.052, 14)
      sabot.translate(lx, 0.026, lz)
      const collar = new THREE.TorusGeometry(0.032, 0.0045, 6, 16)
      collar.rotateX(Math.PI / 2)
      collar.translate(lx, legH - 0.04, lz)
      giltParts.push(sabot, collar)
    }
  }

  // Lower walnut stretcher shelf connecting the 4 legs (y = 0.21 m)
  const stretcher = bevelBox(tW - 0.14, 0.022, tD - 0.16, 0.004)
  stretcher.translate(0, 0.21, CONSOLE_Z)
  walnutParts.push(stretcher)

  // =========================================================================
  // 2. CURATED TABLETOP SALON ACCESSORIES ON CONSOLE (y = 0.76 m, CLEAR OF HERO LAMP!)
  // =========================================================================
  // 2A. Stack of 3 Antique Leather-Bound French Books (left side x = -0.37, z = 0.43)
  const bookSpecs: Array<[number, number, number, number, THREE.Material, number]> = [
    [0.21, 0.028, 0.148, 0, velvetMat, 0.14],
    [0.19, 0.024, 0.136, 0.028, sageVelvetMat, -0.08],
    [0.175, 0.022, 0.126, 0.052, navyLeatherMat, 0.22],
  ]
  for (const [bw, bh, bd, by, bMat, rot] of bookSpecs) {
    const bg = new THREE.Group()
    bg.position.set(-0.37, CONSOLE_TOP_Y + by + bh * 0.5, 0.43)
    bg.rotation.y = rot
    const cover = bevelBox(bw, bh, bd, 0.002)
    const pages = bevelBox(bw - 0.012, bh - 0.006, bd - 0.012, 0.001)
    pages.translate(0.004, 0, 0.004)
    geos.push(cover, pages)
    const cm = new THREE.Mesh(cover, bMat)
    cm.castShadow = true
    bg.add(cm, new THREE.Mesh(pages, parchmentMat))
    // Gilded spine ribs
    for (const rx of [-bw * 0.3, 0, bw * 0.3]) {
      const rib = bevelBox(0.004, bh * 0.85, 0.004, 0.001)
      rib.translate(rx, 0, bd * 0.5 + 0.001)
      geos.push(rib)
      bg.add(new THREE.Mesh(rib, giltMat))
    }
    group.add(bg)
  }

  // Brass reading spectacles perched atop the antique book stack!
  const specY = CONSOLE_TOP_Y + 0.077
  for (const sx of [-0.39, -0.34]) {
    const lens = new THREE.TorusGeometry(0.016, 0.0016, 6, 18)
    lens.rotateX(Math.PI / 2)
    lens.translate(sx, specY, 0.44)
    giltParts.push(lens)
  }
  const bridge = new THREE.CylinderGeometry(0.0014, 0.0014, 0.02, 6)
  bridge.rotateZ(Math.PI / 2)
  bridge.translate(-0.365, specY, 0.44)
  giltParts.push(bridge)

  // 2B. Porcelain Bud Vase with Single Crimson Garden Rose (far left x = -0.52, z = 0.28)
  const vaseProf = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.026, 0),
    new THREE.Vector2(0.036, 0.042),
    new THREE.Vector2(0.016, 0.095),
    new THREE.Vector2(0.022, 0.128),
    new THREE.Vector2(0.018, 0.128),
  ]
  const vaseGeo = new THREE.LatheGeometry(vaseProf, 24)
  vaseGeo.translate(-0.52, CONSOLE_TOP_Y, 0.28)
  geos.push(vaseGeo)
  const vaseMesh = new THREE.Mesh(vaseGeo, porcelainMat)
  vaseMesh.castShadow = true
  group.add(vaseMesh)
  // Graceful curved stem + 2 serrated leaves + sculpted 14-petal cupped crimson garden rose!
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.52, CONSOLE_TOP_Y + 0.08, 0.28),
    new THREE.Vector3(-0.517, CONSOLE_TOP_Y + 0.145, 0.282),
    new THREE.Vector3(-0.526, CONSOLE_TOP_Y + 0.205, 0.286),
  ])
  const rStem = new THREE.TubeGeometry(stemCurve, 12, 0.0022, 6, false)
  const leafParts: THREE.BufferGeometry[] = [rStem]
  for (const [ly, ry, tilt] of [
    [0.148, 0.5, 0.55],
    [0.172, -2.1, 0.48],
  ]) {
    const lf = new THREE.SphereGeometry(0.015, 8, 6)
    lf.scale(1.6, 0.18, 0.72)
    lf.translate(0.018, 0, 0)
    lf.rotateZ(tilt)
    lf.rotateY(ry)
    lf.translate(-0.52, CONSOLE_TOP_Y + ly, 0.282)
    leafParts.push(lf)
  }
  const calyx = new THREE.ConeGeometry(0.010, 0.016, 6)
  calyx.rotateX(Math.PI)
  calyx.translate(-0.526, CONSOLE_TOP_Y + 0.202, 0.286)
  leafParts.push(calyx)
  group.add(new THREE.Mesh(mergeAndPush(leafParts), leafMat))

  // Layered spiral crimson rose petals (inner bud + 2 outer cupped petal rings)
  const roseParts: THREE.BufferGeometry[] = []
  const bud = new THREE.SphereGeometry(0.008, 10, 8)
  bud.scale(0.9, 1.15, 0.9)
  bud.translate(-0.526, CONSOLE_TOP_Y + 0.214, 0.286)
  roseParts.push(bud)
  for (let ring = 0; ring < 2; ring++) {
    const cnt = ring === 0 ? 5 : 7
    const rad = ring === 0 ? 0.010 : 0.016
    const open = ring === 0 ? 0.38 : 0.72
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * Math.PI * 2 + ring * 0.45
      const pet = new THREE.SphereGeometry(ring === 0 ? 0.011 : 0.0135, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.65)
      pet.scale(1.0, 1.15, 0.26)
      pet.rotateX(open)
      pet.rotateY(a)
      pet.translate(
        -0.526 + Math.sin(a) * rad,
        CONSOLE_TOP_Y + 0.213 - ring * 0.002,
        0.286 + Math.cos(a) * rad
      )
      roseParts.push(pet)
    }
  }
  group.add(new THREE.Mesh(mergeAndPush(roseParts), roseMat))

  // 2C. Engraved Brass Salon Tray with Cut-Crystal Decanter, Cognac Tumbler & Porcelain Teacup (right side x = +0.39)
  const trayRim = new THREE.TorusGeometry(0.145, 0.006, 8, 32)
  trayRim.rotateX(Math.PI / 2)
  trayRim.scale(1.18, 1, 0.86)
  trayRim.translate(0.39, CONSOLE_TOP_Y + 0.009, 0.41)
  const trayBase = new THREE.CylinderGeometry(0.142, 0.138, 0.006, 32)
  trayBase.scale(1.18, 1, 0.86)
  trayBase.translate(0.39, CONSOLE_TOP_Y + 0.004, 0.41)
  giltParts.push(trayRim, trayBase)

  // Cut-crystal decanter with faceted stopper & amber cognac inside
  const decProf = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.044, 0),
    new THREE.Vector2(0.052, 0.058),
    new THREE.Vector2(0.048, 0.105),
    new THREE.Vector2(0.018, 0.135),
    new THREE.Vector2(0.017, 0.185),
    new THREE.Vector2(0.024, 0.194),
    new THREE.Vector2(0.014, 0.194),
  ]
  const decGeo = new THREE.LatheGeometry(decProf, 14)
  decGeo.translate(0.34, CONSOLE_TOP_Y + 0.008, 0.37)
  const stopperGeo = new THREE.OctahedronGeometry(0.020, 0)
  stopperGeo.translate(0.34, CONSOLE_TOP_Y + 0.218, 0.37)
  const cognacGeo = new THREE.CylinderGeometry(0.044, 0.040, 0.052, 14)
  cognacGeo.translate(0.34, CONSOLE_TOP_Y + 0.038, 0.37)
  geos.push(decGeo, stopperGeo, cognacGeo)
  group.add(new THREE.Mesh(cognacGeo, cognacMat), new THREE.Mesh(decGeo, crystalMat), new THREE.Mesh(stopperGeo, crystalMat))

  // Gold-rimmed porcelain teacup & saucer next to decanter
  const saucerGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.032, 0),
      new THREE.Vector2(0.056, 0.011),
      new THREE.Vector2(0.054, 0.013),
      new THREE.Vector2(0, 0.005),
    ],
    24
  )
  saucerGeo.translate(0.45, CONSOLE_TOP_Y + 0.008, 0.44)
  const cupGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.022, 0),
      new THREE.Vector2(0.036, 0.026),
      new THREE.Vector2(0.038, 0.052),
      new THREE.Vector2(0.034, 0.052),
      new THREE.Vector2(0.020, 0.007),
      new THREE.Vector2(0, 0.007),
    ],
    22
  )
  cupGeo.translate(0.45, CONSOLE_TOP_Y + 0.014, 0.44)
  const cupRim = new THREE.TorusGeometry(0.0365, 0.0014, 6, 22)
  cupRim.rotateX(Math.PI / 2)
  cupRim.translate(0.45, CONSOLE_TOP_Y + 0.066, 0.44)
  geos.push(saucerGeo, cupGeo)
  giltParts.push(cupRim)
  group.add(new THREE.Mesh(saucerGeo, porcelainMat), new THREE.Mesh(cupGeo, porcelainMat))

  // =========================================================================
  // 3. FIREPLACE MANTEL CLOCK & TWIN BRASS CANDLESTICKS (Right wall y = 1.184, z = 2.05)
  // =========================================================================
  const mantelY = 1.184
  const fpZ = 2.05
  // Louis XVI Gilded Bronze Arch Mantel Clock
  const clockBase = bevelBox(0.11, 0.04, 0.24, 0.004)
  clockBase.translate(ROOM_HALF_X - 0.20, mantelY + 0.02, fpZ)
  const clockBody = bevelBox(0.09, 0.20, 0.17, 0.006)
  clockBody.translate(ROOM_HALF_X - 0.20, mantelY + 0.14, fpZ)
  const clockTop = new THREE.CylinderGeometry(0.085, 0.085, 0.09, 20, 1, false, 0, Math.PI)
  clockTop.rotateZ(Math.PI / 2)
  clockTop.translate(ROOM_HALF_X - 0.20, mantelY + 0.24, fpZ)
  giltParts.push(clockBase, clockBody, clockTop)

  // Painted French enameled Roman-numeral Louis XVI mantel clock face + gilded bezel
  const dialC = document.createElement('canvas')
  dialC.width = 256
  dialC.height = 256
  const dc = dialC.getContext('2d')!
  const dg = dc.createRadialGradient(128, 128, 10, 128, 128, 124)
  dg.addColorStop(0, '#fcf8ee')
  dg.addColorStop(0.85, '#f2e8d4')
  dg.addColorStop(1, '#d4c3a4')
  dc.fillStyle = dg
  dc.fillRect(0, 0, 256, 256)
  dc.strokeStyle = '#3a2c1c'
  dc.lineWidth = 3
  dc.beginPath()
  dc.arc(128, 128, 114, 0, Math.PI * 2)
  dc.stroke()
  dc.lineWidth = 1.5
  dc.beginPath()
  dc.arc(128, 128, 106, 0, Math.PI * 2)
  dc.stroke()
  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
  dc.fillStyle = '#1f1812'
  dc.font = 'bold 20px Georgia, serif'
  dc.textAlign = 'center'
  dc.textBaseline = 'middle'
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2
    dc.fillText(romans[i], 128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86)
  }
  // Ornate blued-steel Breguet clock hands (10:10)
  dc.strokeStyle = '#141a24'
  dc.lineCap = 'round'
  dc.lineWidth = 5
  dc.beginPath()
  dc.moveTo(128, 128)
  dc.lineTo(128 + Math.cos(-Math.PI * 0.84) * 52, 128 + Math.sin(-Math.PI * 0.84) * 52)
  dc.stroke()
  dc.lineWidth = 3.2
  dc.beginPath()
  dc.moveTo(128, 128)
  dc.lineTo(128 + Math.cos(-Math.PI * 0.17) * 74, 128 + Math.sin(-Math.PI * 0.17) * 74)
  dc.stroke()
  dc.fillStyle = '#cfa34e'
  dc.beginPath()
  dc.arc(128, 128, 7, 0, Math.PI * 2)
  dc.fill()
  const dialTex = new THREE.CanvasTexture(dialC)
  dialTex.colorSpace = THREE.SRGBColorSpace
  const dialMat = new THREE.MeshStandardMaterial({
    map: dialTex,
    roughness: 0.14,
    metalness: 0.04,
    envMapIntensity: 1.2,
  })
  mats.push(dialMat)

  const dialGeo = new THREE.CircleGeometry(0.064, 28)
  dialGeo.rotateY(-Math.PI / 2)
  dialGeo.translate(ROOM_HALF_X - 0.248, mantelY + 0.19, fpZ)
  const dialBezel = new THREE.TorusGeometry(0.065, 0.0055, 8, 28)
  dialBezel.rotateY(-Math.PI / 2)
  dialBezel.translate(ROOM_HALF_X - 0.246, mantelY + 0.19, fpZ)
  giltParts.push(dialBezel)
  geos.push(dialGeo)
  group.add(new THREE.Mesh(dialGeo, dialMat))

  // Pair of tall turned brass candlesticks with cream taper candles flanking the mantel clock
  for (const cz of [fpZ - 0.50, fpZ + 0.50]) {
    const csProf = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.048, 0),
      new THREE.Vector2(0.036, 0.022),
      new THREE.Vector2(0.012, 0.06),
      new THREE.Vector2(0.022, 0.12),
      new THREE.Vector2(0.010, 0.18),
      new THREE.Vector2(0.028, 0.21),
      new THREE.Vector2(0.016, 0.22),
    ]
    const cs = new THREE.LatheGeometry(csProf, 18)
    cs.translate(ROOM_HALF_X - 0.20, mantelY, cz)
    giltParts.push(cs)
    const candle = new THREE.CylinderGeometry(0.010, 0.011, 0.18, 12)
    candle.translate(ROOM_HALF_X - 0.20, mantelY + 0.30, cz)
    geos.push(candle)
    group.add(new THREE.Mesh(candle, parchmentMat))
  }

  // =========================================================================
  // 4. MUSEUM-GRADE LOUIS XVI CABRIOLE BERGÈRE ARMCHAIR + MATCHING FOOTSTOOL + GUÉRIDON TABLE
  // =========================================================================
  const chair = new THREE.Group()
  chair.position.set(1.12, 0, 3.06)
  chair.rotation.y = -Math.PI * 0.72 // Angled warmly toward the Ruby Lamp & Fireplace!
  const cWal: THREE.BufferGeometry[] = []
  const cGilt: THREE.BufferGeometry[] = []
  const cVel: THREE.BufferGeometry[] = []
  const cTuft: THREE.BufferGeometry[] = []

  // 4 Turned & Fluted Tapered Louis XVI Walnut Legs with Square Floral Corner Dies & Brass Sabots!
  for (const [lx, lz] of [
    [-0.31, -0.27],
    [0.31, -0.27],
    [-0.31, 0.27],
    [0.31, 0.27],
  ]) {
    const legProf = [
      new THREE.Vector2(0.012, 0),
      new THREE.Vector2(0.016, 0.055),
      new THREE.Vector2(0.024, 0.28),
      new THREE.Vector2(0.030, 0.33),
      new THREE.Vector2(0.024, 0.35),
      new THREE.Vector2(0.028, 0.39),
    ]
    const leg = new THREE.LatheGeometry(legProf, 14)
    leg.translate(lx, 0, lz)
    cWal.push(leg)
    // Carved square corner block (dé de raccordement) + brass sabot foot + gilded rosette die!
    const die = bevelBox(0.068, 0.072, 0.068, 0.005)
    die.translate(lx, 0.395, lz)
    cWal.push(die)
    const sabot = new THREE.CylinderGeometry(0.0165, 0.013, 0.048, 12)
    sabot.translate(lx, 0.024, lz)
    const collar = new THREE.TorusGeometry(0.027, 0.004, 6, 14)
    collar.rotateX(Math.PI / 2)
    collar.translate(lx, 0.335, lz)
    const dieRos = new THREE.SphereGeometry(0.017, 10, 8)
    dieRos.scale(1, 1, 0.35)
    dieRos.translate(lx, 0.395, lz + (lz > 0 ? 0.035 : -0.035))
    cGilt.push(sabot, collar, dieRos)
  }

  // Bowed front carved walnut seat rail + gilded lower beading + central carved floral apron crest!
  const frontRailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.31, 0.395, 0.27),
    new THREE.Vector3(-0.14, 0.395, 0.33),
    new THREE.Vector3(0.0, 0.395, 0.345),
    new THREE.Vector3(0.14, 0.395, 0.33),
    new THREE.Vector3(0.31, 0.395, 0.27),
  ])
  const frontRail = new THREE.TubeGeometry(frontRailCurve, 20, 0.034, 8, false)
  frontRail.scale(1, 1.15, 0.72)
  cWal.push(frontRail)
  const sideRailL = bevelBox(0.056, 0.072, 0.54, 0.006)
  sideRailL.translate(-0.31, 0.395, 0)
  const sideRailR = bevelBox(0.056, 0.072, 0.54, 0.006)
  sideRailR.translate(0.31, 0.395, 0)
  const backRail = bevelBox(0.62, 0.072, 0.056, 0.006)
  backRail.translate(0, 0.395, -0.27)
  cWal.push(sideRailL, sideRailR, backRail)
  const apronBead = new THREE.TubeGeometry(frontRailCurve, 20, 0.0065, 6, false)
  apronBead.translate(0, -0.022, 0.018)
  const apronCrest = new THREE.SphereGeometry(0.026, 12, 8)
  apronCrest.scale(1.85, 0.85, 0.4)
  apronCrest.translate(0, 0.395, 0.365)
  cGilt.push(apronBead, apronCrest)

  // Graceful Curved S-Scrolled Walnut Armrests (consoles d'accotoir) + Padded Velvet Manchette Arm Cushions!
  for (const sx of [-1, 1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.31, 0.43, 0.26),
      new THREE.Vector3(sx * 0.34, 0.56, 0.28),
      new THREE.Vector3(sx * 0.35, 0.67, 0.20),
      new THREE.Vector3(sx * 0.35, 0.68, 0.02),
      new THREE.Vector3(sx * 0.32, 0.69, -0.23),
    ])
    cWal.push(new THREE.TubeGeometry(armCurve, 24, 0.021, 9, false))
    // Sculpted scroll knuckle at front of armrest
    const knuckle = new THREE.SphereGeometry(0.026, 10, 8)
    knuckle.translate(sx * 0.35, 0.675, 0.22)
    cWal.push(knuckle)
    // Upholstered burgundy velvet manchette pad atop each armrest + gilded nailhead trim!
    const manchette = new THREE.CapsuleGeometry(0.024, 0.22, 6, 10)
    manchette.rotateX(Math.PI / 2)
    manchette.scale(1.25, 0.72, 1.0)
    manchette.translate(sx * 0.35, 0.70, 0.04)
    cVel.push(manchette)
    // Upholstered bergère side cheek wings filling beneath armrests
    const cheek = bevelBox(0.042, 0.24, 0.44, 0.012)
    cheek.translate(sx * 0.32, 0.55, -0.04)
    cVel.push(cheek)
  }

  // Sculpted Carved Oval Medallion Backrest Frame + Gilded Inner Fillet + Crowned Ribbon-Bow Crest!
  const backRim = new THREE.TorusGeometry(0.32, 0.028, 12, 36)
  backRim.scale(1.06, 1.24, 0.85)
  backRim.rotateX(-0.10)
  backRim.translate(0, 0.84, -0.29)
  const backGiltFillet = new THREE.TorusGeometry(0.295, 0.008, 8, 32)
  backGiltFillet.scale(1.06, 1.24, 0.85)
  backGiltFillet.rotateX(-0.10)
  backGiltFillet.translate(0, 0.84, -0.275)
  // Crowned Louis XVI carved gilt ribbon-bow crest atop the medallion!
  const bowCenter = new THREE.SphereGeometry(0.024, 10, 8)
  bowCenter.scale(1.1, 0.9, 0.6)
  bowCenter.translate(0, 1.245, -0.33)
  cWal.push(backRim)
  cGilt.push(backGiltFillet, bowCenter)
  for (const s of [-1, 1]) {
    const loop = new THREE.TorusGeometry(0.036, 0.009, 6, 14)
    loop.scale(1.35, 0.65, 0.6)
    loop.rotateZ(s * -0.22)
    loop.translate(s * 0.056, 1.252, -0.33)
    cGilt.push(loop)
  }

  // Deep Tailored Plush Seat Cushion (seamless rounded French silhouette + matching square corded gold piping!)
  const seatGeo = new THREE.BoxGeometry(0.58, 0.135, 0.56, 12, 6, 12)
  const sp = seatGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i)
    const y = sp.getY(i)
    const z = sp.getZ(i)
    const nx = x / 0.29
    const nz = z / 0.28
    const r2 = Math.min(1, nx * nx + nz * nz)
    // Gentle tailored puff crown on top, rounded front bow matching the curved Louis XVI rail
    const frontBow = nz > 0 ? Math.max(0, 1 - nx * nx) * 0.048 * nz : 0
    const crown = y > 0 ? (1 - r2 * 0.72) * 0.036 : 0
    const edgeRound = Math.pow(Math.max(Math.abs(nx), Math.abs(nz)), 4) * 0.018
    sp.setXYZ(i, x * (1 - edgeRound * 0.6), y + crown - Math.sign(y) * edgeRound, z + frontBow)
  }
  seatGeo.computeVertexNormals()
  seatGeo.translate(0, 0.49, 0.01)
  cVel.push(seatGeo)

  // Tailored gold corded welt piping tracing the exact square-bowed top perimeter of the seat cushion!
  const pipePts: THREE.Vector3[] = []
  const pSeg = 36
  for (let i = 0; i < pSeg; i++) {
    const a = (i / pSeg) * Math.PI * 2
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    // Superellipse (squircle) matching the tailored chair seat cushion!
    const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.55) * 0.285
    const sz = Math.sign(sa) * Math.pow(Math.abs(sa), 0.55) * 0.275
    const bow = sz > 0 ? Math.max(0, 1 - (sx / 0.29) ** 2) * 0.046 * (sz / 0.275) : 0
    pipePts.push(new THREE.Vector3(sx, 0.548, sz + bow + 0.01))
  }
  const pipeCurve = new THREE.CatmullRomCurve3(pipePts, true)
  cGilt.push(new THREE.TubeGeometry(pipeCurve, 44, 0.006, 6, true))

  // Plush Diamond-Tufted Velvet Oval Medallion Backrest + 7 Recessed Velvet/Gold Capitonné Tuft Buttons!
  const backCush = new THREE.SphereGeometry(0.305, 24, 18)
  backCush.scale(1.04, 1.22, 0.28)
  backCush.rotateX(-0.10)
  backCush.translate(0, 0.84, -0.275)
  cTuft.push(backCush)
  for (const [bx, by] of [
    [0, 0.85],
    [-0.13, 0.96],
    [0.13, 0.96],
    [-0.14, 0.75],
    [0.14, 0.75],
    [0, 1.05],
    [0, 0.67],
  ]) {
    const btn = new THREE.SphereGeometry(0.011, 8, 6)
    btn.scale(1, 1, 0.55)
    btn.translate(bx, by, -0.205 - (by - 0.84) * 0.10)
    cGilt.push(btn)
  }

  // Sculpted Square Pinched-Corner French Silk Damask Throw Pillow with 4 Corner Gold Tassels!
  const pilGeo = new THREE.BoxGeometry(0.28, 0.26, 0.085, 14, 14, 4)
  const pp = pilGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i)
    const y = pp.getY(i)
    const z = pp.getZ(i)
    const ux = x / 0.14
    const uy = y / 0.13
    // Classic pinched seam edges + puffed soft center + gentle top karate-chop dimple!
    const env = Math.max(0.08, Math.cos(ux * Math.PI * 0.48) * Math.cos(uy * Math.PI * 0.48))
    const chop = uy > 0.5 ? Math.exp(-ux * ux * 3.5) * 0.022 * (uy - 0.5) * 2 : 0
    const pinchWaist = 1 - 0.06 * (1 - uy * uy) * (1 - ux * ux)
    pp.setXYZ(i, x * pinchWaist, y - chop, z * (0.14 + 1.35 * env))
  }
  pilGeo.computeVertexNormals()
  const pilMat4 = new THREE.Matrix4()
    .makeTranslation(-0.08, 0.675, -0.10)
    .multiply(new THREE.Matrix4().makeRotationY(0.26))
    .multiply(new THREE.Matrix4().makeRotationX(-0.24))
    .multiply(new THREE.Matrix4().makeRotationZ(-0.12))
  pilGeo.applyMatrix4(pilMat4)
  geos.push(pilGeo)
  const pillowMesh = new THREE.Mesh(pilGeo, brocadePillowMat)
  pillowMesh.castShadow = true
  chair.add(pillowMesh)
  // 4 antique-gold silk corner tassels on the throw pillow!
  for (const [tx, ty] of [
    [-0.14, -0.13],
    [0.14, -0.13],
    [-0.14, 0.12],
    [0.14, 0.12],
  ]) {
    const tas = new THREE.SphereGeometry(0.015, 8, 6)
    tas.scale(0.75, 1.35, 0.75)
    tas.translate(tx, ty, 0)
    tas.applyMatrix4(pilMat4)
    cGilt.push(tas)
  }

  const chairWalMesh = new THREE.Mesh(mergeAndPush(cWal), walnutMat)
  chairWalMesh.castShadow = true
  chairWalMesh.receiveShadow = true
  const chairGiltMesh = new THREE.Mesh(mergeAndPush(cGilt), giltMat)
  chairGiltMesh.castShadow = true
  const chairVelMesh = new THREE.Mesh(mergeAndPush(cVel), velvetMat)
  chairVelMesh.castShadow = true
  chairVelMesh.receiveShadow = true
  const chairTuftMesh = new THREE.Mesh(mergeAndPush(cTuft), tuftedVelvetMat)
  chairTuftMesh.castShadow = true
  chairTuftMesh.receiveShadow = true
  chair.add(chairWalMesh, chairGiltMesh, chairVelMesh, chairTuftMesh)
  group.add(chair)

  // Matching French Louis XVI Tufted Velvet Footstool (Tabouret) right in front of the Bergère Armchair!
  const stool = new THREE.Group()
  stool.position.set(0.62, 0, 2.52)
  stool.rotation.y = -Math.PI * 0.72
  const sWal: THREE.BufferGeometry[] = []
  const sGilt: THREE.BufferGeometry[] = []
  for (const [lx, lz] of [
    [-0.18, -0.14],
    [0.18, -0.14],
    [-0.18, 0.14],
    [0.18, 0.14],
  ]) {
    const leg = new THREE.CylinderGeometry(0.019, 0.012, 0.28, 12)
    leg.translate(lx, 0.14, lz)
    sWal.push(leg)
    const sabot = new THREE.CylinderGeometry(0.013, 0.011, 0.036, 10)
    sabot.translate(lx, 0.018, lz)
    sGilt.push(sabot)
  }
  const sApron = bevelBox(0.42, 0.055, 0.34, 0.006)
  sApron.translate(0, 0.29, 0)
  sWal.push(sApron)
  const sCush = new THREE.SphereGeometry(0.22, 20, 14)
  sCush.scale(1.02, 0.36, 0.84)
  sCush.translate(0, 0.34, 0)
  geos.push(sCush)
  const sPiping = new THREE.TorusGeometry(0.215, 0.006, 6, 28)
  sPiping.rotateX(Math.PI / 2)
  sPiping.scale(1.0, 0.82, 1)
  sPiping.translate(0, 0.325, 0)
  sGilt.push(sPiping)
  const sWalMesh = new THREE.Mesh(mergeAndPush(sWal), walnutMat)
  sWalMesh.castShadow = true
  const sGiltMesh = new THREE.Mesh(mergeAndPush(sGilt), giltMat)
  const sCushMesh = new THREE.Mesh(sCush, tuftedVelvetMat)
  sCushMesh.castShadow = true
  sCushMesh.receiveShadow = true
  stool.add(sWalMesh, sGiltMesh, sCushMesh)
  group.add(stool)

  // Round Antique-Brass & Carrara Marble Guéridon Side Table beside the armchair (x = 1.66, z = 3.68)
  const gx = 1.66
  const gz = 3.68
  const gTop = new THREE.CylinderGeometry(0.24, 0.24, 0.024, 28)
  gTop.translate(gx, 0.62, gz)
  geos.push(gTop)
  const gTopMesh = new THREE.Mesh(gTop, carraraMat)
  gTopMesh.castShadow = true
  gTopMesh.receiveShadow = true
  group.add(gTopMesh)
  const gRim = new THREE.TorusGeometry(0.242, 0.008, 8, 28)
  gRim.rotateX(Math.PI / 2)
  gRim.translate(gx, 0.628, gz)
  const gStem = new THREE.CylinderGeometry(0.018, 0.024, 0.58, 14)
  gStem.translate(gx, 0.32, gz)
  giltParts.push(gRim, gStem)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    const foot = bevelBox(0.022, 0.024, 0.22, 0.004)
    foot.rotateY(a)
    foot.translate(gx + Math.sin(a) * 0.10, 0.025, gz + Math.cos(a) * 0.10)
    giltParts.push(foot)
  }

  // =========================================================================
  // 5. CLASSIC WALNUT PARISIAN BOOKCASE ON REAR-LEFT WALL (x = -1.52, z = ROOM_D - 0.22)
  // =========================================================================
  const bx = -1.52
  const bz = ROOM_D - 0.22
  const bW = 0.96
  const bH = 2.08
  const bD = 0.34
  const bcSideL = bevelBox(0.036, bH, bD, 0.004)
  bcSideL.translate(bx - bW * 0.5, bH * 0.5, bz)
  const bcSideR = bevelBox(0.036, bH, bD, 0.004)
  bcSideR.translate(bx + bW * 0.5, bH * 0.5, bz)
  const bcCrown = bevelBox(bW + 0.09, 0.075, bD + 0.06, 0.006)
  bcCrown.translate(bx, bH + 0.02, bz - 0.01)
  const bcBack = bevelBox(bW, bH, 0.018, 0.002)
  bcBack.translate(bx, bH * 0.5, bz + bD * 0.48)
  walnutParts.push(bcSideL, bcSideR, bcCrown, bcBack)

  const bookColors = [velvetMat, sageVelvetMat, navyLeatherMat, parchmentMat]
  for (let s = 0; s < 5; s++) {
    const sy = 0.16 + s * 0.42
    const shelf = bevelBox(bW - 0.02, 0.026, bD - 0.02, 0.003)
    shelf.translate(bx, sy, bz)
    walnutParts.push(shelf)
    // Stock each shelf with rows of antique leather-bound books!
    if (s < 4) {
      let curX = bx - bW * 0.42
      for (let k = 0; k < 14; k++) {
        const thk = 0.028 + ((s * 7 + k * 3) % 4) * 0.007
        const bh = 0.22 + ((s * 5 + k * 11) % 5) * 0.022
        if (curX + thk > bx + bW * 0.42) break
        const bk = bevelBox(thk, bh, 0.19, 0.002)
        bk.translate(curX + thk * 0.5, sy + 0.013 + bh * 0.5, bz - 0.02)
        geos.push(bk)
        group.add(new THREE.Mesh(bk, bookColors[(s + k) % bookColors.length]))
        curX += thk + 0.005
      }
    }
  }

  // Merge all static walnut & gilt bronze pieces cleanly
  const walnutMesh = new THREE.Mesh(mergeAndPush(walnutParts), walnutMat)
  walnutMesh.castShadow = true
  walnutMesh.receiveShadow = true
  group.add(walnutMesh)

  const giltMesh = new THREE.Mesh(mergeAndPush(giltParts), giltMat)
  giltMesh.castShadow = true
  giltMesh.receiveShadow = true
  group.add(giltMesh)

  return {
    group,
    dispose: () => {
      brocadeTex.dispose()
      dialTex.dispose()
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
    },
  }
}
