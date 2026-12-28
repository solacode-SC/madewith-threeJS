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
  waterTempC?: number
  boilIntensity?: number
  waterMesh?: THREE.Mesh
  waterMinY?: number
  waterMaxY?: number
  isPlant?: boolean
  isWiper?: boolean // Linen cloth or scrub brush wipes spilled water puddles dry!
  wetSoil: number
  bloomLevel: number // 0.45 (fresh bud) .. 1.0 (radiant full bloom!)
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
  effectsGroup: THREE.Group
  createExtraItem: (kind: string, id: string) => KitchenPropItem
  triggerPlantInteract: (item: KitchenPropItem, worldPoint?: THREE.Vector3) => boolean
  waterPlant: (item: KitchenPropItem, amount: number) => void
  disturbPlantsNear: (worldPos: THREE.Vector3, radius: number, vx?: number, vz?: number) => void
  syncPlantState: (item: KitchenPropItem) => void
  updatePlants: (time: number, dt: number, upperOpenFactor: number) => void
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

  // --- SHARED PROP MATERIALS (Unified MeshStandardMaterial for instant WebGL shader startup!) ---
  // Fast 128x128 hand-speckled Provençal stoneware glaze texture (< 1ms!) so all dishes look genuinely artisanal!
  const spC = document.createElement('canvas')
  spC.width = 128
  spC.height = 128
  const spCtx = spC.getContext('2d')!
  const spGrad = spCtx.createLinearGradient(0, 0, 0, 128)
  spGrad.addColorStop(0, '#f3efe6')
  spGrad.addColorStop(0.55, '#ede7dc')
  spGrad.addColorStop(1, '#dfd6c5')
  spCtx.fillStyle = spGrad
  spCtx.fillRect(0, 0, 128, 128)
  const spRng = createRng(6241)
  for (let i = 0; i < 240; i++) {
    const sx = spRng() * 128
    const sy = spRng() * 128
    const sr = 0.5 + spRng() * 1.15
    spCtx.fillStyle = spRng() > 0.35 ? 'rgba(138, 114, 92, 0.24)' : 'rgba(92, 74, 58, 0.32)'
    spCtx.beginPath()
    spCtx.arc(sx, sy, sr, 0, Math.PI * 2)
    spCtx.fill()
  }
  const stonewareTex = new THREE.CanvasTexture(spC)
  stonewareTex.colorSpace = THREE.SRGBColorSpace
  stonewareTex.wrapS = THREE.RepeatWrapping
  stonewareTex.wrapT = THREE.RepeatWrapping

  const whiteCeramicMat = new THREE.MeshStandardMaterial({
    map: stonewareTex,
    color: '#f5f1ea',
    roughness: 0.11,
    metalness: 0.04,
    envMapIntensity: 1.4,
  })
  const creamCrockMat = new THREE.MeshStandardMaterial({
    map: stonewareTex,
    color: '#e5dbc9',
    roughness: 0.17,
    metalness: 0.04,
    envMapIntensity: 1.3,
  })
  const copperJugMat = new THREE.MeshStandardMaterial({
    color: '#7a4526',
    roughness: 0.12,
    metalness: 0.35,
    envMapIntensity: 1.55,
  })
  const lemonCeramicMat = new THREE.MeshStandardMaterial({
    color: '#e5b832',
    roughness: 0.10,
    metalness: 0.04,
    envMapIntensity: 1.4,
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
  const jarGlassMat = new THREE.MeshStandardMaterial({
    color: '#eaf4f2',
    roughness: 0.05,
    metalness: 0.10,
    transparent: true,
    opacity: 0.32,
    envMapIntensity: 1.55,
    depthWrite: false,
  })
  const seaGlassMat = new THREE.MeshStandardMaterial({
    color: '#76b0a2',
    roughness: 0.04,
    metalness: 0.16,
    transparent: true,
    opacity: 0.52,
    envMapIntensity: 1.85,
    depthWrite: false,
  })
  const hammeredCopperMat = new THREE.MeshStandardMaterial({
    color: '#c47244',
    normalMap: surf.stoneNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    metalness: 0.90,
    roughness: 0.22,
    envMapIntensity: 1.55,
  })
  const tinLiningMat = new THREE.MeshStandardMaterial({
    color: '#d4d6d8',
    metalness: 0.85,
    roughness: 0.24,
    envMapIntensity: 1.35,
  })
  const creamEnamelMat = new THREE.MeshStandardMaterial({
    color: '#f4eee2',
    roughness: 0.14,
    metalness: 0.04,
    envMapIntensity: 1.3,
  })
  const cobaltRimMat = new THREE.MeshStandardMaterial({ color: '#4c7094', roughness: 0.20, metalness: 0.04 })
  const ochreRimMat = new THREE.MeshStandardMaterial({ color: '#c48f48', roughness: 0.24, metalness: 0.04 })
  const plumeMat = new THREE.MeshStandardMaterial({
    color: '#e8dec6',
    emissive: new THREE.Color('#d8c8a0'),
    emissiveIntensity: 0.14,
    roughness: 0.82,
    side: THREE.DoubleSide,
  })
  const steelMat = new THREE.MeshStandardMaterial({ color: '#c4c7ca', metalness: 0.92, roughness: 0.28 })
  const enamelMintMat = new THREE.MeshStandardMaterial({ color: '#9abeb8', roughness: 0.14, metalness: 0.06, envMapIntensity: 1.3 })
  const enamelRoseMat = new THREE.MeshStandardMaterial({ color: '#d49892', roughness: 0.14, metalness: 0.06, envMapIntensity: 1.3 })
  const darkIronMat = new THREE.MeshStandardMaterial({ color: '#323438', metalness: 0.72, roughness: 0.45 })
  const linenMat = new THREE.MeshStandardMaterial({ color: '#e6dfd0', roughness: 0.92 })
  const bucketMat = new THREE.MeshStandardMaterial({ color: '#8ca6a8', roughness: 0.52, metalness: 0.2 })
  const vesselWaterMat = new THREE.MeshStandardMaterial({
    color: '#c2e4ee',
    roughness: 0.06,
    metalness: 0.08,
    transparent: true,
    opacity: 0.76,
    envMapIntensity: 1.5,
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
    emissiveIntensity: 0.34,
    roughness: 0.54,
    metalness: 0.0,
    side: THREE.DoubleSide,
  })
  // Vertex-colored sunlit fountain grass material (deep emerald base -> bright chartreuse tip!)
  const grassBladeMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    emissive: new THREE.Color('#1f3b16'),
    emissiveIntensity: 0.24,
    roughness: 0.46,
    metalness: 0.0,
    side: THREE.DoubleSide,
  })
  const greenStemMat = new THREE.MeshStandardMaterial({
    color: '#3f6e2d',
    emissive: new THREE.Color('#192e12'),
    emissiveIntensity: 0.2,
    roughness: 0.62,
  })
  const mossMat = new THREE.MeshStandardMaterial({
    color: '#4e6f35',
    roughness: 0.92,
  })
  const dewMat = new THREE.MeshStandardMaterial({
    color: '#e8f8ff',
    roughness: 0.03,
    metalness: 0.12,
    transparent: true,
    opacity: 0.86,
    envMapIntensity: 1.85,
  })
  const pitcherCeramicMat = new THREE.MeshStandardMaterial({
    color: '#c7d8d6',
    roughness: 0.12,
    metalness: 0.04,
    envMapIntensity: 1.35,
  })
  // Silky translucent-feel flower petal materials (MeshStandardMaterial avoids extra clearcoat shaders!)
  const makePetalMat = (hex: string, emHex: string, emInt = 0.16) => {
    const m = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: new THREE.Color(emHex),
      emissiveIntensity: emInt,
      roughness: 0.38,
      metalness: 0.0,
      side: THREE.DoubleSide,
    })
    mats.push(m)
    return m
  }
  const whitePetalMat = makePetalMat('#fcf9f0', '#fff7e4', 0.18)
  const blushPetalMat = makePetalMat('#f5bcc2', '#f29ea8', 0.16)
  const coralPetalMat = makePetalMat('#e87862', '#cf5640', 0.16)
  const butterPetalMat = makePetalMat('#f7dc84', '#e8be48', 0.18)
  const sunflowerPetalMat = makePetalMat('#f2b629', '#d98a12', 0.22)
  const lavenderPetalMat = makePetalMat('#8f6fc4', '#6d4fa8', 0.20)
  const lilacPetalMat = makePetalMat('#b296dc', '#8c6ec2', 0.18)
  const skyPetalMat = makePetalMat('#82bce8', '#5694cc', 0.20)
  const rosePetalMat = makePetalMat('#df7288', '#bf4c64', 0.18)
  const goldCenterMat = makePetalMat('#e5a324', '#b8720c', 0.24)
  const darkSeedCenterMat = makePetalMat('#4a2d18', '#2a1609', 0.12)
  const floatingPetalMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#fff4d6'),
    emissiveIntensity: 0.26,
    roughness: 0.35,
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
    leafMat,
    grassBladeMat,
    greenStemMat,
    mossMat,
    dewMat,
    pitcherCeramicMat,
    floatingPetalMat,
    seaGlassMat,
    hammeredCopperMat,
    tinLiningMat,
    creamEnamelMat,
    cobaltRimMat,
    ochreRimMat,
    plumeMat
  )

  // --- CUSTOM SCULPTED BOTANICAL & UTENSIL GEOMETRIES ---
  const toNonIdx = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g.clone())

  /**
   * Sculpted hand-carved French olivewood spoon (aligned along +Y from tip of handle y=0 to tip of bowl y=len):
   * - Tapered oval ergonomic handle with rounded pommel
   * - Curved neck transition
   * - TRUE concave hollow oval spoon bowl (outer convex back + inner carved scoop!)
   */
  const buildCarvedSpoonGeo = (length = 0.215, bowlLen = 0.056, bowlWid = 0.032): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = []
    const handleLen = length - bowlLen * 0.85
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, handleLen * 0.45, -0.002),
      new THREE.Vector3(0, handleLen * 0.85, 0.002),
      new THREE.Vector3(0, handleLen + 0.008, 0.006),
    ])
    const handle = new THREE.TubeGeometry(handleCurve, 14, 0.0044, 8, false)
    // Taper the handle smoothly (narrower neck, fuller ergonomic grip, slightly flattened)
    const hPos = handle.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < hPos.count; i++) {
      const y = hPos.getY(i)
      const t = THREE.MathUtils.clamp(y / Math.max(0.01, handleLen), 0, 1)
      const wScale = 0.82 + Math.sin(t * Math.PI * 0.85) * 0.36
      const zScale = 0.58 + (1 - t) * 0.18
      hPos.setXYZ(i, hPos.getX(i) * wScale, y, hPos.getZ(i) * zScale)
    }
    handle.computeVertexNormals()
    parts.push(handle)

    // Rounded handle pommel cap
    const pommel = new THREE.SphereGeometry(0.0042, 8, 6)
    pommel.scale(0.95, 1.15, 0.65)
    parts.push(pommel)

    // True hollow concave carved wooden spoon bowl (double-sided hemispherical dish!)
    const bowlShell = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)
    bowlShell.scale(bowlWid * 0.5, 0.0095, bowlLen * 0.5)
    bowlShell.rotateX(Math.PI * 0.52)
    bowlShell.translate(0, handleLen + bowlLen * 0.48, 0.007)
    // Rim lip connecting inner & outer spoon bowl edge cleanly
    const bowlLip = new THREE.TorusGeometry(1, 0.048, 6, 20)
    bowlLip.scale(bowlWid * 0.49, bowlLen * 0.49, 0.032)
    bowlLip.translate(0, handleLen + bowlLen * 0.48, 0.0068)
    parts.push(bowlShell, bowlLip)

    const nonIdx = parts.map(toNonIdx)
    const merged = mergeGeometries(nonIdx, false)!
    for (const p of parts) p.dispose()
    for (const p of nonIdx) p.dispose()
    merged.computeVertexNormals()
    return merged
  }

  /** Sculpted 5-wire stainless steel balloon whisk head + brass ferrule */
  const buildWhiskHeadGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = []
    for (let w = 0; w < 5; w++) {
      const ang = (w / 5) * Math.PI
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(ang) * 0.012, 0.032, Math.sin(ang) * 0.012),
        new THREE.Vector3(Math.cos(ang) * 0.017, 0.068, Math.sin(ang) * 0.017),
        new THREE.Vector3(0, 0.086, 0),
        new THREE.Vector3(-Math.cos(ang) * 0.017, 0.068, -Math.sin(ang) * 0.017),
        new THREE.Vector3(-Math.cos(ang) * 0.012, 0.032, -Math.sin(ang) * 0.012),
        new THREE.Vector3(0, 0, 0),
      ])
      parts.push(new THREE.TubeGeometry(curve, 16, 0.00085, 5, false))
    }
    const nonIdx = parts.map(toNonIdx)
    const merged = mergeGeometries(nonIdx, false)!
    for (const p of parts) p.dispose()
    for (const p of nonIdx) p.dispose()
    return merged
  }

  const carvedSpoonGeo = buildCarvedSpoonGeo(0.215, 0.056, 0.032)
  const smallSpoonGeo = buildCarvedSpoonGeo(0.185, 0.048, 0.028)
  const whiskHeadGeo = buildWhiskHeadGeo()
  geos.push(carvedSpoonGeo, smallSpoonGeo, whiskHeadGeo)

  // 1. Keeled (V-ribbed) gracefully weeping fountain grass blade with root-to-tip botanical color gradient!
  const buildFountainGrassGeo = (width: number, length: number, archReach: number): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(width, length, 2, 9)
    geo.translate(0, length * 0.5, 0)
    const pos = geo.attributes.position as THREE.BufferAttribute
    const colors = new Float32Array(pos.count * 3)
    const cRoot = new THREE.Color('#1d4418')
    const cMid = new THREE.Color('#44822e')
    const cTip = new THREE.Color('#9ec450')
    const tmpC = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const t = THREE.MathUtils.clamp(y / length, 0, 1)
      // Lush base narrowing smoothly into a delicate curved ribbon tip
      const taper = Math.pow(Math.max(0, 1 - t), 0.65) * (0.48 + 0.52 * Math.sin(Math.min(1, t * 2.4) * Math.PI * 0.5))
      // Crisp V-keel midrib for realistic 3D light reflection
      const keel = (1 - Math.abs(x) / Math.max(0.0005, width * 0.5)) * width * 0.28 * (1 - t * 0.55)
      // Graceful weeping fountain curve: rises smoothly, arches outward, and delicately droops at tip!
      const archZ = Math.pow(t, 1.65) * archReach
      const droopY = length * (t - Math.pow(t, 2.75) * 0.26)
      pos.setXYZ(i, x * taper, droopY, archZ + keel)
      if (t < 0.50) tmpC.lerpColors(cRoot, cMid, t / 0.50)
      else tmpC.lerpColors(cMid, cTip, (t - 0.50) / 0.50)
      colors[i * 3] = tmpC.r
      colors[i * 3 + 1] = tmpC.g
      colors[i * 3 + 2] = tmpC.b
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    return geo
  }

  // 2. Broad heart/herb leaf & feathered fern frond
  const buildCurvedLeafGeo = (width: number, length: number, curl: number, heartShape = false): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(width, length, 3, 6)
    geo.translate(0, length * 0.5, 0)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const t = THREE.MathUtils.clamp(y / length, 0, 1)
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

  // 3. Sculpted 3D cupped flower petal (with delicate central fold & tip curl!)
  const buildCuppedPetalGeo = (w: number, len: number, cup: number, tipCurl: number): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(w, len, 4, 6)
    geo.translate(0, len * 0.5, 0)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const t = THREE.MathUtils.clamp(y / len, 0, 1)
      const u = x / Math.max(0.0005, w * 0.5)
      const widthShape = Math.sin(Math.pow(t, 0.62) * Math.PI)
      const bowlZ = (1 - u * u) * -cup * Math.sin(t * Math.PI) + Math.pow(t, 2.0) * tipCurl
      pos.setXYZ(i, x * widthShape, y, bowlZ)
    }
    geo.computeVertexNormals()
    return geo
  }

  // 4. Sculpted goblet-cupped Dutch Tulip petal (bulges smoothly outward at belly, curls gracefully inward at rim!)
  const buildTulipPetalGeo = (w: number, len: number): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(w, len, 5, 7)
    geo.translate(0, len * 0.5, 0)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const t = THREE.MathUtils.clamp(y / len, 0, 1)
      const u = x / Math.max(0.0005, w * 0.5)
      // Plump tulip silhouette: rounded wide belly tapering softly to a gentle pointed tip
      const widthShape = Math.pow(Math.max(0, Math.sin(Math.pow(t, 0.78) * Math.PI)), 0.72)
      // Goblet profile: bulges OUTWARD in +Z around t=0.45, then curves gracefully INWARD toward blossom center at t=1!
      const bulgeZ = Math.sin(t * Math.PI) * 0.0115 - Math.pow(t, 2.3) * 0.0055
      const cupZ = (1 - u * u) * 0.0052 * Math.sin(t * Math.PI)
      pos.setXYZ(i, x * widthShape, y, bulgeZ + cupZ)
    }
    geo.computeVertexNormals()
    return geo
  }

  const fountainGrassGeo = buildFountainGrassGeo(0.0095, 0.105, 0.036)
  const broadLeafGeo = buildCurvedLeafGeo(0.028, 0.050, 0.014, true)
  const fernLeafGeo = buildCurvedLeafGeo(0.022, 0.072, 0.022, false)
  const daisyPetalGeo = buildCuppedPetalGeo(0.0086, 0.0235, 0.0024, 0.0036)
  const sunflowerPetalGeo = buildCuppedPetalGeo(0.0125, 0.036, 0.0032, 0.0055)
  const tulipPetalGeo = buildTulipPetalGeo(0.027, 0.044)
  const starPetalGeo = buildCuppedPetalGeo(0.0062, 0.0125, 0.0016, 0.0020)
  const lavenderBudGeo = new THREE.SphereGeometry(0.0052, 7, 6)
  lavenderBudGeo.scale(0.84, 1.45, 0.84)
  const dewDropGeo = new THREE.SphereGeometry(0.0028, 7, 6)
  const flowerDomeGeo = new THREE.SphereGeometry(0.0085, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)
  flowerDomeGeo.scale(1, 0.62, 1)
  const sunDomeGeo = new THREE.SphereGeometry(0.018, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)
  sunDomeGeo.scale(1, 0.44, 1)
  const floatPetalGeo = buildCuppedPetalGeo(0.011, 0.018, 0.0028, 0.0025)

  geos.push(
    fountainGrassGeo,
    broadLeafGeo,
    fernLeafGeo,
    daisyPetalGeo,
    sunflowerPetalGeo,
    tulipPetalGeo,
    starPetalGeo,
    lavenderBudGeo,
    dewDropGeo,
    flowerDomeGeo,
    sunDomeGeo,
    floatPetalGeo
  )

  // --- WORLD-SPACE 3D FLOATING PETALS & SUNLIT POLLEN PARTICLE POOL (ZERO ALLOCATIONS!) ---
  const effectsGroup = new THREE.Group()
  effectsGroup.name = 'botanical-petals-effects'
  const PETAL_POOL_SIZE = 72
  const petalInst = new THREE.InstancedMesh(floatPetalGeo, floatingPetalMat, PETAL_POOL_SIZE)
  petalInst.frustumCulled = false
  petalInst.visible = false
  effectsGroup.add(petalInst)

  interface FloatingPetal {
    active: boolean
    x: number
    y: number
    z: number
    vx: number
    vy: number
    vz: number
    rx: number
    ry: number
    rz: number
    vrx: number
    vry: number
    vrz: number
    life: number
    maxLife: number
    scale: number
    phase: number
  }
  const floatingPetals: FloatingPetal[] = Array.from({ length: PETAL_POOL_SIZE }, () => ({
    active: false,
    x: 0, y: -10, z: 0,
    vx: 0, vy: 0, vz: 0,
    rx: 0, ry: 0, rz: 0,
    vrx: 0, vry: 0, vrz: 0,
    life: 0, maxLife: 1, scale: 1, phase: 0,
  }))
  let petalCursor = 0
  const petalDummy = new THREE.Object3D()
  const tmpPetalCol = new THREE.Color()

  const spawnPetalBurst = (worldCenter: THREE.Vector3, palette: string[], count: number, boostUp = 1.0) => {
    for (let i = 0; i < count; i++) {
      const p = floatingPetals[petalCursor++ % PETAL_POOL_SIZE]
      const a = Math.random() * Math.PI * 2
      const spd = 0.05 + Math.random() * 0.14
      p.active = true
      p.x = worldCenter.x + (Math.random() - 0.5) * 0.09
      p.y = worldCenter.y + 0.02 + Math.random() * 0.08
      p.z = worldCenter.z + (Math.random() - 0.5) * 0.09
      p.vx = Math.cos(a) * spd
      p.vy = (0.12 + Math.random() * 0.16) * boostUp
      p.vz = Math.sin(a) * spd + 0.03
      p.rx = Math.random() * Math.PI * 2
      p.ry = Math.random() * Math.PI * 2
      p.rz = Math.random() * Math.PI * 2
      p.vrx = (Math.random() - 0.5) * 5.2
      p.vry = (Math.random() - 0.5) * 5.2
      p.vrz = (Math.random() - 0.5) * 4.5
      p.life = 0
      p.maxLife = 1.8 + Math.random() * 1.4
      p.scale = 0.72 + Math.random() * 0.68
      p.phase = Math.random() * Math.PI * 2
      const hex = palette[i % palette.length]
      tmpPetalCol.set(hex)
      petalInst.setColorAt((petalCursor - 1) % PETAL_POOL_SIZE, tmpPetalCol)
    }
    if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true
    petalInst.visible = true
  }

  // --- INTERACTIVE BOTANICAL RIGS (Spring Sway, Live Bloom Unfurling, Dew Beads & Door Yield!) ---
  interface FlowerHeadAnim {
    group: THREE.Group
    petals: THREE.Mesh[]
    basePitch: number
    baseScale: number
    baseY: number
    phase: number
    isTulip?: boolean
  }
  interface PlantRig {
    itemId: string
    foliageRoot: THREE.Group
    dewGroup?: THREE.Group
    flowerHeads: FlowerHeadAnim[]
    trailingInst?: THREE.InstancedMesh
    trailingBaseMatrices?: THREE.Matrix4[]
    yieldsForDoors: boolean
    swayX: number
    swayZ: number
    velX: number
    velZ: number
    bloomCurrent: number
    bloomTarget: number
    pulseTimer: number
    phase: number
    petalPalette: string[]
  }
  const plantRigs = new Map<string, PlantRig>()

  const getOrCreatePlantRig = (itemId: string, parent: THREE.Group, pivotY: number, palette: string[], seed: number, yieldsForDoors = false): PlantRig => {
    const existing = plantRigs.get(itemId)
    if (existing) return existing
    const foliageRoot = new THREE.Group()
    foliageRoot.position.y = pivotY
    parent.add(foliageRoot)
    const rig: PlantRig = {
      itemId,
      foliageRoot,
      flowerHeads: [],
      yieldsForDoors,
      swayX: 0,
      swayZ: 0,
      velX: 0,
      velZ: 0,
      bloomCurrent: 0.62,
      bloomTarget: 0.62,
      pulseTimer: 0,
      phase: seed * 0.13,
      petalPalette: palette,
    }
    plantRigs.set(itemId, rig)
    return rig
  }

  // Build sculpted 3D flower head (daisy / sunflower / tulip / starBlossom) + curved botanical stem!
  const addSculptedFlower = (
    rig: PlantRig,
    stemBase: THREE.Vector3,
    headPos: THREE.Vector3,
    type: 'daisy' | 'sunflower' | 'tulip' | 'star',
    petalMat: THREE.Material,
    scale: number,
    phase: number
  ) => {
    // Organic curved stem with subtle mid-arch strictly staying inside envelope
    const mid = stemBase.clone().lerp(headPos, 0.52)
    mid.x += (headPos.x - stemBase.x) * 0.18
    mid.z += (headPos.z - stemBase.z) * 0.18
    mid.y += 0.012 * scale
    const curve = new THREE.CatmullRomCurve3([stemBase, mid, headPos])
    const stemR = type === 'sunflower' ? 0.0026 : type === 'star' ? 0.0012 : 0.0017
    const stemGeo = new THREE.TubeGeometry(curve, 10, stemR, 6, false)
    geos.push(stemGeo)
    rig.foliageRoot.add(new THREE.Mesh(stemGeo, greenStemMat))

    // Add 1-2 paired stem leaves on taller stems (daisy, sunflower, tulip)
    if (type !== 'star') {
      const leafPos = curve.getPoint(0.42)
      const leafM = new THREE.Mesh(fountainGrassGeo, grassBladeMat)
      leafM.position.copy(leafPos)
      const ang = Math.atan2(headPos.x - stemBase.x, headPos.z - stemBase.z)
      leafM.rotation.set(0.38, ang + 0.9, 0.15)
      leafM.scale.set(0.95 * scale, 0.36 * scale, 0.7 * scale)
      rig.foliageRoot.add(leafM)
    }

    const headGroup = new THREE.Group()
    headGroup.position.copy(headPos)
    // Angle blooms gracefully forward toward the sunlight & viewer so petals & centers shine!
    const outAng = Math.atan2(headPos.x, Math.max(0.02, headPos.z + 0.06))
    if (type === 'tulip') {
      // Tulips stand proudly upright with a gentle artistic lean
      headGroup.rotation.set(0.14 + Math.sin(phase) * 0.08, outAng * 0.35, -(headPos.x * 1.4))
    } else if (type === 'sunflower') {
      // Sunflowers turn their radiant faces ~62° toward the sunny kitchen room!
      headGroup.rotation.set(1.06 + Math.sin(phase) * 0.14, outAng * 0.45, -(headPos.x * 1.6))
    } else {
      // Daisies & star blossoms tilt ~44° forward so both crown and front silhouette glow!
      headGroup.rotation.set(0.76 + Math.sin(phase) * 0.16, outAng * 0.45, -(headPos.x * 1.8))
    }

    const petals: THREE.Mesh[] = []
    let basePitch = 1.15

    if (type === 'daisy' || type === 'sunflower') {
      const isSun = type === 'sunflower'
      const pCount = isSun ? 22 : 14
      const pGeo = isSun ? sunflowerPetalGeo : daisyPetalGeo
      basePitch = isSun ? 1.30 : 1.24
      // Sculpted green sepal calyx cup behind the flower face!
      const calyx = new THREE.ConeGeometry((isSun ? 0.016 : 0.008) * scale, (isSun ? 0.014 : 0.008) * scale, 8)
      calyx.rotateX(Math.PI)
      calyx.translate(0, -(isSun ? 0.006 : 0.004) * scale, 0)
      geos.push(calyx)
      headGroup.add(new THREE.Mesh(calyx, greenStemMat))

      // Textured dome stamen center
      const dome = new THREE.Mesh(isSun ? sunDomeGeo : flowerDomeGeo, isSun ? darkSeedCenterMat : goldCenterMat)
      dome.scale.setScalar(scale)
      headGroup.add(dome)
      if (isSun) {
        const pollenRing = new THREE.TorusGeometry(0.0145 * scale, 0.0028 * scale, 6, 20)
        pollenRing.rotateX(Math.PI / 2)
        pollenRing.translate(0, 0.003 * scale, 0)
        geos.push(pollenRing)
        headGroup.add(new THREE.Mesh(pollenRing, goldCenterMat))
      }
      // Double staggered petal whorls for lush natural fullness!
      for (let i = 0; i < pCount; i++) {
        const a = (i / pCount) * Math.PI * 2
        const pm = new THREE.Mesh(pGeo, petalMat)
        const rOff = (isSun ? 0.013 : 0.0055) * scale
        pm.position.set(Math.sin(a) * rOff, (i % 2 === 0 ? 0.0018 : -0.0012) * scale, Math.cos(a) * rOff)
        pm.rotation.order = 'YXZ'
        pm.rotation.y = a
        pm.rotation.x = basePitch + (i % 2 === 0 ? -0.10 : 0.09)
        pm.scale.setScalar(scale * (i % 2 === 0 ? 1.04 : 0.92))
        headGroup.add(pm)
        petals.push(pm)
      }
    } else if (type === 'tulip') {
      // Silky upright cupped Dutch tulip goblet (6 plump overlapping upright petals + golden heart!)
      basePitch = 0.08
      const innerHeart = new THREE.Mesh(flowerDomeGeo, goldCenterMat)
      innerHeart.scale.setScalar(scale * 0.78)
      innerHeart.position.y = 0.010 * scale
      headGroup.add(innerHeart)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + (i % 2) * 0.22
        const pm = new THREE.Mesh(tulipPetalGeo, petalMat)
        const rOff = (i % 2 === 0 ? 0.0038 : 0.0068) * scale
        pm.position.set(Math.sin(a) * rOff, 0, Math.cos(a) * rOff)
        pm.rotation.order = 'YXZ'
        pm.rotation.y = a
        pm.rotation.x = basePitch + (i % 2) * 0.14
        pm.scale.setScalar(scale * (i % 2 === 0 ? 0.96 : 1.08))
        headGroup.add(pm)
        petals.push(pm)
      }
    } else {
      // Delicate 5-petal star blossom (forget-me-not / jasmine)
      basePitch = 1.12
      const eye = new THREE.Mesh(flowerDomeGeo, goldCenterMat)
      eye.scale.setScalar(scale * 0.52)
      headGroup.add(eye)
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        const pm = new THREE.Mesh(starPetalGeo, petalMat)
        pm.position.set(Math.sin(a) * 0.0022 * scale, 0, Math.cos(a) * 0.0022 * scale)
        pm.rotation.order = 'YXZ'
        pm.rotation.y = a
        pm.rotation.x = basePitch
        pm.scale.setScalar(scale)
        headGroup.add(pm)
        petals.push(pm)
      }
    }

    rig.foliageRoot.add(headGroup)
    rig.flowerHeads.push({
      group: headGroup,
      petals,
      basePitch,
      baseScale: 1.0,
      baseY: headPos.y,
      phase,
      isTulip: type === 'tulip',
    })
  }

  // Sculpted French Lavender Spike (curved aromatic stem + tiered violet & lilac calyx buds!)
  const addLavenderSpike = (
    rig: PlantRig,
    base: THREE.Vector3,
    top: THREE.Vector3,
    seed: number
  ) => {
    const mid = base.clone().lerp(top, 0.55)
    mid.x += (top.x - base.x) * 0.15
    mid.z += (top.z - base.z) * 0.15
    const curve = new THREE.CatmullRomCurve3([base, mid, top])
    const sGeo = new THREE.TubeGeometry(curve, 8, 0.0014, 5, false)
    geos.push(sGeo)
    rig.foliageRoot.add(new THREE.Mesh(sGeo, greenStemMat))

    const spikeGroup = new THREE.Group()
    spikeGroup.position.copy(top)
    const tipDir = top.clone().sub(mid).normalize()
    spikeGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipDir)

    const buds: THREE.Mesh[] = []
    const tiers = 5
    for (let t = 0; t < tiers; t++) {
      const ty = -0.042 + t * 0.011
      const perTier = t === tiers - 1 ? 2 : 4
      const ringR = 0.0052 * (1 - t * 0.14)
      for (let k = 0; k < perTier; k++) {
        const a = (k / perTier) * Math.PI * 2 + t * 0.7 + seed
        const bm = new THREE.Mesh(lavenderBudGeo, (t + k) % 2 === 0 ? lavenderPetalMat : lilacPetalMat)
        bm.position.set(Math.cos(a) * ringR, ty, Math.sin(a) * ringR)
        bm.rotation.set(0.45, -a, 0)
        bm.scale.setScalar(1.0 - t * 0.10)
        spikeGroup.add(bm)
        buds.push(bm)
      }
    }
    rig.foliageRoot.add(spikeGroup)
    rig.flowerHeads.push({
      group: spikeGroup,
      petals: buds,
      basePitch: 0.45,
      baseScale: 1.0,
      baseY: top.y,
      phase: seed,
      isTulip: true,
    })
  }

  // Strictly bounded lush arching fountain grass (ZERO clipping: every tip stays inside maxRx × maxRz!)
  const addBoundedFountainGrass = (
    rig: PlantRig,
    count: number,
    baseRx: number,
    baseRz: number,
    maxRx: number,
    maxRz: number,
    minHeight: number,
    maxHeight: number,
    seed: number
  ) => {
    const rng = createRng(seed)
    const inst = new THREE.InstancedMesh(fountainGrassGeo, grassBladeMat, count)
    inst.castShadow = false
    inst.receiveShadow = false
    const dummy = new THREE.Object3D()
    const tint = new THREE.Color()

    for (let i = 0; i < count; i++) {
      // Distribute in concentric botanical tufts: tall upright heart, medium fountain mid-ring, neat rim blades
      const ringT = Math.pow(rng(), 0.72)
      const ang = (i / count) * Math.PI * 2 * 5.0 + (rng() - 0.5) * 0.55
      const bx = Math.cos(ang) * baseRx * ringT
      const bz = Math.sin(ang) * baseRz * ringT

      // Desired height & graceful outward fountain tilt
      const rawLen = THREE.MathUtils.lerp(maxHeight, minHeight, ringT * 0.72) * (0.85 + rng() * 0.30)
      const tiltX = THREE.MathUtils.lerp(0.06, 0.36, ringT) + (rng() - 0.5) * 0.08

      // Exact radial envelope clamp so blade tip NEVER exceeds (maxRx, maxRz)!
      const dirX = Math.cos(ang)
      const dirZ = Math.sin(ang)
      const radialAvailX = Math.abs(dirX) > 1e-3 ? (maxRx - Math.abs(bx)) / Math.abs(dirX) : maxRx
      const radialAvailZ = Math.abs(dirZ) > 1e-3 ? (maxRz - Math.abs(bz)) / Math.abs(dirZ) : maxRz
      const maxReach = Math.max(0.012, Math.min(radialAvailX, radialAvailZ))
      // Geometry horizontal reach per unit length = sin(tiltX) + 0.343 * cos(tiltX)
      const reachFactor = Math.sin(tiltX) + 0.35 * Math.cos(tiltX)
      const safeLen = Math.min(rawLen, maxReach / Math.max(0.26, reachFactor))
      const scaleY = Math.max(0.32, safeLen / 0.105)
      const scaleW = 0.78 + rng() * 0.56

      dummy.position.set(bx, 0.001, bz)
      // Orient local +Z arch strictly radially outward at `ang`!
      dummy.rotation.set(0, Math.atan2(dirX, dirZ), 0)
      dummy.rotateX(tiltX)
      dummy.rotateZ((rng() - 0.5) * 0.18)
      dummy.scale.set(scaleW, scaleY, Math.min(scaleY, 1.05))
      dummy.updateMatrix()
      inst.setMatrixAt(i, dummy.matrix)

      // Rich subtle botanical hue/luminance variation across blades
      tint.setHSL(0.27 + (rng() - 0.5) * 0.045, 0.22 + rng() * 0.16, 0.86 + rng() * 0.22)
      inst.setColorAt(i, tint)
    }
    inst.instanceMatrix.needsUpdate = true
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true
    rig.foliageRoot.add(inst)
  }

  // Crystal water dew beads perched on foliage (appear & glisten when plant is watered!)
  const addDewBeads = (rig: PlantRig, rx: number, rz: number, minY: number, maxY: number, count: number, seed: number) => {
    const rng = createRng(seed)
    const dg = new THREE.Group()
    dg.visible = false
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2
      const r = 0.2 + rng() * 0.72
      const dm = new THREE.Mesh(dewDropGeo, dewMat)
      dm.position.set(Math.cos(a) * rx * r, THREE.MathUtils.lerp(minY, maxY, rng()), Math.sin(a) * rz * r)
      dm.scale.setScalar(0.75 + rng() * 0.65)
      dg.add(dm)
    }
    rig.foliageRoot.add(dg)
    rig.dewGroup = dg
  }

  // Legacy-compatible trailing fern / vine / woody branch / fine herb foliage builder (enhanced & wired to PlantRig!)
  const addInstancedFoliage = (
    rig: PlantRig,
    count: number,
    style: 'trailingFern' | 'trailingVine' | 'woodyBranches' | 'fineHerb',
    seed: number,
    maxCanopyR = 0.068
  ) => {
    const rng = createRng(seed)
    const leafGeo =
      style === 'trailingVine' || style === 'woodyBranches' || style === 'fineHerb'
        ? broadLeafGeo
        : fernLeafGeo
    const inst = new THREE.InstancedMesh(leafGeo, leafMat, count)
    inst.castShadow = false
    inst.receiveShadow = false
    const dummy = new THREE.Object3D()
    const col = new THREE.Color()
    const baseMatrices: THREE.Matrix4[] = []

    if (style === 'woodyBranches' || style === 'trailingVine') {
      const stemParts: THREE.BufferGeometry[] = []
      const nStems = style === 'woodyBranches' ? 5 : 4
      for (let s = 0; s < nStems; s++) {
        const sa = (s / nStems) * Math.PI * 2 + rng() * 0.5
        const pts =
          style === 'woodyBranches'
            ? [
                new THREE.Vector3(Math.cos(sa) * 0.015, -0.005, Math.sin(sa) * 0.015),
                new THREE.Vector3(Math.cos(sa) * 0.045, 0.085, Math.sin(sa) * 0.038),
                new THREE.Vector3(Math.cos(sa + 0.3) * 0.085, 0.165, Math.sin(sa + 0.3) * 0.068),
              ]
            : [
                new THREE.Vector3(Math.cos(sa) * 0.02, -0.005, Math.sin(sa) * 0.02),
                new THREE.Vector3(Math.cos(sa) * 0.07, 0.025, Math.sin(sa) * 0.065 + 0.02),
                new THREE.Vector3(Math.cos(sa) * 0.115, -0.11, Math.sin(sa) * 0.095 + 0.035),
              ]
        stemParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.0022, 5, false).toNonIndexed())
      }
      const mergedStems = mergeGeometries(stemParts, false)!
      for (const sp of stemParts) sp.dispose()
      geos.push(mergedStems)
      rig.foliageRoot.add(new THREE.Mesh(mergedStems, stemWoodMat))
    }

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2
      if (style === 'trailingFern') {
        const isTrailing = i < count * 0.60
        if (isTrailing) {
          const hangAng = Math.PI * 0.38 + rng() * Math.PI * 0.82
          const strand = i % 10
          const t = ((Math.floor(i / 10) + rng() * 0.4) % 13) / 12
          const r = 0.05 + t * 0.18
          const droopY = 0.045 - t * t * 0.32
          dummy.position.set(
            Math.cos(hangAng + strand * 0.14) * r - 0.03,
            droopY,
            Math.sin(hangAng + strand * 0.14) * r * 0.72 + 0.025
          )
          dummy.rotation.set(0.95 + t * 0.95, hangAng + (rng() - 0.5) * 0.8, (rng() - 0.5) * 0.65)
          dummy.scale.set(0.95 + rng() * 0.48, 1.05 + rng() * 0.58, 1)
        } else {
          const r = rng() * 0.075
          dummy.position.set(Math.cos(ang) * r, rng() * 0.03, Math.sin(ang) * r)
          dummy.rotation.set(0.28 + rng() * 0.85, ang, (rng() - 0.5) * 0.4)
          dummy.scale.set(0.95 + rng() * 0.42, 1.25 + rng() * 0.65, 1)
        }
        col.setHSL(0.27 + rng() * 0.05, 0.44 + rng() * 0.12, 0.32 + rng() * 0.16)
      } else if (style === 'trailingVine') {
        const t = rng()
        const r = 0.02 + t * 0.14
        const droop = t > 0.40 ? -(t - 0.40) * 0.28 : t * 0.095
        dummy.position.set(Math.cos(ang) * r, droop + 0.018, Math.sin(ang) * r * 0.72 + 0.022)
        dummy.rotation.set(0.45 + t * 1.32, ang, (rng() - 0.5) * 0.6)
        dummy.scale.set(0.80 + rng() * 0.42, 0.82 + rng() * 0.46, 1)
        col.setHSL(0.28 + rng() * 0.05, 0.42 + rng() * 0.12, 0.31 + rng() * 0.15)
      } else if (style === 'woodyBranches') {
        const hOff = rng() * 0.17
        const spread = 0.035 + hOff * 0.68
        dummy.position.set(Math.cos(ang) * spread, 0.025 + hOff, Math.sin(ang) * spread * 0.68)
        dummy.rotation.set(0.35 + rng() * 0.95, ang, rng() * Math.PI)
        dummy.scale.set(0.68 + rng() * 0.34, 0.64 + rng() * 0.38, 1)
        col.setHSL(0.26 + rng() * 0.05, 0.36 + rng() * 0.12, 0.32 + rng() * 0.15)
      } else {
        // Strictly bounded lush culinary herb leaves inside maxCanopyR!
        const r = rng() * Math.max(0.018, maxCanopyR - 0.032)
        dummy.position.set(Math.cos(ang) * r, 0.005 + rng() * 0.026, Math.sin(ang) * r)
        dummy.rotation.set(0.22 + rng() * 0.58, ang, (rng() - 0.5) * 0.4)
        dummy.scale.set(0.54 + rng() * 0.28, 0.56 + rng() * 0.32, 1)
        col.setHSL(0.27 + rng() * 0.05, 0.48 + rng() * 0.12, 0.36 + rng() * 0.15)
      }

      dummy.updateMatrix()
      inst.setMatrixAt(i, dummy.matrix)
      inst.setColorAt(i, col)
      baseMatrices.push(dummy.matrix.clone())
    }
    inst.instanceMatrix.needsUpdate = true
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true
    rig.foliageRoot.add(inst)
    if (rig.yieldsForDoors) {
      rig.trailingInst = inst
      rig.trailingBaseMatrices = baseMatrices
    }
  }

  const addSoilDisc = (parent: THREE.Group, r: number, y: number): THREE.MeshStandardMaterial => {
    const sm = new THREE.MeshStandardMaterial({ color: '#5b4331', roughness: 0.95 })
    mats.push(sm)
    // Slightly mounded organic topsoil + subtle velvety moss cushion rim
    const g = new THREE.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42)
    g.scale(1, 0.24, 1)
    g.translate(0, y - r * 0.06, 0)
    geos.push(g)
    parent.add(new THREE.Mesh(g, sm))
    const mossRim = new THREE.TorusGeometry(r * 0.72, r * 0.13, 6, 18)
    mossRim.rotateX(Math.PI / 2)
    mossRim.scale(1, 1, 0.45)
    mossRim.translate(0, y + 0.003, 0)
    geos.push(mossRim)
    parent.add(new THREE.Mesh(mossRim, mossMat))
    return sm
  }

  const addInternalWater = (parent: THREE.Group, r: number, minY: number): THREE.Mesh => {
    const g = new THREE.CircleGeometry(r, 22)
    g.rotateX(-Math.PI / 2)
    geos.push(g)
    const wmMat = vesselWaterMat.clone()
    mats.push(wmMat)
    const wm = new THREE.Mesh(g, wmMat)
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
      // UPGRADED TOP HERO: Hand-blown Fluted Sea-Glass Botanical Grass Bottle with visible water,
      // submerged stems, tied jute-twine collar, lush weeping fountain grass, feathery pampas plumes & trailing ivy!
      const bProf = [
        new THREE.Vector2(0.0, 0),
        new THREE.Vector2(0.056, 0),
        new THREE.Vector2(0.072, 0.022),
        new THREE.Vector2(0.078, 0.078),
        new THREE.Vector2(0.068, 0.122),
        new THREE.Vector2(0.038, 0.148),
        new THREE.Vector2(0.036, 0.178),
        new THREE.Vector2(0.044, 0.186),
        new THREE.Vector2(0.038, 0.188),
        new THREE.Vector2(0.031, 0.178),
        new THREE.Vector2(0.031, 0.145),
        new THREE.Vector2(0.068, 0.080),
        new THREE.Vector2(0.052, 0.014),
        new THREE.Vector2(0.0, 0.014),
      ]
      const bottleGeo = new THREE.LatheGeometry(bProf, 36)
      const pAttr = bottleGeo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < pAttr.count; i++) {
        const x = pAttr.getX(i)
        const y = pAttr.getY(i)
        const z = pAttr.getZ(i)
        if (y > 0.018 && y < 0.132) {
          const a = Math.atan2(z, x)
          const rib = 1 + Math.sin(a * 18) * 0.024
          pAttr.setXYZ(i, x * rib, y, z * rib)
        }
      }
      bottleGeo.computeVertexNormals()
      geos.push(bottleGeo)

      // Visible shimmering water body & submerged botanical stems inside the glass bottle!
      const bottleWaterGeo = new THREE.CylinderGeometry(0.066, 0.056, 0.078, 24)
      bottleWaterGeo.translate(0, 0.056, 0)
      const bottleWaterSurf = new THREE.CircleGeometry(0.066, 24)
      bottleWaterSurf.rotateX(-Math.PI / 2)
      bottleWaterSurf.translate(0, 0.095, 0)
      geos.push(bottleWaterGeo, bottleWaterSurf)
      g.add(new THREE.Mesh(bottleWaterGeo, vesselWaterMat), new THREE.Mesh(bottleWaterSurf, dewMat))

      // Submerged diagonal green grass stems visible through the sea-glass belly
      for (let s = 0; s < 9; s++) {
        const sa = (s / 9) * Math.PI * 2 + 0.3
        const stGeo = new THREE.CylinderGeometry(0.0018, 0.0022, 0.165, 5)
        stGeo.rotateZ((Math.cos(sa) * 0.24))
        stGeo.rotateX((Math.sin(sa) * 0.20))
        stGeo.translate(Math.cos(sa) * 0.012, 0.102, Math.sin(sa) * 0.012)
        geos.push(stGeo)
        g.add(new THREE.Mesh(stGeo, greenStemMat))
      }

      // Natural twisted jute twine collar wrapped 3x around the bottle neck + dainty knot
      for (let t = 0; t < 3; t++) {
        const twine = new THREE.TorusGeometry(0.039, 0.0026, 6, 22)
        twine.rotateX(Math.PI / 2)
        twine.translate(0, 0.156 + t * 0.0055, 0)
        geos.push(twine)
        g.add(new THREE.Mesh(twine, ropeMat))
      }

      const m = new THREE.Mesh(bottleGeo, seaGlassMat)
      m.castShadow = true
      m.renderOrder = 2
      g.add(m)

      const fernRig = getOrCreatePlantRig(id, g, 0.172, ['#e8dec6', '#dff0c8', '#ffffff'], 101, true)
      // Lush multi-tiered weeping fountain grass bursting gracefully out of the bottle neck!
      addBoundedFountainGrass(fernRig, highQuality ? 165 : 95, 0.026, 0.026, 0.145, 0.125, 0.095, 0.21, 101)
      // Trailing emerald fern tendrils cascading gently down the left cabinet side!
      addInstancedFoliage(fernRig, highQuality ? 120 : 70, 'trailingFern', 103, 0.075)
      // 6 soft feathery cream-gold ornamental grass plumes arching out of the bottle!
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * Math.PI * 2 + 0.4
        const reach = 0.055 + (p % 2) * 0.038
        const tipH = 0.155 + (p % 3) * 0.036
        const pCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.cos(pa) * 0.010, -0.01, Math.sin(pa) * 0.010),
          new THREE.Vector3(Math.cos(pa) * reach * 0.55, tipH * 0.65, Math.sin(pa) * reach * 0.55),
          new THREE.Vector3(Math.cos(pa) * reach, tipH, Math.sin(pa) * reach * 0.85),
        ])
        const pStem = new THREE.TubeGeometry(pCurve, 8, 0.0014, 5, false)
        geos.push(pStem)
        fernRig.foliageRoot.add(new THREE.Mesh(pStem, greenStemMat))
        const tipPt = pCurve.getPoint(1)
        const dir = tipPt.clone().sub(pCurve.getPoint(0.7)).normalize()
        for (let f = 0; f < 5; f++) {
          const fl = new THREE.SphereGeometry(0.012 - f * 0.0014, 7, 6)
          fl.scale(0.68, 1.55, 0.68)
          const pm = new THREE.Mesh(fl, plumeMat)
          pm.position.copy(tipPt).addScaledVector(dir, -0.026 + f * 0.011)
          pm.rotation.set(dir.z * 0.8, pa, -dir.x * 0.8)
          geos.push(fl)
          fernRig.foliageRoot.add(pm)
        }
      }
      addDewBeads(fernRig, 0.088, 0.088, 0.04, 0.16, 12, 111)
      radius = 0.088
      height = 0.34
      isPlant = true
      materialSound = 'glass'
    } else if (kind === 'whiteTureen') {
      const prof = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.052, 0),
        new THREE.Vector2(0.046, 0.014),
        new THREE.Vector2(0.062, 0.026),
        new THREE.Vector2(0.092, 0.055),
        new THREE.Vector2(0.098, 0.096),
        new THREE.Vector2(0.088, 0.118),
        new THREE.Vector2(0.095, 0.124),
        new THREE.Vector2(0.058, 0.150),
        new THREE.Vector2(0.016, 0.158),
        new THREE.Vector2(0.022, 0.172),
        new THREE.Vector2(0, 0.178),
      ]
      const tg = new THREE.LatheGeometry(prof, 34)
      const hL = new THREE.TorusGeometry(0.021, 0.0052, 8, 16, Math.PI)
      hL.rotateZ(Math.PI / 2)
      hL.translate(-0.095, 0.088, 0)
      const hR = new THREE.TorusGeometry(0.021, 0.0052, 8, 16, Math.PI)
      hR.rotateZ(-Math.PI / 2)
      hR.translate(0.095, 0.088, 0)
      const nonIdx = [toNonIdx(tg), toNonIdx(hL), toNonIdx(hR)]
      const merged = mergeGeometries(nonIdx, false)!
      tg.dispose(); hL.dispose(); hR.dispose()
      for (const x of nonIdx) x.dispose()
      const lidRim = new THREE.TorusGeometry(0.092, 0.0022, 6, 30)
      lidRim.rotateX(Math.PI / 2)
      lidRim.translate(0, 0.122, 0)
      const finialRing = new THREE.TorusGeometry(0.016, 0.0020, 6, 18)
      finialRing.rotateX(Math.PI / 2)
      finialRing.translate(0, 0.159, 0)
      geos.push(merged, lidRim, finialRing)
      const m = new THREE.Mesh(merged, whiteCeramicMat)
      m.castShadow = true
      g.add(m, new THREE.Mesh(lidRim, ochreRimMat), new THREE.Mesh(finialRing, brassAccentMat))
      radius = 0.098
      halfX = 0.112
      halfZ = 0.098
      height = 0.180
    } else if (kind === 'terracottaTrailing' || kind === 'terracottaWoody') {
      // Turned terracotta clay pot resting cleanly inside its own matching clay saucer!
      const saucerProf = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.056, 0),
        new THREE.Vector2(0.068, 0.016),
        new THREE.Vector2(0.064, 0.018),
        new THREE.Vector2(0.052, 0.006),
        new THREE.Vector2(0, 0.006),
      ]
      const prof = [
        new THREE.Vector2(0, 0.006),
        new THREE.Vector2(0.050, 0.006),
        new THREE.Vector2(0.072, 0.112),
        new THREE.Vector2(0.081, 0.115),
        new THREE.Vector2(0.081, 0.138),
        new THREE.Vector2(0.068, 0.138),
      ]
      const sg = new THREE.LatheGeometry(saucerProf, 26)
      const tg = new THREE.LatheGeometry(prof, 28)
      const nonIdx = [toNonIdx(sg), toNonIdx(tg)]
      const mergedPot = mergeGeometries(nonIdx, false)!
      sg.dispose(); tg.dispose()
      for (const x of nonIdx) x.dispose()
      geos.push(mergedPot)
      const m = new THREE.Mesh(mergedPot, terracottaMat)
      m.castShadow = true
      g.add(m)
      soilMat = addSoilDisc(g, 0.066, 0.127)
      if (kind === 'terracottaTrailing') {
        const vineRig = getOrCreatePlantRig(id, g, 0.127, ['#fcf9f0', '#f7e6b6', '#e8f2dc'], 202, true)
        addBoundedFountainGrass(vineRig, highQuality ? 95 : 55, 0.048, 0.048, 0.10, 0.09, 0.055, 0.11, 201)
        addInstancedFoliage(vineRig, highQuality ? 130 : 75, 'trailingVine', 202, 0.08)
        // Delicate white jasmine star blossoms perched along the trailing vines!
        for (let f = 0; f < 7; f++) {
          const fa = (f / 7) * Math.PI * 2 + 0.4
          const r = 0.045 + (f % 2) * 0.036
          addSculptedFlower(
            vineRig,
            new THREE.Vector3(Math.cos(fa) * 0.022, 0.005, Math.sin(fa) * 0.022),
            new THREE.Vector3(Math.cos(fa) * r, 0.048 + (f % 3) * 0.026, Math.sin(fa) * r * 0.78),
            'star',
            whitePetalMat,
            1.2,
            f * 1.1
          )
        }
        addDewBeads(vineRig, 0.072, 0.072, 0.02, 0.08, 10, 212)
        height = 0.25
      } else {
        const woodyRig = getOrCreatePlantRig(id, g, 0.127, ['#f5bcc2', '#fcf9f0', '#f7dc84'], 303, false)
        addBoundedFountainGrass(woodyRig, highQuality ? 85 : 50, 0.046, 0.046, 0.095, 0.085, 0.06, 0.12, 301)
        addInstancedFoliage(woodyRig, highQuality ? 140 : 75, 'woodyBranches', 303, 0.08)
        // Delicate blush & ivory cottage orchard blossoms nestled on upper branches!
        for (let f = 0; f < 7; f++) {
          const fa = (f / 7) * Math.PI * 2 + 0.2
          const r = 0.042 + (f % 2) * 0.030
          addSculptedFlower(
            woodyRig,
            new THREE.Vector3(Math.cos(fa) * 0.018, 0.03, Math.sin(fa) * 0.018),
            new THREE.Vector3(Math.cos(fa) * r, 0.105 + (f % 3) * 0.034, Math.sin(fa) * r * 0.72),
            'star',
            f % 2 === 0 ? blushPetalMat : whitePetalMat,
            1.28,
            f * 0.9
          )
        }
        addDewBeads(woodyRig, 0.070, 0.070, 0.04, 0.14, 10, 313)
        height = 0.31
      }
      radius = 0.086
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
      const nonIdx = [base, rimL, rimR, rimF, rimB].map(toNonIdx)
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
      const herbRig = getOrCreatePlantRig(id, g, 0.062, ['#82bce8', '#fcf9f0', '#b8dcf5'], 404, false)
      addInstancedFoliage(herbRig, 48, 'fineHerb', 404, 0.066)
      addBoundedFountainGrass(herbRig, 42, 0.036, 0.036, 0.064, 0.064, 0.042, 0.072, 405)
      // Delicate sky-blue forget-me-not / borage star blossoms strictly inside bowl canopy!
      for (let f = 0; f < 6; f++) {
        const fa = (f / 6) * Math.PI * 2 + 0.3
        const r = 0.016 + (f % 2) * 0.022
        addSculptedFlower(
          herbRig,
          new THREE.Vector3(Math.cos(fa) * r * 0.45, 0.002, Math.sin(fa) * r * 0.45),
          new THREE.Vector3(Math.cos(fa) * r, 0.046 + (f % 3) * 0.012, Math.sin(fa) * r),
          'star',
          f % 3 === 0 ? whitePetalMat : skyPetalMat,
          1.15,
          f * 1.2
        )
      }
      addDewBeads(herbRig, 0.048, 0.048, 0.015, 0.058, 9, 414)
      radius = 0.072
      height = 0.145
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
      const isWhite = kind === 'whiteGrassPot'
      const prof = isBasket
        ? [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.055, 0),
            new THREE.Vector2(0.072, 0.048),
            new THREE.Vector2(0.068, 0.066),
            new THREE.Vector2(0.062, 0.066),
          ]
        : [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(0.038, 0),
            new THREE.Vector2(0.056, 0.052),
            new THREE.Vector2(0.054, 0.104),
            new THREE.Vector2(0.058, 0.110),
            new THREE.Vector2(0.049, 0.110),
          ]
      const pg = new THREE.LatheGeometry(prof, 34)
      if (isWhite) {
        // Subtle artisan vertical ceramic fluting!
        const pA = pg.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < pA.count; i++) {
          const x = pA.getX(i)
          const y = pA.getY(i)
          const z = pA.getZ(i)
          if (y > 0.012 && y < 0.102) {
            const rib = 1 + Math.sin(Math.atan2(z, x) * 20) * 0.022
            pA.setXYZ(i, x * rib, y, z * rib)
          }
        }
        pg.computeVertexNormals()
      }
      geos.push(pg)
      const mat = isWhite ? whiteCeramicMat : ropeMat
      const m = new THREE.Mesh(pg, mat)
      m.castShadow = true
      m.receiveShadow = true
      g.add(m)
      if (isWhite) {
        const sageBand = new THREE.TorusGeometry(0.0545, 0.0022, 6, 28)
        sageBand.rotateX(Math.PI / 2)
        sageBand.translate(0, 0.098, 0)
        geos.push(sageBand)
        g.add(new THREE.Mesh(sageBand, sageStripeMat))
      }

      const sY = isBasket ? 0.058 : 0.098
      soilMat = addSoilDisc(g, isBasket ? 0.060 : 0.048, sY)

      if (isWhite) {
        // Meadow Daisy & Lush Fountain Grass Pot (strictly bounded inside r <= 0.080 -> ZERO clipping!)
        const rig = getOrCreatePlantRig(id, g, sY, ['#fcf9f0', '#f5bcc2', '#f7dc84'], 505, false)
        addBoundedFountainGrass(rig, highQuality ? 135 : 85, 0.042, 0.042, 0.078, 0.078, 0.060, 0.118, 505)
        const daisySpecs: Array<[number, number, number, number, THREE.Material, number]> = [
          [0.0, 0.004, 0.125, 0.008, whitePetalMat, 1.08],
          [-0.036, 0.018, 0.108, 0.022, blushPetalMat, 0.96],
          [0.038, 0.014, 0.112, -0.014, whitePetalMat, 1.00],
          [-0.014, -0.034, 0.104, -0.024, butterPetalMat, 0.88],
          [0.022, 0.034, 0.096, 0.030, whitePetalMat, 0.90],
        ]
        daisySpecs.forEach(([fx, fz, fy, _z, pMat, sc], idx) => {
          addSculptedFlower(
            rig,
            new THREE.Vector3(fx * 0.35, 0.002, fz * 0.35),
            new THREE.Vector3(fx, fy, fz),
            'daisy',
            pMat,
            sc,
            idx * 1.3
          )
        })
        addDewBeads(rig, 0.058, 0.058, 0.03, 0.11, 12, 515)
        radius = 0.088
        height = 0.235
      } else if (kind === 'ropeGrassPot') {
        // French Lavender & Wildflower Rope Planter (bounded inside r <= 0.082 -> ZERO clipping!)
        const rig = getOrCreatePlantRig(id, g, sY, ['#8f6fc4', '#b296dc', '#e87862', '#f7dc84'], 606, false)
        addBoundedFountainGrass(rig, highQuality ? 130 : 80, 0.042, 0.042, 0.080, 0.080, 0.058, 0.112, 606)
        // 6 graceful French lavender spikes!
        for (let s = 0; s < 6; s++) {
          const sa = (s / 6) * Math.PI * 2 + 0.25
          const r = 0.022 + (s % 2) * 0.024
          addLavenderSpike(
            rig,
            new THREE.Vector3(Math.cos(sa) * 0.014, 0.002, Math.sin(sa) * 0.014),
            new THREE.Vector3(Math.cos(sa) * r, 0.125 + (s % 3) * 0.018, Math.sin(sa) * r),
            s * 1.4
          )
        }
        // 4 warm coral & buttercream wildflowers tucked among the lavender!
        const wildSpecs: Array<[number, number, number, THREE.Material, number]> = [
          [-0.034, 0.026, 0.095, coralPetalMat, 0.92],
          [0.036, 0.020, 0.102, butterPetalMat, 0.88],
          [0.006, -0.036, 0.098, coralPetalMat, 0.90],
          [-0.024, -0.024, 0.088, whitePetalMat, 0.84],
        ]
        wildSpecs.forEach(([fx, fz, fy, pMat, sc], idx) => {
          addSculptedFlower(
            rig,
            new THREE.Vector3(fx * 0.35, 0.002, fz * 0.35),
            new THREE.Vector3(fx, fy, fz),
            'daisy',
            pMat,
            sc,
            idx * 1.7
          )
        })
        addDewBeads(rig, 0.060, 0.060, 0.03, 0.12, 12, 616)
        radius = 0.090
        height = 0.255
      } else {
        // Woven Meadow Flower Basket (fits cleanly inside upper shelf clearHeight = 0.20 m!)
        const rig = getOrCreatePlantRig(id, g, sY, ['#f5bcc2', '#df7288', '#fcf9f0'], 707, false)
        addBoundedFountainGrass(rig, highQuality ? 105 : 65, 0.052, 0.052, 0.068, 0.068, 0.042, 0.074, 707)
        for (let f = 0; f < 5; f++) {
          const fa = (f / 5) * Math.PI * 2 + 0.15
          const r = f === 0 ? 0.006 : 0.032
          addSculptedFlower(
            rig,
            new THREE.Vector3(Math.cos(fa) * r * 0.4, 0.002, Math.sin(fa) * r * 0.4),
            new THREE.Vector3(Math.cos(fa) * r, 0.064 + (f % 2) * 0.016, Math.sin(fa) * r),
            'daisy',
            f % 2 === 0 ? blushPetalMat : rosePetalMat,
            0.84,
            f * 1.5
          )
        }
        addDewBeads(rig, 0.052, 0.052, 0.02, 0.072, 9, 717)
        radius = 0.076
        height = 0.148
      }
      isPlant = true
      materialSound = isWhite ? 'ceramic' : 'wood'
    } else if (kind === 'floralPitcher') {
      // NEW HERO ARRANGEMENT: Provençal Duck-Egg Ceramic Pitcher overflowing with Sunflowers, Lavender & Grass!
      const pProf = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.052, 0),
        new THREE.Vector2(0.076, 0.058),
        new THREE.Vector2(0.066, 0.118),
        new THREE.Vector2(0.044, 0.155),
        new THREE.Vector2(0.054, 0.188),
        new THREE.Vector2(0.047, 0.188),
        new THREE.Vector2(0.038, 0.150),
        new THREE.Vector2(0.054, 0.062),
        new THREE.Vector2(0, 0.015),
      ]
      const jg = new THREE.LatheGeometry(pProf, 34)
      const hCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.044, 0.165, 0),
        new THREE.Vector3(0.088, 0.152, 0),
        new THREE.Vector3(0.090, 0.096, 0),
        new THREE.Vector3(0.066, 0.062, 0),
      ])
      const hg = new THREE.TubeGeometry(hCurve, 18, 0.0068, 8, false)
      const nonIdx = [jg.toNonIndexed(), hg.toNonIndexed()]
      const merged = mergeGeometries(nonIdx, false)!
      jg.dispose(); hg.dispose()
      for (const x of nonIdx) x.dispose()
      const rimLine = new THREE.TorusGeometry(0.052, 0.0022, 6, 28)
      rimLine.rotateX(Math.PI / 2)
      rimLine.translate(0, 0.175, 0)
      geos.push(merged, rimLine)
      const pm = new THREE.Mesh(merged, pitcherCeramicMat)
      pm.castShadow = true
      pm.receiveShadow = true
      g.add(pm, new THREE.Mesh(rimLine, whiteCeramicMat))

      const sY = 0.172
      soilMat = addSoilDisc(g, 0.044, sY)
      const rig = getOrCreatePlantRig(id, g, sY, ['#f2b629', '#f7dc84', '#8f6fc4', '#fcf9f0'], 808, false)
      // Lush fountain meadow grass strictly within r <= 0.118!
      addBoundedFountainGrass(rig, highQuality ? 155 : 95, 0.040, 0.040, 0.116, 0.116, 0.075, 0.155, 808)

      // 3 Radiant Golden Sunflowers!
      const sunSpecs: Array<[number, number, number, number]> = [
        [-0.018, 0.014, 0.175, 1.10],
        [0.048, 0.028, 0.145, 0.96],
        [-0.052, -0.018, 0.138, 0.92],
      ]
      sunSpecs.forEach(([fx, fz, fy, sc], idx) => {
        addSculptedFlower(
          rig,
          new THREE.Vector3(fx * 0.25, 0.002, fz * 0.25),
          new THREE.Vector3(fx, fy, fz),
          'sunflower',
          sunflowerPetalMat,
          sc,
          idx * 1.6
        )
      })
      // 5 French Lavender Spikes framing the sunflowers!
      for (let s = 0; s < 5; s++) {
        const sa = (s / 5) * Math.PI * 2 + 0.55
        const r = 0.048 + (s % 2) * 0.022
        addLavenderSpike(
          rig,
          new THREE.Vector3(Math.cos(sa) * 0.015, 0.002, Math.sin(sa) * 0.015),
          new THREE.Vector3(Math.cos(sa) * r, 0.145 + (s % 3) * 0.022, Math.sin(sa) * r),
          s * 1.9
        )
      }
      // 4 Crisp White & Blush Chamomile Daisies!
      const chSpecs: Array<[number, number, number, THREE.Material]> = [
        [0.014, 0.056, 0.108, whitePetalMat],
        [-0.056, 0.036, 0.104, blushPetalMat],
        [0.056, -0.032, 0.112, whitePetalMat],
        [0.002, -0.056, 0.118, blushPetalMat],
      ]
      chSpecs.forEach(([fx, fz, fy, pMat], idx) => {
        addSculptedFlower(
          rig,
          new THREE.Vector3(fx * 0.3, 0.002, fz * 0.3),
          new THREE.Vector3(fx, fy, fz),
          'daisy',
          pMat,
          0.95,
          idx * 1.2 + 0.4
        )
      })
      addDewBeads(rig, 0.088, 0.088, 0.04, 0.16, 16, 818)
      radius = 0.130
      height = 0.375
      isPlant = true
      materialSound = 'ceramic'
    } else if (kind === 'terracottaFlowerBox') {
      // NEW HERO ARRANGEMENT: Footed Terracotta Cottage Planter Box overflowing with Tulips, Daisies & Lush Grass!
      const boxBody = createBevelledBox(0.28, 0.095, 0.138, 0.006)
      boxBody.translate(0, 0.058, 0)
      const boxRim = createBevelledBox(0.30, 0.018, 0.154, 0.004)
      boxRim.translate(0, 0.104, 0)
      const feetParts: THREE.BufferGeometry[] = [boxBody, boxRim]
      for (const fx of [-0.11, 0.11]) {
        for (const fz of [-0.048, 0.048]) {
          const ft = createBevelledBox(0.032, 0.016, 0.028, 0.003)
          ft.translate(fx, 0.008, fz)
          feetParts.push(ft)
        }
      }
      const nonIdx = feetParts.map(toNonIdx)
      const mergedBox = mergeGeometries(nonIdx, false)!
      for (const p of feetParts) p.dispose()
      for (const p of nonIdx) p.dispose()
      geos.push(mergedBox)
      const bm = new THREE.Mesh(mergedBox, terracottaMat)
      bm.castShadow = true
      bm.receiveShadow = true
      g.add(bm)

      const sY = 0.104
      // Rectangular organic soil & mossy bed
      soilMat = new THREE.MeshStandardMaterial({ color: '#5b4331', roughness: 0.95 })
      mats.push(soilMat)
      const soilBox = createBevelledBox(0.258, 0.016, 0.118, 0.006)
      soilBox.translate(0, sY - 0.004, 0)
      const mossPatch = createBevelledBox(0.242, 0.012, 0.102, 0.005)
      mossPatch.translate(0, sY + 0.002, 0)
      geos.push(soilBox, mossPatch)
      g.add(new THREE.Mesh(soilBox, soilMat), new THREE.Mesh(mossPatch, mossMat))

      const rig = getOrCreatePlantRig(id, g, sY, ['#e87862', '#df7288', '#f7dc84', '#fcf9f0'], 909, false)
      // Lush emerald arching meadow grass strictly inside rectangular box halfX=0.155, halfZ=0.084 -> ZERO clipping!
      addBoundedFountainGrass(rig, highQuality ? 185 : 110, 0.118, 0.046, 0.152, 0.082, 0.056, 0.125, 909)

      // 5 Sculpted Silky Cottage Tulips across the planter!
      const tulipSpecs: Array<[number, number, number, THREE.Material, number]> = [
        [-0.092, 0.008, 0.128, coralPetalMat, 1.04],
        [-0.038, -0.014, 0.145, butterPetalMat, 1.08],
        [0.012, 0.018, 0.136, rosePetalMat, 1.06],
        [0.064, -0.012, 0.142, coralPetalMat, 1.02],
        [0.106, 0.010, 0.122, butterPetalMat, 0.96],
      ]
      tulipSpecs.forEach(([fx, fz, fy, pMat, sc], idx) => {
        addSculptedFlower(
          rig,
          new THREE.Vector3(fx * 0.85, 0.002, fz * 0.5),
          new THREE.Vector3(fx, fy, fz),
          'tulip',
          pMat,
          sc,
          idx * 1.1
        )
      })
      // 5 Chamomile & Blush Daisies tucked gracefully in front & between tulips!
      const boxDaisies: Array<[number, number, number, THREE.Material]> = [
        [-0.112, 0.032, 0.088, whitePetalMat],
        [-0.058, 0.034, 0.096, blushPetalMat],
        [-0.006, -0.026, 0.104, whitePetalMat],
        [0.046, 0.036, 0.094, whitePetalMat],
        [0.092, -0.028, 0.092, blushPetalMat],
      ]
      boxDaisies.forEach(([fx, fz, fy, pMat], idx) => {
        addSculptedFlower(
          rig,
          new THREE.Vector3(fx * 0.85, 0.002, fz * 0.5),
          new THREE.Vector3(fx, fy, fz),
          'daisy',
          pMat,
          0.90,
          idx * 1.4
        )
      })
      addDewBeads(rig, 0.125, 0.058, 0.03, 0.13, 16, 919)
      radius = 0.145
      halfX = 0.162
      halfZ = 0.090
      height = 0.275
      isPlant = true
      materialSound = 'ceramic'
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
      // Hollow speckled stoneware utensil crock with carved olivewood spoon, slotted brass spatula & 5-wire balloon whisk!
      const cProf = [
        new THREE.Vector2(0, 0.002),
        new THREE.Vector2(0.041, 0.002),
        new THREE.Vector2(0.044, 0),
        new THREE.Vector2(0.049, 0.026),
        new THREE.Vector2(0.047, 0.112),
        new THREE.Vector2(0.041, 0.112),
        new THREE.Vector2(0.040, 0.012),
        new THREE.Vector2(0, 0.012),
      ]
      const cg = new THREE.LatheGeometry(cProf, 28)
      const rimBand = new THREE.TorusGeometry(0.0465, 0.0022, 6, 28)
      rimBand.rotateX(Math.PI / 2)
      rimBand.translate(0, 0.100, 0)
      const midBand = new THREE.TorusGeometry(0.0472, 0.0014, 6, 28)
      midBand.rotateX(Math.PI / 2)
      midBand.translate(0, 0.088, 0)
      geos.push(cg, rimBand, midBand)
      const m = new THREE.Mesh(cg, creamCrockMat)
      m.castShadow = true
      g.add(m, new THREE.Mesh(rimBand, cobaltRimMat), new THREE.Mesh(midBand, ochreRimMat))

      // 1. Hand-carved concave olivewood spoon leaning left
      const spMesh = new THREE.Mesh(smallSpoonGeo, boardMat)
      spMesh.position.set(-0.006, 0.016, 0.005)
      spMesh.rotation.set(0.06, 0.4, 0.24)
      spMesh.castShadow = true
      g.add(spMesh)

      // 2. Sculpted brass slotted spatula center (bevelled head + 3 real vertical slots!)
      const tnStem = new THREE.CylinderGeometry(0.0028, 0.0038, 0.135, 8)
      tnStem.translate(0.002, 0.082, -0.006)
      const spShape = new THREE.Shape()
      spShape.moveTo(-0.014, 0)
      spShape.lineTo(0.014, 0)
      spShape.quadraticCurveTo(0.016, 0.024, 0.013, 0.044)
      spShape.lineTo(-0.013, 0.044)
      spShape.quadraticCurveTo(-0.016, 0.024, -0.014, 0)
      for (const sx of [-0.007, 0, 0.007]) {
        const slot = new THREE.Path()
        slot.moveTo(sx - 0.0018, 0.009)
        slot.lineTo(sx + 0.0018, 0.009)
        slot.lineTo(sx + 0.0018, 0.035)
        slot.lineTo(sx - 0.0018, 0.035)
        slot.closePath()
        spShape.holes.push(slot)
      }
      const tnHead = new THREE.ExtrudeGeometry(spShape, { depth: 0.0018, bevelEnabled: false })
      tnHead.translate(0.002, 0.146, -0.007)
      geos.push(tnStem, tnHead)
      g.add(new THREE.Mesh(tnStem, brassAccentMat), new THREE.Mesh(tnHead, brassAccentMat))

      // 3. Real 5-wire stainless steel balloon whisk with turned wood handle & brass ferrule leaning right!
      const whiskGrp = new THREE.Group()
      whiskGrp.position.set(0.006, 0.018, 0.005)
      whiskGrp.rotation.set(-0.05, -0.3, -0.22)
      const wkHandle = new THREE.CylinderGeometry(0.0046, 0.0054, 0.105, 10)
      wkHandle.translate(0, 0.052, 0)
      const wkFerrule = new THREE.CylinderGeometry(0.0052, 0.0048, 0.014, 10)
      wkFerrule.translate(0, 0.108, 0)
      geos.push(wkHandle, wkFerrule)
      const wkWires = new THREE.Mesh(whiskHeadGeo, steelMat)
      wkWires.position.y = 0.112
      whiskGrp.add(new THREE.Mesh(wkHandle, boardMat), new THREE.Mesh(wkFerrule, brassAccentMat), wkWires)
      g.add(whiskGrp)

      radius = 0.054
      height = 0.205
    } else if (kind === 'plate') {
      // Realistic turned glazed stoneware dinner plate with foot ring, concave well & hand-painted glaze rim!
      const prof = [
        new THREE.Vector2(0, 0.002),
        new THREE.Vector2(0.056, 0.002),
        new THREE.Vector2(0.059, 0.0),
        new THREE.Vector2(0.064, 0.0),
        new THREE.Vector2(0.066, 0.004),
        new THREE.Vector2(0.095, 0.015),
        new THREE.Vector2(0.098, 0.0185),
        new THREE.Vector2(0.094, 0.0195),
        new THREE.Vector2(0.062, 0.0085),
        new THREE.Vector2(0, 0.0075),
      ]
      const pg = new THREE.LatheGeometry(prof, 32)
      const rimLine = new THREE.TorusGeometry(0.0955, 0.0014, 6, 32)
      rimLine.rotateX(Math.PI / 2)
      rimLine.translate(0, 0.0188, 0)
      const innerLine = new THREE.TorusGeometry(0.064, 0.0010, 6, 28)
      innerLine.rotateX(Math.PI / 2)
      innerLine.translate(0, 0.0088, 0)
      geos.push(pg, rimLine, innerLine)
      const m = new THREE.Mesh(pg, whiteCeramicMat)
      m.castShadow = true
      m.receiveShadow = true
      const accent = id.charCodeAt(id.length - 1) % 2 === 0 ? cobaltRimMat : ochreRimMat
      g.add(m, new THREE.Mesh(rimLine, accent), new THREE.Mesh(innerLine, sageStripeMat))
      radius = 0.098
      height = 0.020
      flatTopY = 0.015
    } else if (kind === 'bowl' || kind === 'mixingBowl') {
      const sc = kind === 'mixingBowl' ? 1.35 : 1.0
      // Double-walled stoneware bowl with recessed foot ring, rounded belly & glazed lip accent
      const prof = [
        new THREE.Vector2(0, 0.002 * sc),
        new THREE.Vector2(0.032 * sc, 0.002 * sc),
        new THREE.Vector2(0.036 * sc, 0),
        new THREE.Vector2(0.041 * sc, 0),
        new THREE.Vector2(0.069 * sc, 0.030 * sc),
        new THREE.Vector2(0.075 * sc, 0.056 * sc),
        new THREE.Vector2(0.072 * sc, 0.059 * sc),
        new THREE.Vector2(0.067 * sc, 0.056 * sc),
        new THREE.Vector2(0.060 * sc, 0.026 * sc),
        new THREE.Vector2(0.032 * sc, 0.009 * sc),
        new THREE.Vector2(0, 0.009 * sc),
      ]
      const bg = new THREE.LatheGeometry(prof, 30)
      const rimBead = new THREE.TorusGeometry(0.073 * sc, 0.0018 * sc, 6, 30)
      rimBead.rotateX(Math.PI / 2)
      rimBead.translate(0, 0.0575 * sc, 0)
      geos.push(bg, rimBead)
      const mat = kind === 'mixingBowl' ? enamelMintMat : whiteCeramicMat
      const m = new THREE.Mesh(bg, mat)
      m.castShadow = true
      g.add(m, new THREE.Mesh(rimBead, kind === 'mixingBowl' ? ochreRimMat : cobaltRimMat))
      waterMinY = 0.014 * sc
      waterMaxY = 0.050 * sc
      waterMesh = addInternalWater(g, 0.058 * sc, waterMinY)
      fillable = true
      radius = 0.075 * sc
      height = 0.060 * sc
      flatTopY = 0.024 * sc
    } else if (kind === 'mug') {
      // REAL HOLLOW footed stoneware cottage mug with recessed interior cavity, twin glaze bands & ear handle!
      const mProf = [
        new THREE.Vector2(0, 0.0015),
        new THREE.Vector2(0.031, 0.0015),
        new THREE.Vector2(0.034, 0),
        new THREE.Vector2(0.037, 0.014),
        new THREE.Vector2(0.040, 0.084),
        new THREE.Vector2(0.038, 0.089),
        new THREE.Vector2(0.0345, 0.089),
        new THREE.Vector2(0.033, 0.082),
        new THREE.Vector2(0.031, 0.011),
        new THREE.Vector2(0, 0.011),
      ]
      const mg = new THREE.LatheGeometry(mProf, 28)
      const hCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.038, 0.070, 0),
        new THREE.Vector3(0.057, 0.065, 0),
        new THREE.Vector3(0.059, 0.042, 0),
        new THREE.Vector3(0.037, 0.023, 0),
      ])
      const hC = new THREE.TubeGeometry(hCurve, 16, 0.0046, 8, false)
      const nonIdx = [toNonIdx(mg), toNonIdx(hC)]
      const merged = mergeGeometries(nonIdx, false)!
      mg.dispose()
      hC.dispose()
      for (const x of nonIdx) x.dispose()
      const rimStripe = new THREE.TorusGeometry(0.0392, 0.0015, 6, 28)
      rimStripe.rotateX(Math.PI / 2)
      rimStripe.translate(0, 0.084, 0)
      const midStripe = new THREE.TorusGeometry(0.0394, 0.0012, 6, 28)
      midStripe.rotateX(Math.PI / 2)
      midStripe.translate(0, 0.074, 0)
      geos.push(merged, rimStripe, midStripe)
      const m = new THREE.Mesh(merged, whiteCeramicMat)
      m.castShadow = true
      g.add(m, new THREE.Mesh(rimStripe, cobaltRimMat), new THREE.Mesh(midStripe, ochreRimMat))
      waterMinY = 0.014
      waterMaxY = 0.081
      waterMesh = addInternalWater(g, 0.032, waterMinY)
      fillable = true
      radius = 0.048
      height = 0.090
    } else if (kind === 'teaTin') {
      const tg = createBevelledBox(0.075, 0.11, 0.075, 0.003)
      tg.translate(0, 0.055, 0)
      const lidRim = createBevelledBox(0.079, 0.016, 0.079, 0.0025)
      lidRim.translate(0, 0.106, 0)
      const lidKnob = new THREE.SphereGeometry(0.008, 10, 8)
      lidKnob.translate(0, 0.120, 0)
      geos.push(tg, lidRim, lidKnob)
      const m = new THREE.Mesh(tg, enamelRoseMat)
      m.castShadow = true
      g.add(m, new THREE.Mesh(lidRim, creamEnamelMat), new THREE.Mesh(lidKnob, brassAccentMat))
      radius = 0.05
      height = 0.126
      flatTopY = 0.114
      materialSound = 'metal'
    } else if (kind === 'cookingPot') {
      // TRUE HOLLOW French Enamel Dutch Oven / Stockpot (open cooking rim so water, bubbles & steam show inside!)
      const extProf = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.078, 0),
        new THREE.Vector2(0.088, 0.014),
        new THREE.Vector2(0.092, 0.098),
        new THREE.Vector2(0.096, 0.106),
        new THREE.Vector2(0.090, 0.108),
      ]
      const intProf = [
        new THREE.Vector2(0.090, 0.108),
        new THREE.Vector2(0.084, 0.098),
        new THREE.Vector2(0.080, 0.014),
        new THREE.Vector2(0.072, 0.008),
        new THREE.Vector2(0, 0.008),
      ]
      const extG = new THREE.LatheGeometry(extProf, 32)
      const intG = new THREE.LatheGeometry(intProf, 28)
      const rimRing = new THREE.TorusGeometry(0.092, 0.0038, 8, 32)
      rimRing.rotateX(Math.PI / 2)
      rimRing.translate(0, 0.106, 0)
      const handleL = new THREE.TorusGeometry(0.020, 0.0044, 8, 16, Math.PI)
      handleL.rotateZ(Math.PI / 2)
      handleL.translate(-0.092, 0.084, 0)
      const handleR = new THREE.TorusGeometry(0.020, 0.0044, 8, 16, Math.PI)
      handleR.rotateZ(-Math.PI / 2)
      handleR.translate(0.092, 0.084, 0)
      const handlesMerged = mergeGeometries([toNonIdx(handleL), toNonIdx(handleR)], false)!
      handleL.dispose(); handleR.dispose()
      geos.push(extG, intG, rimRing, handlesMerged)
      const extM = new THREE.Mesh(extG, enamelMintMat)
      extM.castShadow = true
      extM.receiveShadow = true
      g.add(extM, new THREE.Mesh(intG, creamEnamelMat), new THREE.Mesh(rimRing, darkIronMat), new THREE.Mesh(handlesMerged, brassAccentMat))
      waterMinY = 0.014
      waterMaxY = 0.094
      waterMesh = addInternalWater(g, 0.081, waterMinY)
      fillable = true
      radius = 0.102
      halfX = 0.114
      halfZ = 0.098
      height = 0.112
      materialSound = 'metal'
    } else if (kind === 'copperSaucepan') {
      // GLEAMING HAMMERED COPPER SAUCEPAN with tin-lined interior, brass rivets & long riveted handle!
      const extProf = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.072, 0),
        new THREE.Vector2(0.082, 0.012),
        new THREE.Vector2(0.085, 0.082),
        new THREE.Vector2(0.090, 0.089),
        new THREE.Vector2(0.084, 0.091),
      ]
      const intProf = [
        new THREE.Vector2(0.084, 0.091),
        new THREE.Vector2(0.078, 0.082),
        new THREE.Vector2(0.075, 0.013),
        new THREE.Vector2(0.068, 0.008),
        new THREE.Vector2(0, 0.008),
      ]
      const extG = new THREE.LatheGeometry(extProf, 32)
      const intG = new THREE.LatheGeometry(intProf, 28)
      const hCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.072, 0.084),
        new THREE.Vector3(0, 0.082, 0.145),
        new THREE.Vector3(0, 0.094, 0.205),
      ])
      const hTube = new THREE.TubeGeometry(hCurve, 14, 0.0062, 8, false)
      const hLoop = new THREE.TorusGeometry(0.010, 0.0028, 6, 14)
      hLoop.rotateX(Math.PI * 0.44)
      hLoop.translate(0, 0.096, 0.214)
      const hPlate = createBevelledBox(0.028, 0.020, 0.008, 0.002)
      hPlate.translate(0, 0.072, 0.086)
      const hMerged = mergeGeometries([toNonIdx(hTube), toNonIdx(hLoop), toNonIdx(hPlate)], false)!
      hTube.dispose(); hLoop.dispose(); hPlate.dispose()
      geos.push(extG, intG, hMerged)
      const extM = new THREE.Mesh(extG, hammeredCopperMat)
      extM.castShadow = true
      extM.receiveShadow = true
      g.add(extM, new THREE.Mesh(intG, tinLiningMat), new THREE.Mesh(hMerged, brassAccentMat))
      waterMinY = 0.014
      waterMaxY = 0.078
      waterMesh = addInternalWater(g, 0.075, waterMinY)
      fillable = true
      radius = 0.092
      halfX = 0.092
      halfZ = 0.165
      height = 0.096
      materialSound = 'metal'
    } else if (kind === 'fryingPan') {
      // Hollow seasoned cast-iron skillet with helper tab, pouring rim, brass rivets & fillable shallow simmer bed!
      const pProf = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.082, 0),
        new THREE.Vector2(0.098, 0.036),
        new THREE.Vector2(0.093, 0.038),
        new THREE.Vector2(0.078, 0.008),
        new THREE.Vector2(0, 0.008),
      ]
      const pan = new THREE.LatheGeometry(pProf, 30)
      const handle = createBevelledBox(0.018, 0.009, 0.118, 0.0025)
      handle.translate(0, 0.032, 0.148)
      const helper = new THREE.TorusGeometry(0.016, 0.0042, 6, 14, Math.PI)
      helper.rotateX(Math.PI / 2)
      helper.rotateZ(Math.PI)
      helper.translate(0, 0.032, -0.096)
      const nonIdx = [toNonIdx(pan), toNonIdx(handle), toNonIdx(helper)]
      const merged = mergeGeometries(nonIdx, false)!
      pan.dispose()
      handle.dispose()
      helper.dispose()
      for (const x of nonIdx) x.dispose()
      const riv = new THREE.CylinderGeometry(0.004, 0.004, 0.004, 8)
      riv.translate(0, 0.037, 0.104)
      geos.push(merged, riv)
      const m = new THREE.Mesh(merged, darkIronMat)
      m.castShadow = true
      g.add(m, new THREE.Mesh(riv, brassAccentMat))
      waterMinY = 0.011
      waterMaxY = 0.031
      waterMesh = addInternalWater(g, 0.080, waterMinY)
      fillable = true
      radius = 0.102
      halfX = 0.100
      halfZ = 0.158
      height = 0.042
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
        // Sculpted hand-carved olivewood spoon resting flat with hollow concave bowl facing upward!
        const spM = new THREE.Mesh(carvedSpoonGeo, boardMat)
        spM.rotation.set(Math.PI / 2, 0, -Math.PI / 2)
        spM.position.set(-0.105, 0.013, 0)
        spM.castShadow = true
        spM.receiveShadow = true
        g.add(spM)
        radius = 0.062
        halfX = 0.112
        halfZ = 0.022
        height = 0.022
      }
      materialSound = 'wood'
    } else if (kind === 'cutleryTray') {
      // Real 4-compartment wooden cutlery tray with recessed walls & forged stainless forks, knives & spoons!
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
      const nonIdx = parts.map(toNonIdx)
      const merged = mergeGeometries(nonIdx, false)!
      for (const p of parts) p.dispose()
      for (const p of nonIdx) p.dispose()
      geos.push(merged)
      g.add(new THREE.Mesh(merged, boardMat))

      const cutleryParts: THREE.BufferGeometry[] = []
      // Left bay: 2 sculpted teaspoons (tapered handle + oval concave spoon bowl!)
      for (const ox of [-0.013, 0.013]) {
        const sh = createBevelledBox(0.006, 0.0025, 0.135, 0.0008)
        sh.translate(-0.078 + ox, 0.012, -0.022)
        const sb = new THREE.SphereGeometry(0.011, 10, 7, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5)
        sb.scale(0.85, 0.42, 1.45)
        sb.translate(-0.078 + ox, 0.014, 0.062)
        cutleryParts.push(sh, sb)
      }
      // Center bay: 2 sculpted dinner forks (handle + shoulder + 3 prongs!)
      for (const ox of [-0.013, 0.013]) {
        const fh = createBevelledBox(0.0065, 0.0025, 0.13, 0.0008)
        fh.translate(ox, 0.012, -0.025)
        const fsh = createBevelledBox(0.016, 0.0025, 0.016, 0.0008)
        fsh.translate(ox, 0.012, 0.044)
        cutleryParts.push(fh, fsh)
        for (const px of [-0.0055, 0, 0.0055]) {
          const prong = createBevelledBox(0.0022, 0.002, 0.036, 0.0004)
          prong.translate(ox + px, 0.012, 0.068)
          cutleryParts.push(prong)
        }
      }
      // Right bay: 2 sculpted table knives (rounded bolster handle + tapered flat blade!)
      for (const ox of [-0.013, 0.013]) {
        const kh = createBevelledBox(0.0085, 0.005, 0.095, 0.0015)
        kh.translate(0.078 + ox, 0.013, -0.044)
        const kb = createBevelledBox(0.012, 0.0018, 0.098, 0.0005)
        kb.translate(0.078 + ox, 0.012, 0.048)
        cutleryParts.push(kh, kb)
      }
      const cNI = cutleryParts.map(toNonIdx)
      const mergedCutlery = mergeGeometries(cNI, false)!
      for (const p of cutleryParts) p.dispose()
      for (const p of cNI) p.dispose()
      geos.push(mergedCutlery)
      g.add(new THREE.Mesh(mergedCutlery, steelMat))

      radius = 0.13
      halfX = 0.122
      halfZ = 0.152
      height = 0.030
      materialSound = 'metal'
    } else if (kind === 'littleDish') {
      // Artisanal hand-painted Provençal little dipping dish / butter saucer (fluted rim, stoneware speckle & glaze rings!)
      const dProf = [
        new THREE.Vector2(0, 0.0015),
        new THREE.Vector2(0.028, 0.0015),
        new THREE.Vector2(0.031, 0),
        new THREE.Vector2(0.035, 0),
        new THREE.Vector2(0.056, 0.018),
        new THREE.Vector2(0.060, 0.024),
        new THREE.Vector2(0.056, 0.025),
        new THREE.Vector2(0.050, 0.017),
        new THREE.Vector2(0.028, 0.007),
        new THREE.Vector2(0, 0.007),
      ]
      const dg = new THREE.LatheGeometry(dProf, 30)
      const dPos = dg.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < dPos.count; i++) {
        const x = dPos.getX(i)
        const y = dPos.getY(i)
        const z = dPos.getZ(i)
        if (y > 0.012) {
          const ang = Math.atan2(z, x)
          const scallop = 1 + Math.sin(ang * 12) * 0.032
          dPos.setXYZ(i, x * scallop, y + Math.sin(ang * 12) * 0.0012, z * scallop)
        }
      }
      dg.computeVertexNormals()
      const rimCol = id.includes('2') ? ochreRimMat : id.includes('3') ? sageStripeMat : cobaltRimMat
      const rimRing = new THREE.TorusGeometry(0.057, 0.0013, 6, 30)
      rimRing.rotateX(Math.PI / 2)
      rimRing.translate(0, 0.0245, 0)
      const innerDot = new THREE.CircleGeometry(0.012, 16)
      innerDot.rotateX(-Math.PI / 2)
      innerDot.translate(0, 0.0076, 0)
      geos.push(dg, rimRing, innerDot)
      const dm = new THREE.Mesh(dg, whiteCeramicMat)
      dm.castShadow = true
      dm.receiveShadow = true
      g.add(dm, new THREE.Mesh(rimRing, rimCol), new THREE.Mesh(innerDot, rimCol))
      waterMinY = 0.009
      waterMaxY = 0.021
      waterMesh = addInternalWater(g, 0.044, waterMinY)
      fillable = true
      radius = 0.062
      height = 0.026
      flatTopY = 0.018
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
      waterTempC: 20,
      boilIntensity: 0,
      waterMesh,
      waterMinY,
      waterMaxY,
      isPlant,
      isWiper,
      wetSoil: 0,
      bloomLevel: 0.62,
      soilMat,
      isTray,
      materialSound,
      zoneId,
      defaultPos: pos.clone(),
      defaultRotY: rotY,
      defaultZoneId: zoneId,
    }
  }

  // --- PLACE ALL PHOTO & SPEC ITEMS IN EXACT POSITIONS (Generous zero-overlap clearances across full room!) ---
  const items: KitchenPropItem[] = []
  const topY = upperBounds.maxY + 0.018
  const shelfBotY = upperBounds.minY + 0.018
  const shelf1Y = upperBounds.shelfYs[0] + 0.008
  const shelf2Y = upperBounds.shelfYs[1] + 0.008
  const counterY = 0.81

  const add = (kind: string, id: string, label: string, zoneId: string, x: number, y: number, z: number, rotY = 0) => {
    items.push(buildProp(kind, id, label, zoneId, new THREE.Vector3(x, y, z), rotY))
  }

  // 1. ON TOP OF UPPER CABINET (Left to Right: upgraded sea-glass botanical grass bottle, tureen, pots!)
  add('ribbedFernPot', 'top-fern-pot', 'Sea-Glass Botanical Grass Bottle', 'cabinetTop', -0.49, topY, 0.16)
  add('whiteTureen', 'top-tureen', 'White Lidded Tureen', 'cabinetTop', -0.27, topY, 0.16)
  add('terracottaTrailing', 'top-terra-vine', 'Jasmine Vine Pot', 'cabinetTop', 0.00, topY, 0.16)
  add('lemonCeramic', 'top-lemon', 'Yellow Ceramic Lemon', 'cabinetTop', 0.25, topY, 0.18, 0.25)
  add('terracottaWoody', 'top-terra-woody', 'Blossom Branch Pot', 'cabinetTop', 0.45, topY, 0.16)

  // 2. WALL-TO-WALL STONE COUNTER + COOKING STATION (Stove at x=-1.86; Left burner x=-2.005, Right x=-1.715)
  const stoveGrateY = 0.838
  // Ready-to-cook Hammered Copper Saucepan perched on the left gas burner (65% full of fresh water!)
  const starterPot = buildProp('copperSaucepan', 'stove-copper-pan', 'Hammered Copper Saucepan', 'stoveLeft', new THREE.Vector3(-2.005, stoveGrateY, 0.305), 0.35)
  starterPot.fillLevel = 0.65
  if (starterPot.waterMesh && starterPot.waterMinY !== undefined && starterPot.waterMaxY !== undefined) {
    starterPot.waterMesh.visible = true
    starterPot.waterMesh.position.y = THREE.MathUtils.lerp(starterPot.waterMinY, starterPot.waterMaxY, starterPot.fillLevel)
  }
  items.push(starterPot)
  // Enamel Dutch Oven resting beside the stove on the counter (ready to fill at sink or move onto right burner!)
  add('cookingPot', 'counter-enamel-pot', 'French Enamel Stockpot', 'counter', -1.42, counterY, 0.28)
  add('floralPitcher', 'counter-sunflower-vase', 'Sunflower & Lavender Vase', 'counter', -1.04, counterY, 0.27, 0.18)
  add('cuttingBoard', 'counter-board', 'Wooden Cutting Board', 'counter', -0.43, counterY, 0.052, 0.02)
  add('woodenTray', 'counter-tray', 'Carved Wooden Tray', 'counter', -0.40, counterY, 0.28)
  add('herbBowl', 'tray-herb-bowl', 'Herb & Star-Blossom Bowl', 'tray', -0.52, counterY + 0.014, 0.28)
  add('copperJug', 'tray-copper-jug', 'Copper Glazed Jug', 'tray', -0.27, counterY + 0.014, 0.27, -0.3)
  add('whiteGrassPot', 'counter-white-pot', 'Meadow Daisy & Grass Pot', 'counter', -0.02, counterY, 0.24)
  add('ropeGrassPot', 'counter-rope-pot', 'Lavender & Wildflower Pot', 'counter', 0.88, counterY, 0.26)
  add('terracottaFlowerBox', 'counter-tulip-box', 'Tulip & Meadow Planter', 'counter', 1.48, counterY, 0.27, -0.08)
  // Realistic stoneware bowl, scalloped little dishes & carved tasting spoon near stove & right counter!
  add('woodenSpoon', 'counter-stove-spoon', 'Carved Olivewood Spoon', 'counter', -1.52, counterY, 0.44, 0.42)
  add('littleDish', 'counter-dish-1', 'Scalloped Cobalt Dish', 'counter', -1.24, counterY, 0.43)
  add('littleDish', 'counter-dish-2', 'Ochre Dipping Saucer', 'counter', 1.82, counterY, 0.38)
  add('littleDish', 'counter-dish-3', 'Sage Olive Dish', 'counter', 1.98, counterY, 0.42)
  add('mixingBowl', 'counter-right-bowl', 'Mint Ceramic Mixing Bowl', 'counter', 2.04, counterY, 0.25)

  // 2B. FLOATING WALL SHELVES & LOWER CONSOLE POT RACKS (richly stocked cottage pantry & cookware!)
  const wallShelfY = 1.494
  const lowerShelfY = 0.253
  add('spiceJar', 'lws-spice-1', 'Thyme Spice Jar', 'leftWallShelf', -2.20, wallShelfY, 0.12)
  add('spiceJar', 'lws-spice-2', 'Saffron Spice Jar', 'leftWallShelf', -2.06, wallShelfY, 0.12)
  add('glassJar', 'lws-jar-1', 'Sea Salt Apothecary Jar', 'leftWallShelf', -1.89, wallShelfY, 0.12)
  add('teaTin', 'lws-tin-1', 'Rose Tea Tin', 'leftWallShelf', -1.73, wallShelfY, 0.12)

  add('plate', 'rws-plate-1', 'Stoneware Plate 1', 'rightWallShelf', 1.84, wallShelfY, 0.13)
  add('plate', 'rws-plate-2', 'Stoneware Plate 2', 'rightWallShelf', 1.84, wallShelfY + 0.015, 0.13)
  add('bowl', 'rws-bowl-1', 'Glazed Soup Bowl', 'rightWallShelf', 2.08, wallShelfY, 0.13)
  add('mug', 'rws-mug-1', 'Provençal Striped Mug', 'rightWallShelf', 2.25, wallShelfY, 0.13, -0.4)

  // Lower oak pot-rack shelves stocked with realistic cookware & servingware
  add('fryingPan', 'lls-skillet', 'Seasoned Cast-Iron Skillet', 'leftLowerShelf', -1.96, lowerShelfY, 0.30, 0.25)
  add('mixingBowl', 'lls-bowl', 'Large Mint Mixing Bowl', 'leftLowerShelf', -1.45, lowerShelfY, 0.28)
  add('whiteJug', 'lls-jug', 'Stoneware Milk Pitcher', 'leftLowerShelf', -1.06, lowerShelfY, 0.28, 0.3)

  add('cookingPot', 'rls-pot', 'Reserve Enamel Casserole', 'rightLowerShelf', 1.14, lowerShelfY, 0.28)
  add('plate', 'rls-plate-1', 'Platter Dish 1', 'rightLowerShelf', 1.56, lowerShelfY, 0.28)
  add('plate', 'rls-plate-2', 'Platter Dish 2', 'rightLowerShelf', 1.56, lowerShelfY + 0.015, 0.28)
  add('plate', 'rls-plate-3', 'Platter Dish 3', 'rightLowerShelf', 1.56, lowerShelfY + 0.030, 0.28)
  add('glassJar', 'rls-jar-1', 'Pasta Storage Jar', 'rightLowerShelf', 1.98, lowerShelfY, 0.28)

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

  // Scratch matrices & vectors for zero-allocation spring physics, live blooming & drifting petals!
  const tmpM = new THREE.Matrix4()
  const rotM = new THREE.Matrix4()
  const tmpWorld = new THREE.Vector3()

  const syncPlantState = (item: KitchenPropItem) => {
    const rig = plantRigs.get(item.id)
    if (!rig) return
    item.bloomLevel = THREE.MathUtils.clamp(0.62 + item.wetSoil * 0.38, 0.45, 1.0)
    rig.bloomTarget = item.bloomLevel
    rig.bloomCurrent = item.bloomLevel
    if (rig.dewGroup) rig.dewGroup.visible = item.wetSoil > 0.15
  }

  const triggerPlantInteract = (item: KitchenPropItem, worldPoint?: THREE.Vector3): boolean => {
    const rig = plantRigs.get(item.id)
    if (!rig) return false
    item.group.getWorldPosition(tmpWorld)
    const dirX = worldPoint ? THREE.MathUtils.clamp((tmpWorld.x - worldPoint.x) * 24, -1.6, 1.6) : (Math.random() - 0.5) * 1.4
    const dirZ = worldPoint ? THREE.MathUtils.clamp((tmpWorld.z - worldPoint.z) * 24, -1.6, 1.6) : 1.1
    rig.velZ += dirX * 1.55 + (Math.random() - 0.5) * 0.9
    rig.velX += dirZ * 1.55 + 0.65
    rig.pulseTimer = 1.0
    // Clicking gently coaxes blooms a bit fuller (up to 1.0) and releases floating petals!
    item.bloomLevel = Math.min(1.0, Math.max(item.bloomLevel, rig.bloomTarget) + 0.12)
    rig.bloomTarget = item.bloomLevel
    const burstPos = tmpWorld.clone()
    burstPos.y += item.height * 0.78
    spawnPetalBurst(burstPos, rig.petalPalette, 12, 1.0)
    return true
  }

  const waterPlant = (item: KitchenPropItem, amount: number) => {
    const rig = plantRigs.get(item.id)
    if (!rig) return
    item.wetSoil = Math.min(1.0, item.wetSoil + amount)
    if (item.soilMat) {
      item.soilMat.color.setRGB(
        THREE.MathUtils.lerp(0.357, 0.145, item.wetSoil),
        THREE.MathUtils.lerp(0.263, 0.100, item.wetSoil),
        THREE.MathUtils.lerp(0.192, 0.065, item.wetSoil)
      )
    }
    item.bloomLevel = Math.min(1.0, 0.62 + item.wetSoil * 0.38)
    rig.bloomTarget = item.bloomLevel
    rig.pulseTimer = 1.15
    rig.velX += 0.95
    rig.velZ += (Math.random() - 0.5) * 1.1
    if (rig.dewGroup) rig.dewGroup.visible = item.wetSoil > 0.12
    item.group.getWorldPosition(tmpWorld)
    tmpWorld.y += item.height * 0.80
    spawnPetalBurst(tmpWorld, [...rig.petalPalette, '#d8f4ff'], 14, 1.25)
  }

  const disturbPlantsNear = (worldPos: THREE.Vector3, radius: number, vx = 0, vz = 0) => {
    for (const it of items) {
      if (!it.isPlant || it.removed) continue
      const rig = plantRigs.get(it.id)
      if (!rig) continue
      it.group.getWorldPosition(tmpWorld)
      const dx = tmpWorld.x - worldPos.x
      const dz = tmpWorld.z - worldPos.z
      const dist = Math.hypot(dx, dz)
      const reach = it.radius + radius + 0.05
      if (dist < reach && Math.abs(tmpWorld.y - worldPos.y) < it.height + 0.22) {
        const strength = (1 - dist / reach) * 0.45
        rig.velZ += (vx * 0.35 + (dx / Math.max(0.02, dist)) * 0.65) * strength
        rig.velX += (vz * 0.35 + (dz / Math.max(0.02, dist)) * 0.65) * strength
      }
    }
  }

  return {
    items,
    effectsGroup,
    createExtraItem: (kind, id) => {
      const labelMap: Record<string, string> = {
        plate: 'Glazed Stoneware Plate',
        littleDish: 'Scalloped Dipping Dish',
        mug: 'Striped Ceramic Mug',
        copperSaucepan: 'Hammered Copper Saucepan',
        cookingPot: 'French Enamel Stockpot',
        fryingPan: 'Cast-Iron Skillet',
        glassJar: 'Apothecary Dry Jar',
        lemonCeramic: 'Ceramic Lemon',
        whiteGrassPot: 'Meadow Daisy & Grass Pot',
        floralPitcher: 'Sunflower & Lavender Vase',
        terracottaFlowerBox: 'Tulip & Meadow Planter',
        woodenSpoon: 'Wooden Spoon',
      }
      const item = buildProp(kind, id, labelMap[kind] ?? kind, 'counter', new THREE.Vector3(-0.08, counterY, 0.36))
      items.push(item)
      return item
    },
    triggerPlantInteract,
    waterPlant,
    disturbPlantsNear,
    syncPlantState,
    updatePlants: (time, dt, upperOpenFactor) => {
      const safeDt = Math.min(0.05, Math.max(0.001, dt))
      const springK = 34.0
      const damp = 6.2

      for (const rig of plantRigs.values()) {
        // Damped harmonic spring physics for tactile rustle & bounce-back!
        const ax = -springK * rig.swayX - damp * rig.velX
        const az = -springK * rig.swayZ - damp * rig.velZ
        rig.velX += ax * safeDt
        rig.velZ += az * safeDt
        rig.swayX = THREE.MathUtils.clamp(rig.swayX + rig.velX * safeDt, -0.32, 0.32)
        rig.swayZ = THREE.MathUtils.clamp(rig.swayZ + rig.velZ * safeDt, -0.32, 0.32)

        // Smooth live bloom unfurling + joy bounce pulse when clicked or watered!
        rig.bloomCurrent += (rig.bloomTarget - rig.bloomCurrent) * Math.min(1, safeDt * 3.2)
        if (rig.pulseTimer > 0) rig.pulseTimer = Math.max(0, rig.pulseTimer - safeDt * 1.4)
        const pulse = Math.sin(rig.pulseTimer * Math.PI) * 0.10

        const breezeX = Math.sin(time * 1.45 + rig.phase) * 0.022
        const breezeZ = Math.cos(time * 1.15 + rig.phase * 1.3) * 0.018
        rig.foliageRoot.rotation.x = breezeX + rig.swayX
        rig.foliageRoot.rotation.z = breezeZ - rig.swayZ
        const perkY = 0.90 + rig.bloomCurrent * 0.16 + pulse * 0.55
        rig.foliageRoot.scale.set(0.95 + rig.bloomCurrent * 0.08, perkY, 0.95 + rig.bloomCurrent * 0.08)

        // Animate every individual flower head unfurling & bobbing delicately!
        for (const fh of rig.flowerHeads) {
          const bloomScale = (0.76 + rig.bloomCurrent * 0.34) + pulse
          fh.group.scale.setScalar(fh.baseScale * bloomScale)
          fh.group.position.y = fh.baseY + (rig.bloomCurrent - 0.62) * 0.018 + pulse * 0.012
          const openDelta = fh.isTulip
            ? (rig.bloomCurrent - 0.55) * 0.42 + pulse * 0.35
            : (rig.bloomCurrent - 0.55) * 0.34 + pulse * 0.25
          for (let p = 0; p < fh.petals.length; p++) {
            const pm = fh.petals[p]
            pm.rotation.x = fh.basePitch + openDelta + Math.sin(time * 2.2 + fh.phase + p * 0.6) * 0.025
          }
        }

        // Hanging upper-cabinet fronds gently yield upward when upper doors open!
        if (rig.yieldsForDoors && rig.trailingInst && rig.trailingBaseMatrices) {
          const lift = -upperOpenFactor * 0.34
          rotM.makeRotationX(lift)
          for (let i = 0; i < rig.trailingBaseMatrices.length; i++) {
            tmpM.copy(rig.trailingBaseMatrices[i]).multiply(rotM)
            rig.trailingInst.setMatrixAt(i, tmpM)
          }
          rig.trailingInst.instanceMatrix.needsUpdate = true
        }
      }

      // Animate world-space 3D floating petals & sunlit pollen motes!
      let anyPetal = false
      for (let i = 0; i < PETAL_POOL_SIZE; i++) {
        const p = floatingPetals[i]
        if (!p.active) {
          petalDummy.position.set(0, -10, 0)
          petalDummy.scale.setScalar(0.0001)
          petalDummy.updateMatrix()
          petalInst.setMatrixAt(i, petalDummy.matrix)
          continue
        }
        p.life += safeDt
        if (p.life >= p.maxLife) {
          p.active = false
          petalDummy.position.set(0, -10, 0)
          petalDummy.scale.setScalar(0.0001)
          petalDummy.updateMatrix()
          petalInst.setMatrixAt(i, petalDummy.matrix)
          continue
        }
        anyPetal = true
        const u = p.life / p.maxLife
        // Gentle buoyant cottage draft + flutter swirl
        p.vx += Math.sin(time * 2.6 + p.phase) * 0.08 * safeDt
        p.vz += Math.cos(time * 2.1 + p.phase) * 0.06 * safeDt
        p.vy = THREE.MathUtils.lerp(p.vy, -0.055, safeDt * 1.45)
        p.x += p.vx * safeDt
        p.y += p.vy * safeDt
        p.z += p.vz * safeDt
        p.rx += p.vrx * safeDt
        p.ry += p.vry * safeDt
        p.rz += p.vrz * safeDt
        const fade = u < 0.12 ? u / 0.12 : u > 0.72 ? Math.max(0, (1 - u) / 0.28) : 1
        petalDummy.position.set(p.x, p.y, p.z)
        petalDummy.rotation.set(p.rx, p.ry, p.rz)
        petalDummy.scale.setScalar(Math.max(0.0001, p.scale * fade))
        petalDummy.updateMatrix()
        petalInst.setMatrixAt(i, petalDummy.matrix)
      }
      petalInst.visible = anyPetal
      if (anyPetal) petalInst.instanceMatrix.needsUpdate = true
    },
    dispose: () => {
      stonewareTex.dispose()
      for (const g of geos) g.dispose()
      for (const m of mats) m.dispose()
    },
  }
}
