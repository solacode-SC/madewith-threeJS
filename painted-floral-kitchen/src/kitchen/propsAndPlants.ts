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
  halfX: number
  halfZ: number
  height: number
  flatTopY?: number // Allows small items to stack cleanly on top (plates, tray, bowls!)
  fillable?: boolean
  fillLevel: number
  waterMesh?: THREE.Mesh
  waterMinY?: number
  waterMaxY?: number
  isPlant?: boolean
  isWiper?: boolean // Linen cloth or scrub brush wipes spilled water puddles dry!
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
  const dryGoodsMat = new THREE.MeshStandardMaterial({ color: '#c49f68', roughness: 0.85 })
  const coffeeBeanMat = new THREE.MeshStandardMaterial({ color: '#4c3222', roughness: 0.72 })
  const herbDryMat = new THREE.MeshStandardMaterial({ color: '#6b7e54', roughness: 0.88 })
  const parchmentMat = new THREE.MeshStandardMaterial({ color: '#ece3cf', roughness: 0.86 })
  const sageStripeMat = new THREE.MeshStandardMaterial({ color: '#86a295', roughness: 0.90 })
  const corkMat = new THREE.MeshStandardMaterial({ color: '#b48758', roughness: 0.90 })
  const brassAccentMat = new THREE.MeshStandardMaterial({ color: '#b0894a', metalness: 0.92, roughness: 0.32 })
  const stemWoodMat = new THREE.MeshStandardMaterial({ color: '#584430', roughness: 0.88 })
  // Subtle warm subsurface bounce eliminates pitch-black double-sided self-shadow triangles at plant bases!
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#28461c'),
    emissiveIntensity: 0.38,
    roughness: 0.56,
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
    coffeeBeanMat,
    herbDryMat,
    parchmentMat,
    sageStripeMat,
    corkMat,
    brassAccentMat,
    stemWoodMat,
    leafMat
  )

  // Three distinct realistic botanical leaf shapes (graceful grass blade, broad heart ivy/pothos leaf, feathered fern blade)
  const buildCurvedLeafGeo = (width: number, length: number, curl: number, heartShape = false): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(width, length, 3, 6)
    geo.translate(0, length * 0.5, 0)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const t = y / length
      const taper = heartShape
        ? Math.sin(Math.pow(t, 0.72) * Math.PI) * (1.08 - t * 0.25)
        : Math.sin(t * Math.PI) * (1 - t * 0.15)
      const cup = Math.abs(x / Math.max(0.001, width * 0.5)) * 0.003
      const archZ = Math.pow(t, 1.75) * curl - cup
      pos.setXYZ(i, x * taper, y, archZ)
    }
    geo.computeVertexNormals()
    return geo
  }
  const grassLeafGeo = buildCurvedLeafGeo(0.013, 0.072, 0.022, false)
  const broadLeafGeo = buildCurvedLeafGeo(0.032, 0.056, 0.016, true)
  const fernLeafGeo = buildCurvedLeafGeo(0.022, 0.074, 0.024, false)
  geos.push(grassLeafGeo, broadLeafGeo, fernLeafGeo)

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
    const leafGeo =
      style === 'trailingVine' || style === 'woodyBranches' || style === 'fineHerb'
        ? broadLeafGeo
        : style === 'trailingFern'
          ? fernLeafGeo
          : grassLeafGeo
    const inst = new THREE.InstancedMesh(leafGeo, leafMat, count)
    inst.castShadow = false
    inst.receiveShadow = false
    const dummy = new THREE.Object3D()
    const col = new THREE.Color()
    const baseMatrices: THREE.Matrix4[] = []

    // Add organic curved woody stems for branch/trailing plants so foliage connects naturally to the soil!
    if (style === 'woodyBranches' || style === 'trailingVine') {
      const stemParts: THREE.BufferGeometry[] = []
      const nStems = style === 'woodyBranches' ? 5 : 4
      for (let s = 0; s < nStems; s++) {
        const sa = (s / nStems) * Math.PI * 2 + rng() * 0.5
        const pts =
          style === 'woodyBranches'
            ? [
                new THREE.Vector3(Math.cos(sa) * 0.015, yBase - 0.005, Math.sin(sa) * 0.015),
                new THREE.Vector3(Math.cos(sa) * 0.05, yBase + 0.09, Math.sin(sa) * 0.04),
                new THREE.Vector3(Math.cos(sa + 0.3) * 0.11, yBase + 0.19, Math.sin(sa + 0.3) * 0.08),
              ]
            : [
                new THREE.Vector3(Math.cos(sa) * 0.02, yBase - 0.005, Math.sin(sa) * 0.02),
                new THREE.Vector3(Math.cos(sa) * 0.08, yBase + 0.03, Math.sin(sa) * 0.07 + 0.02),
                new THREE.Vector3(Math.cos(sa) * 0.13, yBase - 0.12, Math.sin(sa) * 0.10 + 0.04),
              ]
        stemParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.0024, 5, false).toNonIndexed())
      }
      const mergedStems = mergeGeometries(stemParts, false)!
      for (const sp of stemParts) sp.dispose()
      geos.push(mergedStems)
      parent.add(new THREE.Mesh(mergedStems, stemWoodMat))
    }

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2
      if (style === 'trailingFern') {
        const isTrailing = i < count * 0.60
        if (isTrailing) {
          const hangAng = Math.PI * 0.38 + rng() * Math.PI * 0.82
          const strand = i % 10
          const t = ((Math.floor(i / 10) + rng() * 0.4) % 13) / 12
          const r = 0.05 + t * 0.21
          const droopY = yBase + 0.045 - t * t * 0.34
          dummy.position.set(
            Math.cos(hangAng + strand * 0.14) * r - 0.035,
            droopY,
            Math.sin(hangAng + strand * 0.14) * r * 0.72 + 0.03
          )
          dummy.rotation.set(0.95 + t * 0.95, hangAng + (rng() - 0.5) * 0.8, (rng() - 0.5) * 0.65)
          dummy.scale.set(0.95 + rng() * 0.5, 1.05 + rng() * 0.65, 1)
        } else {
          const r = rng() * 0.085
          dummy.position.set(Math.cos(ang) * r, yBase + rng() * 0.035, Math.sin(ang) * r)
          dummy.rotation.set(0.28 + rng() * 0.95, ang, (rng() - 0.5) * 0.4)
          dummy.scale.set(1.0 + rng() * 0.5, 1.35 + rng() * 0.75, 1)
        }
        col.setHSL(0.27 + rng() * 0.05, 0.44 + rng() * 0.12, 0.32 + rng() * 0.16)
      } else if (style === 'trailingVine') {
        const t = rng()
        const r = 0.02 + t * 0.16
        const droop = t > 0.40 ? -(t - 0.40) * 0.30 : t * 0.11
        dummy.position.set(Math.cos(ang) * r, yBase + droop + 0.02, Math.sin(ang) * r * 0.75 + 0.025)
        dummy.rotation.set(0.45 + t * 1.35, ang, (rng() - 0.5) * 0.6)
        dummy.scale.set(0.82 + rng() * 0.45, 0.85 + rng() * 0.5, 1)
        col.setHSL(0.28 + rng() * 0.05, 0.42 + rng() * 0.12, 0.31 + rng() * 0.15)
      } else if (style === 'spikyGrass') {
        const r = rng() * 0.036
        dummy.position.set(Math.cos(ang) * r, yBase + 0.004, Math.sin(ang) * r)
        dummy.rotation.set(0.18 + rng() * 0.62, ang, (rng() - 0.5) * 0.25)
        dummy.scale.set(0.75 + rng() * 0.35, 1.45 + rng() * 0.95, 1)
        col.setHSL(0.26 + rng() * 0.05, 0.38 + rng() * 0.12, 0.35 + rng() * 0.15)
      } else if (style === 'woodyBranches') {
        const hOff = rng() * 0.20
        const spread = 0.045 + hOff * 0.88
        dummy.position.set(Math.cos(ang) * spread, yBase + 0.03 + hOff, Math.sin(ang) * spread * 0.7)
        dummy.rotation.set(0.35 + rng() * 1.05, ang, rng() * Math.PI)
        dummy.scale.set(0.70 + rng() * 0.38, 0.65 + rng() * 0.42, 1)
        col.setHSL(0.26 + rng() * 0.05, 0.36 + rng() * 0.12, 0.32 + rng() * 0.15)
      } else {
        const r = rng() * 0.044
        dummy.position.set(Math.cos(ang) * r, yBase + 0.008 + rng() * 0.032, Math.sin(ang) * r)
        dummy.rotation.set(0.25 + rng() * 0.82, ang, (rng() - 0.5) * 0.45)
        dummy.scale.set(0.58 + rng() * 0.32, 0.62 + rng() * 0.38, 1)
        col.setHSL(0.27 + rng() * 0.05, 0.46 + rng() * 0.12, 0.36 + rng() * 0.15)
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
    let halfX: number | undefined
    let halfZ: number | undefined
    let height = 0.12
    let flatTopY: number | undefined
    let fillable = false
    let waterMesh: THREE.Mesh | undefined
    let waterMinY = 0.02
    let waterMaxY = 0.10
    let isPlant = false
    let isWiper = false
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
        new THREE.Vector2(0.056, 0),
        new THREE.Vector2(0.088, 0.045),
        new THREE.Vector2(0.095, 0.092),
        new THREE.Vector2(0.088, 0.115),
        new THREE.Vector2(0.094, 0.122),
        new THREE.Vector2(0.056, 0.148),
        new THREE.Vector2(0.015, 0.156),
        new THREE.Vector2(0.020, 0.170),
        new THREE.Vector2(0, 0.176),
      ]
      const tg = new THREE.LatheGeometry(prof, 32)
      const hL = new THREE.TorusGeometry(0.020, 0.0055, 8, 16, Math.PI)
      hL.rotateZ(Math.PI / 2)
      hL.translate(-0.092, 0.088, 0)
      const hR = new THREE.TorusGeometry(0.020, 0.0055, 8, 16, Math.PI)
      hR.rotateZ(-Math.PI / 2)
      hR.translate(0.092, 0.088, 0)
      const nonIdx = [tg.toNonIndexed(), hL.toNonIndexed(), hR.toNonIndexed()]
      const merged = mergeGeometries(nonIdx, false)!
      tg.dispose(); hL.dispose(); hR.dispose()
      for (const x of nonIdx) x.dispose()
      geos.push(merged)
      const m = new THREE.Mesh(merged, whiteCeramicMat)
      m.castShadow = true
      g.add(m)
      radius = 0.098
      halfX = 0.108
      halfZ = 0.096
      height = 0.178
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
      // Sculpted French farmhouse cutting board with rounded top corners & hanging thumb-hole!
      const shape = new THREE.Shape()
      const bw = 0.105
      const bh = 0.255
      const r = 0.016
      shape.moveTo(-bw + r, 0)
      shape.lineTo(bw - r, 0)
      shape.quadraticCurveTo(bw, 0, bw, r)
      shape.lineTo(bw, bh - r)
      shape.quadraticCurveTo(bw, bh, bw - r, bh)
      shape.lineTo(-bw + r, bh)
      shape.quadraticCurveTo(-bw, bh, -bw, bh - r)
      shape.lineTo(-bw, r)
      shape.quadraticCurveTo(-bw, 0, -bw + r, 0)
      const hole = new THREE.Path()
      hole.absarc(0, bh - 0.028, 0.011, 0, Math.PI * 2, true)
      shape.holes.push(hole)
      const bg = new THREE.ExtrudeGeometry(shape, {
        depth: 0.014,
        bevelEnabled: true,
        bevelThickness: 0.0028,
        bevelSize: 0.0025,
        bevelSegments: 2,
      })
      bg.translate(0, 0.0028, -0.007)
      geos.push(bg)
      const m = new THREE.Mesh(bg, boardMat)
      m.castShadow = true
      m.receiveShadow = true
      g.add(m)
      radius = 0.08
      halfX = 0.108
      halfZ = 0.014
      height = 0.26
      materialSound = 'wood'
    } else if (kind === 'woodenTray') {
      // Long carved wooden tray with recessed rim walls & subtle brass corner pins
      const base = createBevelledBox(0.50, 0.014, 0.22, 0.004)
      base.translate(0, 0.007, 0)
      const rimL = createBevelledBox(0.018, 0.026, 0.22, 0.003)
      rimL.translate(-0.241, 0.015, 0)
      const rimR = createBevelledBox(0.018, 0.026, 0.22, 0.003)
      rimR.translate(0.241, 0.015, 0)
      const rimF = createBevelledBox(0.47, 0.018, 0.012, 0.002)
      rimF.translate(0, 0.011, 0.104)
      const rimB = createBevelledBox(0.47, 0.018, 0.012, 0.002)
      rimB.translate(0, 0.011, -0.104)
      const nonIdx = [base, rimL, rimR, rimF, rimB].map((x) => x.toNonIndexed())
      const merged = mergeGeometries(nonIdx, false)!
      base.dispose(); rimL.dispose(); rimR.dispose(); rimF.dispose(); rimB.dispose()
      for (const x of nonIdx) x.dispose()
      geos.push(merged)
      const m = new THREE.Mesh(merged, trayWoodMat)
      m.castShadow = true
      m.receiveShadow = true
      g.add(m)
      // Tiny antique brass carry handles on ends of tray
      for (const sx of [-1, 1]) {
        const th = new THREE.TorusGeometry(0.022, 0.003, 6, 14, Math.PI)
        th.rotateY(Math.PI / 2)
        th.translate(sx * 0.252, 0.020, 0)
        geos.push(th)
        g.add(new THREE.Mesh(th, brassAccentMat))
      }
      radius = 0.22
      halfX = 0.254
      halfZ = 0.112
      height = 0.028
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
      // Real HOLLOW jug profile with inner cavity wall + pinched pouring spout lip!
      const prof = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.046 * sc, 0),
        new THREE.Vector2(0.066 * sc, 0.055 * sc),
        new THREE.Vector2(0.058 * sc, 0.105 * sc),
        new THREE.Vector2(0.034 * sc, 0.145 * sc),
        new THREE.Vector2(0.041 * sc, 0.180 * sc),
        new THREE.Vector2(0.035 * sc, 0.180 * sc),
        new THREE.Vector2(0.028 * sc, 0.145 * sc),
        new THREE.Vector2(0.048 * sc, 0.065 * sc),
        new THREE.Vector2(0.036 * sc, 0.014 * sc),
        new THREE.Vector2(0, 0.014 * sc),
      ]
      const jg = new THREE.LatheGeometry(prof, 32)
      // Pinch subtle pouring spout on -X rim (opposite handle on +X)
      const jPos = jg.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < jPos.count; i++) {
        const x = jPos.getX(i)
        const y = jPos.getY(i)
        const z = jPos.getZ(i)
        if (y > 0.145 * sc && x < 0) {
          const spout = Math.max(0, -x / (0.042 * sc)) * ((y - 0.145 * sc) / (0.035 * sc))
          jPos.setXYZ(i, x - spout * 0.012 * sc, y + spout * 0.005 * sc, z * (1 - spout * 0.18))
        }
      }
      jg.computeVertexNormals()
      const hCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.034 * sc, 0.156 * sc, 0),
        new THREE.Vector3(0.074 * sc, 0.146 * sc, 0),
        new THREE.Vector3(0.078 * sc, 0.095 * sc, 0),
        new THREE.Vector3(0.058 * sc, 0.064 * sc, 0),
      ])
      const hg = new THREE.TubeGeometry(hCurve, 18, 0.0062 * sc, 8, false)
      const nonIdx = [jg.toNonIndexed(), hg.toNonIndexed()]
      const merged = mergeGeometries(nonIdx, false)!
      jg.dispose()
      hg.dispose()
      for (const x of nonIdx) x.dispose()
      geos.push(merged)
      const m = new THREE.Mesh(merged, kind === 'copperJug' ? copperJugMat : whiteCeramicMat)
      m.castShadow = true
      g.add(m)
      waterMinY = 0.04 * sc
      waterMaxY = 0.168 * sc
      waterMesh = addInternalWater(g, 0.031 * sc, waterMinY)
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
      const sc = kind === 'spiceJar' ? 0.68 : 1.0
      // Sculpted shouldered glass apothecary jar profile + chamfered cork + parchment belly label
      const jProf = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.042 * sc, 0),
        new THREE.Vector2(0.045 * sc, 0.012 * sc),
        new THREE.Vector2(0.045 * sc, 0.092 * sc),
        new THREE.Vector2(0.036 * sc, 0.106 * sc),
        new THREE.Vector2(0.038 * sc, 0.118 * sc),
        new THREE.Vector2(0.033 * sc, 0.118 * sc),
        new THREE.Vector2(0.032 * sc, 0.104 * sc),
      ]
      const jg = new THREE.LatheGeometry(jProf, 24)
      const lid = new THREE.CylinderGeometry(0.035 * sc, 0.031 * sc, 0.024 * sc, 20)
      lid.translate(0, 0.122 * sc, 0)
      const fill = new THREE.CylinderGeometry(0.039 * sc, 0.039 * sc, 0.076 * sc, 18)
      fill.translate(0, 0.042 * sc, 0)
      const labelBand = new THREE.CylinderGeometry(0.0458 * sc, 0.0458 * sc, 0.034 * sc, 22, 1, true, -0.85, 1.7)
      labelBand.translate(0, 0.052 * sc, 0)
      geos.push(jg, lid, fill, labelBand)
      const fillMat = id.includes('2') ? coffeeBeanMat : kind === 'spiceJar' ? herbDryMat : dryGoodsMat
      g.add(new THREE.Mesh(fill, fillMat))
      const jm = new THREE.Mesh(jg, jarGlassMat)
      jm.castShadow = true
      g.add(jm, new THREE.Mesh(labelBand, parchmentMat), new THREE.Mesh(lid, corkMat))
      radius = 0.048 * sc
      height = 0.136 * sc
      materialSound = 'glass'
    } else if (kind === 'utensilCrock') {
      // Hollow stoneware utensil crock with wooden spoon, slotted turner & wire whisk!
      const cProf = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.044, 0),
        new THREE.Vector2(0.048, 0.024),
        new THREE.Vector2(0.046, 0.110),
        new THREE.Vector2(0.041, 0.110),
        new THREE.Vector2(0.040, 0.012),
        new THREE.Vector2(0, 0.012),
      ]
      const cg = new THREE.LatheGeometry(cProf, 26)
      const rimBand = new THREE.TorusGeometry(0.045, 0.0025, 6, 26)
      rimBand.rotateX(Math.PI / 2)
      rimBand.translate(0, 0.098, 0)
      geos.push(cg, rimBand)
      const m = new THREE.Mesh(cg, creamCrockMat)
      m.castShadow = true
      g.add(m, new THREE.Mesh(rimBand, sageStripeMat))
      // Carved wooden spoon sticking out left
      const spStem = new THREE.CylinderGeometry(0.0038, 0.0044, 0.15, 8)
      spStem.rotateZ(0.22)
      spStem.translate(-0.018, 0.092, 0.004)
      const spBowl = new THREE.SphereGeometry(0.016, 12, 8)
      spBowl.scale(0.85, 1.35, 0.42)
      spBowl.rotateZ(0.22)
      spBowl.translate(-0.036, 0.168, 0.004)
      // Brass slotted turner center
      const tnStem = new THREE.CylinderGeometry(0.0035, 0.0038, 0.145, 8)
      tnStem.translate(0.002, 0.092, -0.005)
      const tnHead = createBevelledBox(0.026, 0.038, 0.003, 0.001)
      tnHead.translate(0.002, 0.168, -0.005)
      // Steel whisk right
      const wkStem = new THREE.CylinderGeometry(0.004, 0.0045, 0.13, 8)
      wkStem.rotateZ(-0.20)
      wkStem.translate(0.018, 0.088, 0.006)
      const wkLoop = new THREE.TorusGeometry(0.014, 0.0014, 6, 14)
      wkLoop.scale(0.75, 1.4, 1)
      wkLoop.rotateZ(-0.20)
      wkLoop.translate(0.032, 0.156, 0.006)
      geos.push(spStem, spBowl, tnStem, tnHead, wkStem, wkLoop)
      g.add(
        new THREE.Mesh(spStem, boardMat),
        new THREE.Mesh(spBowl, boardMat),
        new THREE.Mesh(tnStem, brassAccentMat),
        new THREE.Mesh(tnHead, brassAccentMat),
        new THREE.Mesh(wkStem, steelMat),
        new THREE.Mesh(wkLoop, steelMat)
      )
      radius = 0.052
      height = 0.185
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
      // REAL HOLLOW ceramic cottage mug with recessed interior cavity & graceful curved ear handle!
      const mProf = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.034, 0),
        new THREE.Vector2(0.037, 0.014),
        new THREE.Vector2(0.039, 0.084),
        new THREE.Vector2(0.0375, 0.088),
        new THREE.Vector2(0.0345, 0.088),
        new THREE.Vector2(0.033, 0.082),
        new THREE.Vector2(0.031, 0.011),
        new THREE.Vector2(0, 0.011),
      ]
      const mg = new THREE.LatheGeometry(mProf, 28)
      const hCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.037, 0.068, 0),
        new THREE.Vector3(0.056, 0.064, 0),
        new THREE.Vector3(0.058, 0.042, 0),
        new THREE.Vector3(0.036, 0.024, 0),
      ])
      const hC = new THREE.TubeGeometry(hCurve, 16, 0.0048, 8, false)
      const nonIdx = [mg.toNonIndexed(), hC.toNonIndexed()]
      const merged = mergeGeometries(nonIdx, false)!
      mg.dispose()
      hC.dispose()
      for (const x of nonIdx) x.dispose()
      const rimStripe = new THREE.TorusGeometry(0.0385, 0.0014, 6, 26)
      rimStripe.rotateX(Math.PI / 2)
      rimStripe.translate(0, 0.083, 0)
      geos.push(merged, rimStripe)
      const m = new THREE.Mesh(merged, whiteCeramicMat)
      m.castShadow = true
      g.add(m, new THREE.Mesh(rimStripe, sageStripeMat))
      waterMinY = 0.014
      waterMaxY = 0.080
      waterMesh = addInternalWater(g, 0.032, waterMinY)
      fillable = true
      radius = 0.048
      height = 0.089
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
      const lid = new THREE.CylinderGeometry(0.091, 0.091, 0.012, 26)
      lid.translate(0, 0.115, 0)
      const handleL = new THREE.TorusGeometry(0.018, 0.004, 8, 16, Math.PI)
      handleL.rotateZ(Math.PI / 2)
      handleL.translate(-0.088, 0.082, 0)
      const handleR = new THREE.TorusGeometry(0.018, 0.004, 8, 16, Math.PI)
      handleR.rotateZ(-Math.PI / 2)
      handleR.translate(0.088, 0.082, 0)
      const nonIdx = [pg.toNonIndexed(), lid.toNonIndexed(), handleL.toNonIndexed(), handleR.toNonIndexed()]
      const merged = mergeGeometries(nonIdx, false)!
      pg.dispose(); lid.dispose(); handleL.dispose(); handleR.dispose()
      for (const x of nonIdx) x.dispose()
      const knob = new THREE.SphereGeometry(0.013, 12, 10)
      knob.translate(0, 0.130, 0)
      geos.push(merged, knob)
      const m = new THREE.Mesh(merged, enamelMintMat)
      m.castShadow = true
      g.add(m, new THREE.Mesh(knob, brassAccentMat))
      waterMinY = 0.02
      waterMaxY = 0.10
      waterMesh = addInternalWater(g, 0.08, waterMinY)
      fillable = true
      radius = 0.096
      height = 0.142
      materialSound = 'metal'
    } else if (kind === 'fryingPan') {
      // Hollow seasoned cast-iron skillet with recessed interior & tapered handle
      const pProf = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.080, 0),
        new THREE.Vector2(0.095, 0.034),
        new THREE.Vector2(0.090, 0.035),
        new THREE.Vector2(0.076, 0.006),
        new THREE.Vector2(0, 0.006),
      ]
      const pan = new THREE.LatheGeometry(pProf, 28)
      const handle = createBevelledBox(0.018, 0.010, 0.115, 0.0025)
      handle.translate(0, 0.029, 0.145)
      const nonIdx = [pan.toNonIndexed(), handle.toNonIndexed()]
      const merged = mergeGeometries(nonIdx, false)!
      pan.dispose()
      handle.dispose()
      for (const x of nonIdx) x.dispose()
      geos.push(merged)
      const m = new THREE.Mesh(merged, darkIronMat)
      m.castShadow = true
      g.add(m)
      radius = 0.10
      halfX = 0.098
      halfZ = 0.155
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
      const bg = new THREE.LatheGeometry(prof, 26)
      const bail = new THREE.TorusGeometry(0.098, 0.0024, 6, 22, Math.PI)
      bail.rotateX(0.55)
      bail.translate(0, 0.165, 0)
      geos.push(bg, bail)
      const m = new THREE.Mesh(bg, bucketMat)
      m.castShadow = true
      g.add(m, new THREE.Mesh(bail, steelMat))
      waterMinY = 0.018
      waterMaxY = 0.158
      waterMesh = addInternalWater(g, 0.082, waterMinY)
      fillable = true
      radius = 0.098
      height = 0.185
      materialSound = 'metal'
    } else if (kind === 'scrubBrush') {
      const b1 = createBevelledBox(0.052, 0.016, 0.125, 0.005)
      b1.translate(0, 0.025, 0)
      const b2 = createBevelledBox(0.048, 0.017, 0.118, 0.002)
      b2.translate(0, 0.0085, 0)
      geos.push(b1, b2)
      g.add(new THREE.Mesh(b1, boardMat), new THREE.Mesh(b2, linenMat))
      radius = 0.055
      halfX = 0.030
      halfZ = 0.065
      height = 0.035
      isWiper = true
      materialSound = 'wood'
    } else if (kind === 'cleanerBottle') {
      const prof = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.035, 0),
        new THREE.Vector2(0.037, 0.125),
        new THREE.Vector2(0.015, 0.162),
        new THREE.Vector2(0.017, 0.185),
        new THREE.Vector2(0, 0.185),
      ]
      const bg = new THREE.LatheGeometry(prof, 20)
      const pumpNeck = new THREE.CylinderGeometry(0.005, 0.005, 0.022, 10)
      pumpNeck.translate(0, 0.194, 0)
      const pumpSpout = createBevelledBox(0.012, 0.008, 0.034, 0.002)
      pumpSpout.translate(0, 0.204, 0.010)
      const bLabel = new THREE.CylinderGeometry(0.0376, 0.0376, 0.052, 20, 1, true, -0.9, 1.8)
      bLabel.translate(0, 0.072, 0)
      geos.push(bg, pumpNeck, pumpSpout, bLabel)
      const m = new THREE.Mesh(bg, enamelRoseMat)
      m.castShadow = true
      g.add(
        m,
        new THREE.Mesh(bLabel, parchmentMat),
        new THREE.Mesh(pumpNeck, brassAccentMat),
        new THREE.Mesh(pumpSpout, brassAccentMat)
      )
      radius = 0.040
      height = 0.21
      materialSound = 'glass'
    } else if (kind === 'linenCloth') {
      const cg = createBevelledBox(0.135, 0.026, 0.155, 0.007)
      cg.translate(0, 0.013, 0)
      const st1 = new THREE.BoxGeometry(0.137, 0.027, 0.014)
      st1.translate(0, 0.013, 0.042)
      const st2 = new THREE.BoxGeometry(0.137, 0.027, 0.008)
      st2.translate(0, 0.013, 0.022)
      geos.push(cg, st1, st2)
      const m = new THREE.Mesh(cg, linenMat)
      m.receiveShadow = true
      g.add(m, new THREE.Mesh(st1, sageStripeMat), new THREE.Mesh(st2, sageStripeMat))
      radius = 0.078
      halfX = 0.070
      halfZ = 0.080
      height = 0.028
      flatTopY = 0.026
      isWiper = true
      materialSound = 'wood'
    } else if (kind === 'woodenSpoon' || kind === 'rollingPin') {
      if (kind === 'rollingPin') {
        const pProf = [
          new THREE.Vector2(0, -0.12),
          new THREE.Vector2(0.009, -0.118),
          new THREE.Vector2(0.009, -0.078),
          new THREE.Vector2(0.018, -0.072),
          new THREE.Vector2(0.018, 0.072),
          new THREE.Vector2(0.009, 0.078),
          new THREE.Vector2(0.009, 0.118),
          new THREE.Vector2(0, 0.12),
        ]
        const sg = new THREE.LatheGeometry(pProf, 18)
        sg.rotateZ(Math.PI / 2)
        sg.translate(0, 0.018, 0)
        geos.push(sg)
        g.add(new THREE.Mesh(sg, boardMat))
        radius = 0.06
        halfX = 0.122
        halfZ = 0.020
        height = 0.036
      } else {
        const shaft = new THREE.CylinderGeometry(0.0042, 0.0052, 0.16, 10)
        shaft.rotateZ(Math.PI / 2)
        shaft.translate(-0.02, 0.009, 0)
        const bowl = new THREE.SphereGeometry(0.017, 12, 8)
        bowl.scale(1.45, 0.42, 0.88)
        bowl.translate(0.074, 0.008, 0)
        geos.push(shaft, bowl)
        g.add(new THREE.Mesh(shaft, boardMat), new THREE.Mesh(bowl, boardMat))
        radius = 0.055
        halfX = 0.102
        halfZ = 0.018
        height = 0.018
      }
      materialSound = 'wood'
    } else if (kind === 'cutleryTray') {
      // Real 4-compartment wooden cutlery tray with recessed walls & metallic utensils inside
      const base = createBevelledBox(0.24, 0.008, 0.30, 0.0015)
      base.translate(0, 0.004, 0)
      const parts: THREE.BufferGeometry[] = [base]
      for (const sx of [-0.115, -0.04, 0.04, 0.115]) {
        const w = createBevelledBox(0.008, 0.026, 0.30, 0.0015)
        w.translate(sx, 0.015, 0)
        parts.push(w)
      }
      for (const sz of [-0.146, 0.146]) {
        const w = createBevelledBox(0.24, 0.026, 0.008, 0.0015)
        w.translate(0, 0.015, sz)
        parts.push(w)
      }
      const nonIdx = parts.map((p) => p.toNonIndexed())
      const merged = mergeGeometries(nonIdx, false)!
      for (const p of parts) p.dispose()
      for (const p of nonIdx) p.dispose()
      geos.push(merged)
      g.add(new THREE.Mesh(merged, boardMat))
      for (const kx of [-0.078, 0.0, 0.078]) {
        for (const ox of [-0.012, 0.012]) {
          const ut = new THREE.CylinderGeometry(0.0032, 0.004, 0.19, 8)
          ut.rotateX(Math.PI / 2)
          ut.translate(kx + ox, 0.014, 0)
          geos.push(ut)
          g.add(new THREE.Mesh(ut, steelMat))
        }
      }
      radius = 0.13
      halfX = 0.122
      halfZ = 0.152
      height = 0.030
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
      halfX: halfX ?? radius,
      halfZ: halfZ ?? radius,
      height,
      flatTopY,
      fillable,
      fillLevel: 0,
      waterMesh,
      waterMinY,
      waterMaxY,
      isPlant,
      isWiper,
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

  // 2. ON THE STONE COUNTER (Strict zero-overlap clearances: rope pot solidly on stone right of sink x=0.635!)
  add('cuttingBoard', 'counter-board', 'Wooden Cutting Board', 'counter', -0.43, counterY, 0.052, 0.02)
  add('woodenTray', 'counter-tray', 'Carved Wooden Tray', 'counter', -0.36, counterY, 0.27)
  add('herbBowl', 'tray-herb-bowl', 'White Herb Bowl', 'tray', -0.48, counterY + 0.014, 0.27)
  add('copperJug', 'tray-copper-jug', 'Copper Glazed Jug', 'tray', -0.24, counterY + 0.014, 0.26, -0.3)
  add('whiteGrassPot', 'counter-white-pot', 'White Grass Pot', 'counter', -0.02, counterY, 0.22)
  add('ropeGrassPot', 'counter-rope-pot', 'Woven-Rope Grass Pot', 'counter', 0.635, counterY, 0.23)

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

  // 7. BEHIND DOOR A (Clean zero-overlap shelf clearances!)
  add('cookingPot', 'doorA-pot-1', 'Enamel Cooking Pot 1', 'doorA_bot', -0.495, 0.107, 0.17)
  add('cookingPot', 'doorA-pot-2', 'Small Saucepan', 'doorA_bot', -0.495, 0.107, 0.38)
  add('fryingPan', 'doorA-pan', 'Cast-Iron Skillet', 'doorA_mid', -0.495, 0.378, 0.24, -0.28)

  // 8. UNDER THE SINK (Behind Doors C: bucket, brush, two bottles — strictly clear of U-trap pipe!)
  add('bucket', 'sink-bucket', 'Cleaning Bucket', 'undersink', 0.17, 0.107, 0.33)
  add('scrubBrush', 'sink-brush', 'Wooden Scrub Brush', 'undersink', 0.34, 0.107, 0.41, 0.35)
  add('cleanerBottle', 'sink-bottle-1', 'Soap Bottle 1', 'undersink', 0.49, 0.107, 0.24)
  add('cleanerBottle', 'sink-bottle-2', 'Soap Bottle 2', 'undersink', 0.57, 0.107, 0.36)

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
