import * as THREE from 'three'
import type { ShadeTextureBundle } from '../textures/embroidery'
import type { LaceTextureBundle } from '../textures/lace'
import type { MarbleTextureBundle } from '../textures/marble'
import type { PatinaTextureBundle } from '../textures/patina'
import type { RoomTextureBundle } from '../textures/wood'

export interface LampMaterialSuite {
  silk: THREE.MeshPhysicalMaterial
  wireFrame: THREE.MeshStandardMaterial
  silverTrim: THREE.MeshStandardMaterial
  silverCord: THREE.MeshStandardMaterial
  lace: THREE.MeshStandardMaterial
  seedBead: THREE.MeshPhysicalMaterial
  facetedBead: THREE.MeshPhysicalMaterial
  teardrop: THREE.MeshPhysicalMaterial
  beadThread: THREE.MeshStandardMaterial
  bronze: THREE.MeshStandardMaterial
  marble: THREE.MeshPhysicalMaterial
  finialGlass: THREE.MeshPhysicalMaterial
  finialSilver: THREE.MeshStandardMaterial
  bulbGlass: THREE.MeshPhysicalMaterial
  filament: THREE.MeshStandardMaterial
  pullChain: THREE.MeshStandardMaterial
  tassel: THREE.MeshPhysicalMaterial
  powerCord: THREE.MeshStandardMaterial
  tableWood: THREE.MeshStandardMaterial
  wallPlaster: THREE.MeshStandardMaterial
  setQuality: (high: boolean) => void
  dispose: () => void
}

export function createSilkMaterial(tex: ShadeTextureBundle): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map: tex.colorMap,
    normalMap: tex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: tex.roughnessMap,
    roughness: 1.0, // Driven by roughnessMap (0.70 bare silk, 0.40 embroidery, 0.28 silver thread)
    metalness: 0.04,
    sheen: 1.0,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#f2d6be'),
    emissive: new THREE.Color('#ffbe78'),
    emissiveMap: tex.emissiveMap,
    emissiveIntensity: 1.4,
    side: THREE.DoubleSide,
  })
}

export function createSilverTrimMaterial(patina: PatinaTextureBundle): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: patina.braidColorMap,
    normalMap: patina.braidNormalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: patina.braidRoughnessMap,
    roughness: 0.85, // Multiplies roughnessMap (~0.35 avg, darkened tarnish in crevices)
    metalness: 1.0,
    envMapIntensity: 1.35,
    side: THREE.DoubleSide,
  })
}

export function createLaceMaterial(lace: LaceTextureBundle): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: lace.colorMap,
    alphaMap: lace.alphaMap,
    normalMap: lace.normalMap,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: lace.roughnessMap,
    roughness: 0.85,
    metalness: 0.92,
    alphaTest: 0.42,
    envMapIntensity: 1.25,
    side: THREE.DoubleSide,
  })
}

export function createSeedBeadMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 0.08,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.5,
  })
}

export function createFacetedBeadMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 0.06,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.75,
  })
}

export function createTeardropMaterial(highQuality: boolean): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e8f0ff'),
    roughness: 0.06,
    metalness: 0.0,
    transmission: highQuality ? 0.9 : 0.0,
    opacity: highQuality ? 1.0 : 0.88,
    transparent: !highQuality,
    ior: 1.5,
    thickness: 0.008,
    attenuationColor: new THREE.Color('#355cc8'),
    attenuationDistance: 0.016,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.65,
  })
}

export function createBronzeMaterial(patina: PatinaTextureBundle): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: patina.bronzeColorMap,
    normalMap: patina.bronzeNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: patina.bronzeRoughnessMap,
    roughness: 0.95, // Multiplies roughnessMap (~0.45 bronze, powdery verdigris in recesses)
    metalness: 0.9,
    envMapIntensity: 1.15,
    side: THREE.DoubleSide,
  })
}

export function createMarbleMaterial(marble: MarbleTextureBundle): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map: marble.colorMap,
    roughnessMap: marble.roughnessMap,
    roughness: 1.0, // Driven by map (~0.15 polished stone)
    normalMap: marble.normalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    metalness: 0.0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.1,
  })
}

export function createFinialGlassMaterial(highQuality: boolean): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#3660d4'),
    roughness: 0.05,
    metalness: 0.0,
    transmission: highQuality ? 0.9 : 0.0,
    ior: 1.52,
    thickness: 0.022,
    attenuationColor: new THREE.Color('#18369c'),
    attenuationDistance: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.8,
  })
}

export function createLampMaterialSuite(
  shadeTex: ShadeTextureBundle,
  laceTex: LaceTextureBundle,
  marbleTex: MarbleTextureBundle,
  patinaTex: PatinaTextureBundle,
  roomTex: RoomTextureBundle,
  highQuality: boolean
): LampMaterialSuite {
  const silk = createSilkMaterial(shadeTex)
  const wireFrame = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a4339'),
    metalness: 0.88,
    roughness: 0.42,
  })
  const silverTrim = createSilverTrimMaterial(patinaTex)
  const silverCord = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c5c1b8'),
    metalness: 0.98,
    roughness: 0.35,
    envMapIntensity: 1.3,
  })
  const lace = createLaceMaterial(laceTex)
  const seedBead = createSeedBeadMaterial()
  const facetedBead = createFacetedBeadMaterial()
  const teardrop = createTeardropMaterial(highQuality)
  const beadThread = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4c4754'),
    roughness: 0.82,
    metalness: 0.1,
  })
  const bronze = createBronzeMaterial(patinaTex)
  const marble = createMarbleMaterial(marbleTex)
  const finialGlass = createFinialGlassMaterial(highQuality)
  const finialSilver = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cbc7be'),
    metalness: 1.0,
    roughness: 0.3,
    envMapIntensity: 1.45,
  })
  const bulbGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#fff5e6'),
    roughness: 0.14,
    metalness: 0.0,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    emissive: new THREE.Color('#ffcf86'),
    emissiveIntensity: 0.9,
    depthWrite: false,
  })
  const filament = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff8e8'),
    emissive: new THREE.Color('#ffba52'),
    emissiveIntensity: 8.5,
    roughness: 0.2,
    metalness: 0.2,
  })
  const pullChain = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8c1b2'),
    metalness: 0.95,
    roughness: 0.28,
    envMapIntensity: 1.4,
  })
  const tassel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1f2d63'),
    roughness: 0.62,
    metalness: 0.05,
    sheen: 1.0,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color('#6b82d6'),
  })
  const powerCord = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#30262a'),
    roughness: 0.88,
    metalness: 0.02,
  })
  const tableWood = new THREE.MeshStandardMaterial({
    map: roomTex.woodColorMap,
    roughnessMap: roomTex.woodRoughnessMap,
    normalMap: roomTex.woodNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 1.0,
    metalness: 0.02,
    envMapIntensity: 0.55,
  })
  const wallPlaster = new THREE.MeshStandardMaterial({
    map: roomTex.wallColorMap,
    normalMap: roomTex.wallNormalMap,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughness: 0.93,
    metalness: 0.0,
    envMapIntensity: 0.2,
  })

  const all = [
    silk,
    wireFrame,
    silverTrim,
    silverCord,
    lace,
    seedBead,
    facetedBead,
    teardrop,
    beadThread,
    bronze,
    marble,
    finialGlass,
    finialSilver,
    bulbGlass,
    filament,
    pullChain,
    tassel,
    powerCord,
    tableWood,
    wallPlaster,
  ]

  return {
    silk,
    wireFrame,
    silverTrim,
    silverCord,
    lace,
    seedBead,
    facetedBead,
    teardrop,
    beadThread,
    bronze,
    marble,
    finialGlass,
    finialSilver,
    bulbGlass,
    filament,
    pullChain,
    tassel,
    powerCord,
    tableWood,
    wallPlaster,
    setQuality: (high: boolean) => {
      teardrop.transmission = high ? 0.9 : 0.0
      teardrop.transparent = !high
      teardrop.opacity = high ? 1.0 : 0.88
      teardrop.needsUpdate = true

      finialGlass.transmission = high ? 0.9 : 0.0
      finialGlass.needsUpdate = true
    },
    dispose: () => {
      for (const mat of all) mat.dispose()
    },
  }
}
