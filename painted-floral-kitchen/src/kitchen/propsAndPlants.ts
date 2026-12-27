import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createRng } from '../textures/random'
import { KitchenSurfaceTextures } from '../textures/surfaces'
import { createBevelledBox } from './geometry'

export interface KitchenPropItem {
  id: string
  kind: string
  label: string
  group: THREE.Group
  radius: number
  height: number
  flatTopY?: number // Allows small items to stack cleanly on top (plates, tray, bowls!)
  fillable?: boolean
  fillLevel: number
  waterMesh?: THREE.Mesh
  waterMinY?: number
  waterMaxY?: number
  isPlant?: boolean
  wetSoil: number
  soilMat?: THREE.MeshStandardMaterial
  isTray?: boolean
  materialSound: 'ceramic' | 'wood' | 'glass' | 'metal'
  zoneId: string
  defaultPos: THREE.Vector3
  defaultRotY: number
  defaultZoneId: string
  removed?: boolean
}

export interface PropsLibraryHandle {
  items: KitchenPropItem[]
  createExtraItem: (kind: string, id: string) => KitchenPropItem
  updatePlants: (time: number, upperOpenFactor: number) => void
  dispose: () => void
}

/**
 * Builds every ceramic pot, jug, bowl, plate, jar, utensil, tray, cutting board,
 * under-sink cleaning prop, drawer interior item, and instanced curved-leaf botanical plant
 * matching the reference photo & scene specification.
 */
export function createKitchenPropsAndPlants(
  surf: KitchenSurfaceTextures,
  highQuality: boolean,
  upperBounds: { minX: number; maxX: number; minY: number; maxY: number; depth: number; shelfYs: number[] }
): PropsLibraryHandle {
  const geos: THREE.BufferGeometry[] = []
  const mats: THREE.Material[] = []

  // --- SHARED PROP MATERIALS ---
  const whiteCeramicMat = new THREE.MeshPhysicalMaterial({
    color: '#ece8df',
    roughness: 0.15,
    metalness: 0.0,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  })
  const creamCrockMat = new THREE.MeshPhysicalMaterial({
    color: '#dcd2c0',
    roughness: 0.22,
    clearcoat: 0.75,
  })
  const copperJugMat = new THREE.MeshPhysicalMaterial({
    color: '#7a4526',
    roughness: 0.16,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.4,
  })
  const lemonCeramicMat = new THREE.MeshPhysicalMaterial({
    color: '#e5b832',
    roughness: 0.14,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  })
  const terracottaMat = new THREE.MeshStandardMaterial({
    map: surf.terracottaColor,
    normalMap: surf.terracottaNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.90,
    metalness: 0.0,
  })
  const ropeMat = new THREE.MeshStandardMaterial({
    map: surf.ropeColor,
    normalMap: surf.ropeNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0.0,
  })
  const boardMat = new THREE.MeshStandardMaterial({
    map: surf.boardColor,
    normalMap: surf.boardNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughness: 0.62,
  })
  const trayWoodMat = new THREE.MeshStandardMaterial({
    map: surf.woodColor,
    normalMap: surf.woodNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.56,
  })
  const jarGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#eaf4f2',
    roughness: 0.06,
    metalness: 0.06,
    transparent: true,
    opacity: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
  })
  const steelMat = new THREE.MeshStandardMaterial({ color: '#c4c7ca', metalness: 0.92, roughness: 0.28 })
  const enamelMintMat = new THREE.MeshPhysicalMaterial({ color: '#9abeb8', roughness: 0.2, clearcoat: 0.8 })
  const enamelRoseMat = new THREE.MeshPhysicalMaterial({ color: '#d49892', roughness: 0.2, clearcoat: 0.8 })
  const darkIronMat = new THREE.MeshStandardMaterial({ color: '#323438', metalness: 0.72, roughness: 0.45 })
  const linenMat = new THREE.MeshStandardMaterial({ color: '#e6dfd0', roughness: 0.92 })
  const bucketMat = new THREE.MeshStandardMaterial({ color: '#8ca6a8', roughness: 0.52, metalness: 0.2 })
  const vesselWaterMat = new THREE.MeshPhysicalMaterial({
    color: '#c2e4ee',
    roughness: 0.08,
    transparent: true,
    opacity: 0.76,
    clearcoat: 1.0,
  })
  const dryGoodsMat = new THREE.MeshStandardMaterial({ color: '#b89460', roughness: 0.85 })
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.64,
    metalness: 0.0,
    side: THREE.DoubleSide,
  })
  mats.push(
    whiteCeramicMat,
    creamCrockMat,
    copperJugMat,
    lemonCeramicMat,
    terracottaMat,
    ropeMat,
    boardMat,
    trayWoodMat,
    jarGlassMat,
    steelMat,
    enamelMintMat,
    enamelRoseMat,
    darkIronMat,
    linenMat,
    bucketMat,
    vesselWaterMat,
    dryGoodsMat,
    leafMat
  )

  // Shared curved pointed leaf blade geometry (used in InstancedMesh for EVERY plant!)
  const buildCurvedLeafGeo = (): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(0.016, 0.068, 2, 5)
    geo.translate(0, 0.034, 0)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const t = y / 0.068
      const taper = Math.sin(t * Math.PI) * (1 - t * 0.2)
      const archZ = Math.pow(t, 1.8) * 0.018
      pos.setXYZ(i, x * taper, y, archZ)
    }
    geo.computeVertexNormals()
    return geo
  }
  const sharedLeafGeo = buildCurvedLeafGeo()
  geos.push(sharedLeafGeo)

  // Track trailing plant instanced meshes for subtle breeze sway & door-open yielding!
  interface AnimatedPlant {
    inst: THREE.InstancedMesh
    baseMatrices: THREE.Matrix4[]
    yieldsForDoors: boolean
    phase: number
  }
  const animatedPlants: AnimatedPlant[] = []

  const addInstancedFoliage = (
    parent: THREE.Group,
    yBase: number,
    count: number,
    style: 'trailingFern' | 'trailingVine' | 'spikyGrass' | 'woodyBranches' | 'fineHerb',
    seed: number,
    yieldsForDoors = false
  ) => {
    const rng = createRng(seed)
    const inst = new THREE.InstancedMesh(sharedLeafGeo, leafMat, count)
    inst.castShadow = style === 'trailingFern' || style === 'trailingVine' || style === 'woodyBranches'
    const dummy = new THREE.Object3D()
    const col = new THREE.Color()
    const baseMatrices: THREE.Matrix4[] = []

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2
      if (style === 'trailingFern') {
        // Lush crown + rich cascading feathery fronds draping down left & front of the upper cabinet!
        const isTrailing = i < count * 0.62
        if (isTrailing) {
          const hangAng = Math.PI * 0.35 + rng() * Math.PI * 0.85
          const strand = i % 11
          const t = ((Math.floor(i / 11) + rng() * 0.4) % 14) / 13
          const r = 0.05 + t * 0.21
          const droopY = yBase + 0.05 - t * t * 0.36
          dummy.position.set(
            Math.cos(hangAng + strand * 0.14) * r - 0.04,
            droopY,
            Math.sin(hangAng + strand * 0.14) * r * 0.7 + 0.03
          )
          dummy.rotation.set(1.05 + t * 0.95, hangAng + (rng() - 0.5) * 0.9, (rng() - 0.5) * 0.8)
          dummy.scale.set(1.1 + rng() * 0.6, 1.15 + rng() * 0.75, 1)
        } else {
          const r = rng() * 0.09
          dummy.position.set(Math.cos(ang) * r, yBase + rng() * 0.04, Math.sin(ang) * r)
          dummy.rotation.set(0.2 + rng() * 1.05, ang, (rng() - 0.5) * 0.5)
          dummy.scale.set(1.15 + rng() * 0.6, 1.55 + rng() * 0.95, 1)
        }
        col.setHSL(0.26 + rng() * 0.06, 0.48 + rng() * 0.15, 0.24 + rng() * 0.16)
      } else if (style === 'trailingVine') {
        const t = rng()
        const r = 0.02 + t * 0.17
        const droop = t > 0.38 ? -(t - 0.38) * 0.34 : t * 0.12
        dummy.position.set(Math.cos(ang) * r, yBase + droop + 0.02, Math.sin(ang) * r * 0.75 + 0.025)
        dummy.rotation.set(0.45 + t * 1.45, ang, (rng() - 0.5) * 0.65)
        dummy.scale.set(1.05 + rng() * 0.5, 1.1 + rng() * 0.65, 1)
        col.setHSL(0.27 + rng() * 0.05, 0.45 + rng() * 0.14, 0.23 + rng() * 0.15)
      } else if (style === 'spikyGrass') {
        const r = rng() * 0.038
        dummy.position.set(Math.cos(ang) * r, yBase, Math.sin(ang) * r)
        dummy.rotation.set(0.16 + rng() * 0.74, ang, (rng() - 0.5) * 0.3)
        dummy.scale.set(0.55 + rng() * 0.3, 1.65 + rng() * 1.05, 1)
        col.setHSL(0.25 + rng() * 0.06, 0.40 + rng() * 0.14, 0.27 + rng() * 0.15)
      } else if (style === 'woodyBranches') {
        const hOff = rng() * 0.22
        const spread = 0.05 + hOff * 0.98
        dummy.position.set(Math.cos(ang) * spread, yBase + 0.03 + hOff, Math.sin(ang) * spread * 0.7)
        dummy.rotation.set(0.35 + rng() * 1.15, ang, rng() * Math.PI)
        dummy.scale.set(0.85 + rng() * 0.45, 0.72 + rng() * 0.5, 1)
        col.setHSL(0.25 + rng() * 0.06, 0.38 + rng() * 0.14, 0.24 + rng() * 0.14)
      } else {
        // Fine-leaf culinary herb
        const r = rng() * 0.048
        dummy.position.set(Math.cos(ang) * r, yBase + rng() * 0.035, Math.sin(ang) * r)
        dummy.rotation.set(0.22 + rng() * 0.88, ang, (rng() - 0.5) * 0.5)
        dummy.scale.set(0.70 + rng() * 0.35, 0.82 + rng() * 0.5, 1)
        col.setHSL(0.26 + rng() * 0.06, 0.50 + rng() * 0.14, 0.31 + rng() * 0.16)
      }

      dummy.updateMatrix()
      inst.setMatrixAt(i, dummy.matrix)
      inst.setColorAt(i, col)
      baseMatrices.push(dummy.matrix.clone())
    }
    inst.instanceMatrix.needsUpdate = true
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true
    parent.add(inst)
    animatedPlants.push({ inst, baseMatrices, yieldsForDoors, phase: seed * 0.01 })
  }

  const addSoilDisc = (parent: THREE.Group, r: number, y: number): THREE.MeshStandardMaterial => {
    const sm = new THREE.MeshStandardMaterial({ color: '#5b4331', roughness: 0.95 })
    mats.push(sm)
    const g = new THREE.CircleGeometry(r, 20)
    g.rotateX(-Math.PI / 2)
    g.translate(0, y, 0)
    geos.push(g)
    parent.add(new THREE.Mesh(g, sm))
    return sm
  }

  const addInternalWater = (parent: THREE.Group, r: number, minY: number): THREE.Mesh => {
    const g = new THREE.CircleGeometry(r, 20)
    g.rotateX(-Math.PI / 2)
    geos.push(g)
    const wm = new THREE.Mesh(g, vesselWaterMat)
    wm.position.y = minY
    wm.visible = false
    parent.add(wm)
    return wm
  }

  // --- PROP FACTORY BUILDERS (LatheGeometry + Bevelled Joinery) ---
  const buildProp = (
    kind: string,
    id: string,
    label: string,
    zoneId: string,
    pos: THREE.Vector3,
    rotY = 0
  ): KitchenPropItem => {
    const g = new THREE.Group()
    g.name = `prop-${id}`
    g.position.copy(pos)
    g.rotation.y = rotY

    let radius = 0.06
    let height = 0.12
    let flatTopY: number | undefined
    let fillable = false
    let waterMesh: THREE.Mesh | undefined
    let waterMinY = 0.02
    let waterMaxY = 0.10
    let isPlant = false
    let soilMat: THREE.MeshStandardMaterial | undefined
    let isTray = false
    let materialSound: KitchenPropItem['materialSound'] = 'ceramic'

    if (kind === 'ribbedFernPot') {
      // White ribbed pot with long trailing fern (top-left of upper cabinet!)
      const prof = [
        new THREE.Vector2(0.0, 0),
        new THREE.Vector2(0.056, 0),
        new THREE.Vector2(0.072, 0.055),
        new THREE.Vector2(0.074, 0.135),
        new THREE.Vector2(0.068, 0.145),
        new THREE.Vector2(0.060, 0.142),
      ]
      const potGeo = new THREE.LatheGeometry(prof, 40)
      const pAttr = potGeo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < pAttr.count; i++) {
        const x = pAttr.getX(i)
        const y = pAttr.getY(i)
        const z = pAttr.getZ(i)
        const a = Math.atan2(z, x)
        const rib = 1 + Math.sin(a * 22) * 0.025 * (y > 0.01 ? 1 : 0)
        pAttr.setXYZ(i, x * rib, y, z * rib)
      }
      potGeo.computeVertexNormals()
      geos.push(potGeo)
      const m = new THREE.Mesh(potGeo, whiteCeramicMat)
      m.castShadow = true
      m.receiveShadow = true
      g.add(m)
      soilMat = addSoilDisc(g, 0.060, 0.132)
      addInstancedFoliage(g, 0.132, highQuality ? 210 : 110, 'trailingFern', 101, true)
      radius = 0.08
      height = 0.25
      isPlant = true
    } else if (kind === 'whiteTureen') {
      const prof = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.055, 0),
        new THREE.Vector2(0.088, 0.045),
        new THREE.Vector2(0.095, 0.092),
        new THREE.Vector2(0.088, 0.115),
        new THREE.Vector2(0.092, 0.122),
        new THREE.Vector2(0.055, 0.148),
        new THREE.Vector2(0.014, 0.156),
        new THREE.Vector2(0.018, 0.168),
        new THREE.Vector2(0, 0.174),
      ]
      const tg = new THREE.LatheGeometry(prof, 32)
      geos.push(tg)
      const m = new THREE.Mesh(tg, whiteCeramicMat)
      m.castShadow = true
      g.add(m)
      radius = 0.095
      height = 0.175
    } else if (kind === 'terracottaTrailing' || kind === 'terracottaWoody') {
      const prof = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.052, 0),
        new THREE.Vector2(0.072, 0.112),
        new THREE.Vector2(0.080, 0.114),
        new THREE.Vector2(0.080, 0.136),
        new THREE.Vector2(0.068, 0.136),
      ]
      const tg = new THREE.LatheGeometry(prof, 28)
      geos.push(tg)
      const m = new THREE.Mesh(tg, terracottaMat)
      m.castShadow = true
      g.add(m)
      soilMat = addSoilDisc(g, 0.066, 0.125)
      if (kind === 'terracottaTrailing') {
        addInstancedFoliage(g, 0.125, highQuality ? 165 : 90, 'trailingVine', 202, true)
        height = 0.24
      } else {
        addInstancedFoliage(g, 0.125, highQuality ? 165 : 85, 'woodyBranches', 303, false)
        height = 0.30
      }
      radius = 0.082
      isPlant = true
    } else if (kind === 'lemonCeramic') {
      const lg = new THREE.SphereGeometry(0.052, 24, 18)
      lg.scale(1.38, 0.88, 0.92)
      lg.translate(0, 0.045, 0)
      geos.push(lg)
      const m = new THREE.Mesh(lg, lemonCeramicMat)
      m.castShadow = true
      g.add(m)
      radius = 0.065
      height = 0.092
    } else if (kind === 'cuttingBoard') {
      const bg = createBevelledBox(0.21, 0.26, 0.018, 0.004)
      bg.translate(0, 0.13, 0)
      geos.push(bg)
      const m = new THREE.Mesh(bg, boardMat)
      m.castShadow = true
      m.receiveShadow = true
      g.add(m)
      radius = 0.105
      height = 0.26
      materialSound = 'wood'
    } else if (kind === 'woodenTray') {
      // Long carved wooden tray (x -0.61 to -0.10 -> width 0.50 m, depth 0.22 m)
      const base = createBevelledBox(0.50, 0.014, 0.22, 0.004)
      base.translate(0, 0.007, 0)
      const rimL = createBevelledBox(0.022, 0.024, 0.22, 0.003)
      rimL.translate(-0.24, 0.014, 0)
      const rimR = createBevelledBox(0.022, 0.024, 0.22, 0.003)
      rimR.translate(0.24, 0.014, 0)
      const nonIdx = [base.toNonIndexed(), rimL.toNonIndexed(), rimR.toNonIndexed()]
      const merged = mergeGeometries(nonIdx, false)!
      base.dispose()
      rimL.dispose()
      rimR.dispose()
      for (const x of nonIdx) x.dispose()
      geos.push(merged)
      const m = new THREE.Mesh(merged, trayWoodMat)
      m.castShadow = true
      m.receiveShadow = true
      g.add(m)
      radius = 0.25
      height = 0.026
      flatTopY = 0.014
      isTray = true
      materialSound = 'wood'
    } else if (kind === 'herbBowl') {
      const prof = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.036, 0),
        new THREE.Vector2(0.060, 0.042),
        new THREE.Vector2(0.062, 0.072),
        new THREE.Vector2(0.056, 0.072),
      ]
      const bg = new THREE.LatheGeometry(prof, 28)
      geos.push(bg)
      const m = new THREE.Mesh(bg, whiteCeramicMat)
      m.castShadow = true
      g.add(m)
      soilMat = addSoilDisc(g, 0.055, 0.062)
      addInstancedFoliage(g, 0.062, 55, 'fineHerb', 404, false)
      radius = 0.065
      height = 0.135
      isPlant = true
    } else if (kind === 'copperJug' || kind === 'whiteJug') {
      const hJ = kind === 'copperJug' ? 0.18 : 0.135
      const sc = hJ / 0.18
      const prof = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.046 * sc, 0),
        new THREE.Vector2(0.066 * sc, 0.055 * sc),
        new THREE.Vector2(0.058 * sc, 0.105 * sc),
        new THREE.Vector2(0.034 * sc, 0.145 * sc),
        new THREE.Vector2(0.040 * sc, 0.180 * sc),
        new THREE.Vector2(0.035 * sc, 0.178 * sc),
      ]
      const jg = new THREE.LatheGeometry(prof, 32)
      const hCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.034 * sc, 0.155 * sc, 0),
        new THREE.Vector3(0.074 * sc, 0.145 * sc, 0),
        new THREE.Vector3(0.078 * sc, 0.095 * sc, 0),
        new THREE.Vector3(0.058 * sc, 0.065 * sc, 0),
      ])
      const hg = new THREE.TubeGeometry(hCurve, 18, 0.0065 * sc, 8, false)
      const nonIdx = [jg.toNonIndexed(), hg.toNonIndexed()]
      const merged = mergeGeometries(nonIdx, false)!
      jg.dispose()
      hg.dispose()
      for (const x of nonIdx) x.dispose()
      geos.push(merged)
      const m = new THREE.Mesh(merged, kind === 'copperJug' ? copperJugMat : whiteCeramicMat)
      m.castShadow = true
      g.add(m)
      waterMinY = 0.05 * sc
      waterMaxY = 0.168 * sc
      waterMesh = addInternalWater(g, 0.032 * sc, waterMinY)
      fillable = true
      radius = 0.068 * sc
      height = hJ
    } else if (kind === 'whiteGrassPot' || kind === 'ropeGrassPot' || kind === 'basketGrass') {
      const isBasket = kind === 'basketGrass'
      const prof = isBasket
        ? [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.055, 0),
            new THREE.Vector2(0.072, 0.048),
            new THREE.Vector2(0.068, 0.065),
          ]
        : [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.036, 0),
            new THREE.Vector2(0.052, 0.105),
            new THREE.Vector2(0.048, 0.105),
          ]
      const pg = new THREE.LatheGeometry(prof, 26)
      geos.push(pg)
      const mat = kind === 'whiteGrassPot' ? whiteCeramicMat : ropeMat
      const m = new THREE.Mesh(pg, mat)
      m.castShadow = true
      g.add(m)
      const sY = isBasket ? 0.058 : 0.096
      soilMat = addSoilDisc(g, isBasket ? 0.062 : 0.046, sY)
      addInstancedFoliage(g, sY, 64, 'spikyGrass', kind === 'whiteGrassPot' ? 505 : 606, false)
      radius = isBasket ? 0.074 : 0.056
      height = isBasket ? 0.14 : 0.21
      isPlant = true
      materialSound = kind === 'whiteGrassPot' ? 'ceramic' : 'wood'
    } else if (kind === 'glassJar' || kind === 'spiceJar') {
      const sc = kind === 'spiceJar' ? 0.65 : 1.0
      const jg = new THREE.CylinderGeometry(0.044 * sc, 0.044 * sc, 0.115 * sc, 20)
      jg.translate(0, 0.058 * sc, 0)
      const lid = new THREE.CylinderGeometry(0.046 * sc, 0.046 * sc, 0.016 * sc, 20)
      lid.translate(0, 0.122 * sc, 0)
      const fill = new THREE.CylinderGeometry(0.039 * sc, 0.039 * sc, 0.08 * sc, 16)
      fill.translate(0, 0.042 * sc, 0)
      geos.push(jg, lid, fill)
      g.add(new THREE.Mesh(fill, dryGoodsMat))
      const jm = new THREE.Mesh(jg, jarGlassMat)
      jm.castShadow = true
      g.add(jm)
      g.add(new THREE.Mesh(lid, steelMat))
      radius = 0.048 * sc
      height = 0.132 * sc
      materialSound = 'glass'
    } else if (kind === 'utensilCrock') {
      const cg = new THREE.CylinderGeometry(0.046, 0.044, 0.11, 22)
      cg.translate(0, 0.055, 0)
      geos.push(cg)
      const m = new THREE.Mesh(cg, creamCrockMat)
      m.castShadow = true
      g.add(m)
      // 3 metal utensils protruding cleanly
      for (let u = -1; u <= 1; u++) {
        const ug = new THREE.CylinderGeometry(0.004, 0.005, 0.15, 8)
        ug.rotateZ(u * 0.18)
        ug.translate(u * 0.014, 0.095, 0)
        geos.push(ug)
        g.add(new THREE.Mesh(ug, steelMat))
      }
      radius = 0.052
      height = 0.17
    } else if (kind === 'plate') {
      const prof = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.062, 0),
        new THREE.Vector2(0.094, 0.014),
        new THREE.Vector2(0.096, 0.017),
        new THREE.Vector2(0.058, 0.007),
        new THREE.Vector2(0, 0.007),
      ]
      const pg = new THREE.LatheGeometry(prof, 28)
      geos.push(pg)
      const m = new THREE.Mesh(pg, whiteCeramicMat)
      m.castShadow = true
      m.receiveShadow = true
      g.add(m)
      radius = 0.096
      height = 0.018
      flatTopY = 0.014
    } else if (kind === 'bowl' || kind === 'mixingBowl') {
      const sc = kind === 'mixingBowl' ? 1.35 : 1.0
      const prof = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.036 * sc, 0),
        new THREE.Vector2(0.066 * sc, 0.032 * sc),
        new THREE.Vector2(0.072 * sc, 0.055 * sc),
        new THREE.Vector2(0.066 * sc, 0.055 * sc),
        new THREE.Vector2(0.032 * sc, 0.008 * sc),
        new THREE.Vector2(0, 0.008 * sc),
      ]
      const bg = new THREE.LatheGeometry(prof, 26)
      geos.push(bg)
      const mat = kind === 'mixingBowl' ? enamelMintMat : whiteCeramicMat
      const m = new THREE.Mesh(bg, mat)
      m.castShadow = true
      g.add(m)
      waterMinY = 0.012 * sc
      waterMaxY = 0.048 * sc
      waterMesh = addInternalWater(g, 0.055 * sc, waterMinY)
      fillable = true
      radius = 0.072 * sc
      height = 0.056 * sc
      flatTopY = 0.022 * sc
    } else if (kind === 'mug') {
      const mg = new THREE.CylinderGeometry(0.038, 0.035, 0.086, 22)
      mg.translate(0, 0.043, 0)
      const hC = new THREE.TorusGeometry(0.024, 0.005, 8, 16, Math.PI)
      hC.rotateZ(-Math.PI / 2)
      hC.translate(0.036, 0.045, 0)
      const nonIdx = [mg.toNonIndexed(), hC.toNonIndexed()]
      const merged = mergeGeometries(nonIdx, false)!
      mg.dispose()
      hC.dispose()
      for (const x of nonIdx) x.dispose()
      geos.push(merged)
      const m = new THREE.Mesh(merged, whiteCeramicMat)
      m.castShadow = true
      g.add(m)
      waterMinY = 0.012
      waterMaxY = 0.078
      waterMesh = addInternalWater(g, 0.033, waterMinY)
      fillable = true
      radius = 0.048
      height = 0.088
    } else if (kind === 'teaTin') {
      const tg = createBevelledBox(0.075, 0.11, 0.075, 0.003)
      tg.translate(0, 0.055, 0)
      geos.push(tg)
      const m = new THREE.Mesh(tg, enamelRoseMat)
      m.castShadow = true
      g.add(m)
      radius = 0.05
      height = 0.112
      flatTopY = 0.11
      materialSound = 'metal'
    } else if (kind === 'cookingPot') {
      const pg = new THREE.CylinderGeometry(0.088, 0.084, 0.11, 26)
      pg.translate(0, 0.055, 0)
      const lid = new THREE.CylinderGeometry(0.090, 0.090, 0.012, 26)
      lid.translate(0, 0.115, 0)
      const knob = new THREE.SphereGeometry(0.012, 10, 8)
      knob.translate(0, 0.128, 0)
      const nonIdx = [pg.toNonIndexed(), lid.toNonIndexed(), knob.toNonIndexed()]
      const merged = mergeGeometries(nonIdx, false)!
      pg.dispose()
      lid.dispose()
      knob.dispose()
      for (const x of nonIdx) x.dispose()
      geos.push(merged)
      const m = new THREE.Mesh(merged, enamelMintMat)
      m.castShadow = true
      g.add(m)
      waterMinY = 0.02
      waterMaxY = 0.10
      waterMesh = addInternalWater(g, 0.08, waterMinY)
      fillable = true
      radius = 0.092
      height = 0.14
      materialSound = 'metal'
    } else if (kind === 'fryingPan') {
      const pan = new THREE.CylinderGeometry(0.096, 0.084, 0.034, 26)
      pan.translate(0, 0.017, 0)
      const handle = createBevelledBox(0.018, 0.012, 0.12, 0.002)
      handle.translate(0, 0.026, 0.14)
      const nonIdx = [pan.toNonIndexed(), handle.toNonIndexed()]
      const merged = mergeGeometries(nonIdx, false)!
      pan.dispose()
      handle.dispose()
      for (const x of nonIdx) x.dispose()
      geos.push(merged)
      const m = new THREE.Mesh(merged, darkIronMat)
      m.castShadow = true
      g.add(m)
      radius = 0.105
      height = 0.038
      materialSound = 'metal'
    } else if (kind === 'bucket') {
      const prof = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.072, 0),
        new THREE.Vector2(0.098, 0.175),
        new THREE.Vector2(0.092, 0.175),
        new THREE.Vector2(0.068, 0.006),
        new THREE.Vector2(0, 0.006),
      ]
      const bg = new THREE.LatheGeometry(prof, 24)
      geos.push(bg)
      const m = new THREE.Mesh(bg, bucketMat)
      m.castShadow = true
      g.add(m)
      waterMinY = 0.018
      waterMaxY = 0.155
      waterMesh = addInternalWater(g, 0.082, waterMinY)
      fillable = true
      radius = 0.098
      height = 0.178
      materialSound = 'metal'
    } else if (kind === 'scrubBrush') {
      const b1 = createBevelledBox(0.055, 0.018, 0.13, 0.003)
      b1.translate(0, 0.026, 0)
      const b2 = createBevelledBox(0.050, 0.018, 0.12, 0.002)
      b2.translate(0, 0.009, 0)
      geos.push(b1, b2)
      g.add(new THREE.Mesh(b1, boardMat))
      g.add(new THREE.Mesh(b2, linenMat))
      radius = 0.068
      height = 0.036
      materialSound = 'wood'
    } else if (kind === 'cleanerBottle') {
      const prof = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.036, 0),
        new THREE.Vector2(0.038, 0.13),
        new THREE.Vector2(0.016, 0.17),
        new THREE.Vector2(0.018, 0.20),
        new THREE.Vector2(0, 0.20),
      ]
      const bg = new THREE.LatheGeometry(prof, 18)
      geos.push(bg)
      const m = new THREE.Mesh(bg, enamelRoseMat)
      m.castShadow = true
      g.add(m)
      radius = 0.04
      height = 0.205
      materialSound = 'glass'
    } else if (kind === 'linenCloth') {
      const cg = createBevelledBox(0.14, 0.028, 0.16, 0.006)
      cg.translate(0, 0.014, 0)
      geos.push(cg)
      const m = new THREE.Mesh(cg, linenMat)
      m.receiveShadow = true
      g.add(m)
      radius = 0.085
      height = 0.03
      flatTopY = 0.028
      materialSound = 'wood'
    } else if (kind === 'woodenSpoon' || kind === 'rollingPin') {
      const isPin = kind === 'rollingPin'
      const sg = new THREE.CylinderGeometry(isPin ? 0.018 : 0.005, isPin ? 0.018 : 0.005, isPin ? 0.24 : 0.20, 12)
      sg.rotateZ(Math.PI / 2)
      sg.translate(0, isPin ? 0.018 : 0.008, 0)
      geos.push(sg)
      const m = new THREE.Mesh(sg, boardMat)
      g.add(m)
      radius = 0.10
      height = isPin ? 0.036 : 0.016
      materialSound = 'wood'
    } else if (kind === 'cutleryTray') {
      const box = createBevelledBox(0.24, 0.026, 0.30, 0.002)
      box.translate(0, 0.013, 0)
      geos.push(box)
      g.add(new THREE.Mesh(box, boardMat))
      for (let k = -2; k <= 2; k++) {
        const ut = new THREE.CylinderGeometry(0.0035, 0.004, 0.17, 6)
        ut.rotateX(Math.PI / 2)
        ut.translate(k * 0.036, 0.028, 0)
        geos.push(ut)
        g.add(new THREE.Mesh(ut, steelMat))
      }
      radius = 0.14
      height = 0.034
      materialSound = 'metal'
    }

    // Tag all descendant meshes with propId for clean raycasting!
    g.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.userData.propId = id
      }
    })

    return {
      id,
      kind,
      label,
      group: g,
      radius,
      height,
      flatTopY,
      fillable,
      fillLevel: 0,
      waterMesh,
      waterMinY,
      waterMaxY,
      isPlant,
      wetSoil: 0,
      soilMat,
      isTray,
      materialSound,
      zoneId,
      defaultPos: pos.clone(),
      defaultRotY: rotY,
      defaultZoneId: zoneId,
    }
  }

  // --- PLACE ALL PHOTO & SPEC ITEMS IN EXACT POSITIONS ---
  const items: KitchenPropItem[] = []
  const topY = upperBounds.maxY + 0.018
  const shelfBotY = upperBounds.minY + 0.018
  const shelf1Y = upperBounds.shelfYs[0] + 0.008
  const shelf2Y = upperBounds.shelfYs[1] + 0.008
  const counterY = 0.81

  const add = (kind: string, id: string, label: string, zoneId: string, x: number, y: number, z: number, rotY = 0) => {
    items.push(buildProp(kind, id, label, zoneId, new THREE.Vector3(x, y, z), rotY))
  }

  // 1. ON TOP OF UPPER CABINET (Left to Right matching photo!)
  add('ribbedFernPot', 'top-fern-pot', 'Ribbed Fern Pot', 'cabinetTop', -0.49, topY, 0.16)
  add('whiteTureen', 'top-tureen', 'White Lidded Tureen', 'cabinetTop', -0.27, topY, 0.16)
  add('terracottaTrailing', 'top-terra-vine', 'Terracotta Vine Pot', 'cabinetTop', 0.00, topY, 0.16)
  add('lemonCeramic', 'top-lemon', 'Yellow Ceramic Lemon', 'cabinetTop', 0.25, topY, 0.18, 0.25)
  add('terracottaWoody', 'top-terra-woody', 'Terracotta Branch Pot', 'cabinetTop', 0.45, topY, 0.16)

  // 2. ON THE STONE COUNTER (Left to Right matching photo!)
  add('cuttingBoard', 'counter-board', 'Wooden Cutting Board', 'counter', -0.43, counterY, 0.055, 0.03)
  add('woodenTray', 'counter-tray', 'Carved Wooden Tray', 'counter', -0.355, counterY, 0.26)
  add('herbBowl', 'tray-herb-bowl', 'White Herb Bowl', 'tray', -0.46, counterY + 0.014, 0.26)
  add('copperJug', 'tray-copper-jug', 'Copper Glazed Jug', 'tray', -0.25, counterY + 0.014, 0.25, -0.3)
  add('whiteGrassPot', 'counter-white-pot', 'White Grass Pot', 'counter', -0.05, counterY, 0.20)
  add('ropeGrassPot', 'counter-rope-pot', 'Woven-Rope Grass Pot', 'counter', 0.53, counterY, 0.19)

  // 3. BEHIND UPPER DOOR 1 (Mustard glass frame: top jars, middle crock & white jug, bottom plate stack)
  const bay1X = -0.475
  add('glassJar', 'u1-jar-1', 'Dry Goods Jar A', 'upper1_top', bay1X - 0.05, shelf2Y, 0.15)
  add('glassJar', 'u1-jar-2', 'Dry Goods Jar B', 'upper1_top', bay1X + 0.05, shelf2Y, 0.15)
  add('utensilCrock', 'u1-crock', 'Utensil Crock', 'upper1_mid', bay1X - 0.045, shelf1Y, 0.15)
  add('whiteJug', 'u1-jug', 'Small White Jug', 'upper1_mid', bay1X + 0.055, shelf1Y, 0.15, 0.4)
  for (let p = 0; p < 4; p++) {
    add('plate', `u1-plate-${p + 1}`, `White Plate ${p + 1}`, 'upper1_bot', bay1X, shelfBotY + p * 0.014, 0.15)
  }

  // 4. BEHIND UPPER DOOR 4 (Pale yellow glass frame: top mug & bowls, mid basket grass, bot plates & mug)
  const bay4X = 0.475
  add('mug', 'u4-mug-top', 'White Ceramic Mug', 'upper4_top', bay4X - 0.06, shelf2Y, 0.15, 0.3)
  add('bowl', 'u4-bowl-1', 'White Bowl 1', 'upper4_top', bay4X + 0.04, shelf2Y, 0.15)
  add('bowl', 'u4-bowl-2', 'White Bowl 2', 'upper4_top', bay4X + 0.04, shelf2Y + 0.024, 0.15)
  add('basketGrass', 'u4-basket', 'Woven Grass Basket', 'upper4_mid', bay4X, shelf1Y, 0.15)
  add('plate', 'u4-plate-1', 'White Plate A', 'upper4_bot', bay4X, shelfBotY, 0.15)
  add('plate', 'u4-plate-2', 'White Plate B', 'upper4_bot', bay4X, shelfBotY + 0.014, 0.15)
  add('mug', 'u4-mug-bot', 'Tea Cup', 'upper4_bot', bay4X, shelfBotY + 0.028, 0.15, -0.5)

  // 5. BEHIND UPPER DOORS 2 & 3 (Hidden interior design: spice jars, mugs, mixing bowls, tea tins!)
  const bay2X = -0.16
  add('spiceJar', 'u2-spice-1', 'Spice Jar 1', 'upper2_top', bay2X - 0.05, shelf2Y, 0.14)
  add('spiceJar', 'u2-spice-2', 'Spice Jar 2', 'upper2_top', bay2X + 0.05, shelf2Y, 0.14)
  add('teaTin', 'u2-tea', 'Rose Tea Tin', 'upper2_mid', bay2X - 0.04, shelf1Y, 0.14)
  add('mug', 'u2-mug', 'Blue Bay Mug', 'upper2_mid', bay2X + 0.055, shelf1Y, 0.14)
  add('mixingBowl', 'u2-mixbowl', 'Mint Mixing Bowl', 'upper2_bot', bay2X, shelfBotY, 0.15)

  const bay3X = 0.16
  add('teaTin', 'u3-tea-1', 'Herb Tea Tin', 'upper3_top', bay3X - 0.045, shelf2Y, 0.14)
  add('spiceJar', 'u3-spice', 'Saffron Spice Jar', 'upper3_top', bay3X + 0.05, shelf2Y, 0.14)
  add('mug', 'u3-mug', 'Cream Mug', 'upper3_mid', bay3X - 0.04, shelf1Y, 0.14)
  add('bowl', 'u3-bowl', 'Small Serving Bowl', 'upper3_mid', bay3X + 0.045, shelf1Y, 0.14)
  add('mixingBowl', 'u3-mixbowl', 'Ceramic Mixing Bowl', 'upper3_bot', bay3X, shelfBotY, 0.15)

  // 6. INSIDE DRAWERS (Local coordinates inside each drawer's contentsGroup!)
  add('woodenSpoon', 'drA-spoon', 'Carved Wooden Spoon', 'drawerA', 0, 0, -0.16, 0.1)
  add('cutleryTray', 'drB1-cutlery', 'Cutlery Divider', 'drawerB1', 0, 0, -0.20)
  add('linenCloth', 'drB2-linen-1', 'Folded Linen Cloth 1', 'drawerB2', -0.04, 0, -0.18)
  add('linenCloth', 'drB2-linen-2', 'Folded Linen Cloth 2', 'drawerB2', 0.04, 0.028, -0.18, 0.12)
  add('rollingPin', 'drB3-pin', 'Wooden Rolling Pin', 'drawerB3', 0, 0, -0.16, 0.08)
  add('woodenSpoon', 'drC-spoon', 'Long Mixing Spoon', 'drawerC', -0.06, 0, -0.04, 0.04)

  // 7. BEHIND DOOR A (Two pots and a frying pan!)
  add('cookingPot', 'doorA-pot-1', 'Enamel Cooking Pot 1', 'doorA_bot', -0.495, 0.107, 0.25)
  add('fryingPan', 'doorA-pan', 'Cast-Iron Skillet', 'doorA_mid', -0.495, 0.378, 0.24, 0.3)
  add('cookingPot', 'doorA-pot-2', 'Small Saucepan', 'doorA_mid', -0.495, 0.378, 0.40)

  // 8. UNDER THE SINK (Behind Doors C: bucket, brush, two bottles)
  add('bucket', 'sink-bucket', 'Cleaning Bucket', 'undersink', 0.16, 0.107, 0.30)
  add('scrubBrush', 'sink-brush', 'Wooden Scrub Brush', 'undersink', 0.34, 0.107, 0.35, 0.4)
  add('cleanerBottle', 'sink-bottle-1', 'Soap Bottle 1', 'undersink', 0.49, 0.107, 0.26)
  add('cleanerBottle', 'sink-bottle-2', 'Soap Bottle 2', 'undersink', 0.56, 0.107, 0.32)

  // Scratch matrices for gentle botanical sway + fern-frond yielding when upper doors open!
  const tmpM = new THREE.Matrix4()
  const rotM = new THREE.Matrix4()

  return {
    items,
    createExtraItem: (kind, id) => {
      const labelMap: Record<string, string> = {
        plate: 'Extra Plate',
        mug: 'Extra Mug',
        glassJar: 'Extra Dry Jar',
        lemonCeramic: 'Ceramic Lemon',
        whiteGrassPot: 'Potted Grass',
        woodenSpoon: 'Wooden Spoon',
      }
      const item = buildProp(kind, id, labelMap[kind] ?? kind, 'counter', new THREE.Vector3(-0.08, counterY, 0.36))
      items.push(item)
      return item
    },
    updatePlants: (time, upperOpenFactor) => {
      for (const ap of animatedPlants) {
        const sway = Math.sin(time * 1.45 + ap.phase) * 0.025
        // Hanging fern fronds gently lift/yield out of the way when upper cabinet doors swing open!
        const lift = ap.yieldsForDoors ? -upperOpenFactor * 0.34 : 0
        rotM.makeRotationX(lift + sway)
        for (let i = 0; i < ap.baseMatrices.length; i++) {
          tmpM.copy(ap.baseMatrices[i]).multiply(rotM)
          ap.inst.setMatrixAt(i, tmpM)
        }
        ap.inst.instanceMatrix.needsUpdate = true
      }
    },
    dispose: () => {
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
    },
  }
}
