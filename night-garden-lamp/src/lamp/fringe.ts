import * as THREE from 'three'
import type { FringePendulumSim } from '../physics/pendulum'
import { createRng } from '../textures/random'

interface SeedBeadMeta {
  strandIdx: number
  frac: number // 0..1 along upper bead section
  jx: number
  jy: number
  jz: number
  scale: number
  rotY: number
}

interface EndBeadMeta {
  strandIdx: number
  jx: number
  jy: number
  jz: number
  scale: number
  rotY: number
}

/**
 * Builds an 8 × 14 mm smooth antique blown-glass teardrop profile (origin at top eyelet).
 */
function buildTeardropGeometry(): THREE.BufferGeometry {
  // Height 0.014 m (0 down to -0.014), max diameter 0.008 m (radius 0.004 m)
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.0012, -0.0012),
    new THREE.Vector2(0.0020, -0.0038),
    new THREE.Vector2(0.0034, -0.0072),
    new THREE.Vector2(0.0040, -0.0100),
    new THREE.Vector2(0.0035, -0.0122),
    new THREE.Vector2(0.0020, -0.0136),
    new THREE.Vector2(0.0, -0.0140),
  ]
  const geo = new THREE.LatheGeometry(profile, 16)
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds a 6 mm cut-crystal faceted bead (octahedral bipyramid with flat facets for crisp glints).
 */
function buildFacetedBeadGeometry(): THREE.BufferGeometry {
  const raw = new THREE.OctahedronGeometry(0.0031, 0)
  raw.scale(0.95, 1.05, 0.95)
  const geo = raw.toNonIndexed()
  raw.dispose()
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds a 3 mm rounded seed bead (oblate glass rocaille bead).
 */
function buildSeedBeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.0016, 10, 8)
  geo.scale(1.02, 0.82, 1.02)
  return geo
}

export interface FringeAssembly {
  group: THREE.Group
  updateFromSim: (sim: FringePendulumSim) => void
  dispose: () => void
}

/**
 * Creates the 132-strand scalloped glass bead fringe using only 4 InstancedMeshes
 * (threads, 3 mm seed beads, 6 mm faceted beads, 8 × 14 mm teardrops) with hand-strung colour rhythm,
 * ±0.4 mm jitter, ±6% size variance, and zero per-frame allocations.
 */
export function createFringeAssembly(
  sim: FringePendulumSim,
  threadMat: THREE.MeshStandardMaterial,
  seedMat: THREE.MeshPhysicalMaterial,
  facetedMat: THREE.MeshPhysicalMaterial,
  teardropMat: THREE.MeshPhysicalMaterial
): FringeAssembly {
  const group = new THREE.Group()
  group.name = 'beaded-fringe'

  const rng = createRng(55801)
  const strandCount = sim.strands.length

  // Hand-strung irregular antique Night Garden bead palette:
  // cobalt, moonstone white, smoke grey, antique silver spacers
  const paletteSeed = [
    new THREE.Color('#2048b8'), // Deep cobalt glass
    new THREE.Color('#3260cf'), // Bright sapphire cobalt
    new THREE.Color('#dde7f3'), // Moonstone milky white
    new THREE.Color('#636d7f'), // Smoke grey crystal
    new THREE.Color('#d2cec5'), // Small silver spacer
    new THREE.Color('#7a325c'), // Subtle plum-amethyst accent
  ]
  const paletteFacet = [
    new THREE.Color('#2755cc'),
    new THREE.Color('#cfdcf0'),
    new THREE.Color('#707c92'),
    new THREE.Color('#9a3b64'),
  ]
  const paletteDrop = [
    new THREE.Color('#2e5cd4'), // Cobalt drop
    new THREE.Color('#b6cce8'), // Moonstone translucent drop
    new THREE.Color('#6d7a94'), // Smoke crystal drop
    new THREE.Color('#476cd8'), // Night blue drop
  ]

  // Plan exact seed bead instances per strand based on strand length (25..70 mm)
  const seedMeta: SeedBeadMeta[] = []
  const seedColors: THREE.Color[] = []
  const facetMeta: EndBeadMeta[] = []
  const dropMeta: EndBeadMeta[] = []
  const tempColor = new THREE.Color()

  for (let i = 0; i < strandCount; i++) {
    const s = sim.strands[i]
    // Available seed-bead span above the 6mm faceted bead + 14mm teardrop
    const seedSpan = Math.max(0.008, s.length - 0.015)
    const count = Math.max(3, Math.round(seedSpan / 0.0036))

    for (let b = 0; b < count; b++) {
      const frac = (b + 0.5) / count
      // Irregular hand-strung rhythm combining strand index & bead index
      const pattern = (i * 3 + b * 2 + (b % 3 === 0 ? 1 : 0)) % 11
      let colIdx: number
      if (pattern === 0 || pattern === 4 || pattern === 8) colIdx = 0 // Cobalt
      else if (pattern === 2 || pattern === 7) colIdx = 2 // Moonstone white
      else if (pattern === 3 || pattern === 9) colIdx = 3 // Smoke grey
      else if (pattern === 1 || pattern === 6) colIdx = 4 // Silver spacer
      else if (pattern === 5) colIdx = 1 // Bright cobalt
      else colIdx = 5 // Plum accent

      const isSpacer = colIdx === 4
      const sizeJitter = (isSpacer ? 0.78 : 1.0) * (1 + (rng() - 0.5) * 0.12) // ±6%
      seedMeta.push({
        strandIdx: i,
        frac,
        jx: (rng() - 0.5) * 0.0008, // ±0.4 mm
        jy: (rng() - 0.5) * 0.0008,
        jz: (rng() - 0.5) * 0.0008,
        scale: sizeJitter,
        rotY: rng() * Math.PI * 2,
      })

      tempColor.copy(paletteSeed[colIdx])
      tempColor.offsetHSL((rng() - 0.5) * 0.025, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.05)
      seedColors.push(tempColor.clone())
    }

    facetMeta.push({
      strandIdx: i,
      jx: (rng() - 0.5) * 0.0007,
      jy: (rng() - 0.5) * 0.0006,
      jz: (rng() - 0.5) * 0.0007,
      scale: 1 + (rng() - 0.5) * 0.12,
      rotY: rng() * Math.PI * 2,
    })

    dropMeta.push({
      strandIdx: i,
      jx: (rng() - 0.5) * 0.0007,
      jy: (rng() - 0.5) * 0.0005,
      jz: (rng() - 0.5) * 0.0007,
      scale: 1 + (rng() - 0.5) * 0.12,
      rotY: rng() * Math.PI * 2,
    })
  }

  // Geometries
  const threadGeo = new THREE.CylinderGeometry(0.00028, 0.00028, 1.0, 5, 1)
  threadGeo.translate(0, -0.5, 0) // Pivot at top (y = 0) extending down to y = -1
  const seedGeo = buildSeedBeadGeometry()
  const facetGeo = buildFacetedBeadGeometry()
  const dropGeo = buildTeardropGeometry()

  const threadInst = new THREE.InstancedMesh(threadGeo, threadMat, strandCount)
  const seedInst = new THREE.InstancedMesh(seedGeo, seedMat, seedMeta.length)
  const facetInst = new THREE.InstancedMesh(facetGeo, facetedMat, strandCount)
  const dropInst = new THREE.InstancedMesh(dropGeo, teardropMat, strandCount)

  threadInst.name = 'fringe-threads'
  seedInst.name = 'fringe-seed-beads'
  facetInst.name = 'fringe-faceted-beads'
  dropInst.name = 'fringe-teardrops'

  seedInst.castShadow = true
  facetInst.castShadow = true
  dropInst.castShadow = true

  // Apply per-instance hand-strung colours once
  for (let i = 0; i < seedMeta.length; i++) {
    seedInst.setColorAt(i, seedColors[i])
  }
  for (let i = 0; i < strandCount; i++) {
    const fc = paletteFacet[(i * 3 + (i % 2)) % paletteFacet.length].clone()
    fc.offsetHSL((rng() - 0.5) * 0.02, (rng() - 0.5) * 0.05, (rng() - 0.5) * 0.05)
    facetInst.setColorAt(i, fc)

    const dc = paletteDrop[(i + Math.floor(i / 6)) % paletteDrop.length].clone()
    dc.offsetHSL((rng() - 0.5) * 0.02, (rng() - 0.5) * 0.05, (rng() - 0.5) * 0.04)
    dropInst.setColorAt(i, dc)
  }

  if (seedInst.instanceColor) seedInst.instanceColor.needsUpdate = true
  if (facetInst.instanceColor) facetInst.instanceColor.needsUpdate = true
  if (dropInst.instanceColor) dropInst.instanceColor.needsUpdate = true

  group.add(threadInst, seedInst, facetInst, dropInst)

  // Pre-allocated scratch math objects (ZERO allocations inside render loop!)
  const mat4 = new THREE.Matrix4()
  const pos = new THREE.Vector3()
  const scaleVec = new THREE.Vector3()
  const quat = new THREE.Quaternion()
  const spinQuat = new THREE.Quaternion()
  const dirVec = new THREE.Vector3()
  const downAxis = new THREE.Vector3(0, -1, 0)
  const yAxis = new THREE.Vector3(0, 1, 0)

  const evalCurvedPoint = (
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    angX: number,
    angZ: number,
    lagX: number,
    lagZ: number,
    dist: number,
    totalLen: number,
    out: THREE.Vector3
  ) => {
    const u = Math.min(1, dist / Math.max(0.001, totalLen))
    // Blend from upper pendulum angle to lagged lower angle -> realistic curved bead whip!
    const ax = angX + (lagX - angX) * (u * u * 0.85)
    const az = angZ + (lagZ - angZ) * (u * u * 0.85)
    const sx = Math.sin(ax)
    const sz = Math.sin(az)
    const sy = Math.sqrt(Math.max(0.15, 1 - sx * sx - sz * sz))
    out.set(anchorX + sx * dist, anchorY - sy * dist, anchorZ + sz * dist)
  }

  const updateFromSim = (simulation: FringePendulumSim) => {
    const strands = simulation.strands

    // 1. Update threads, faceted beads, and teardrops (132 each)
    for (let i = 0; i < strandCount; i++) {
      const s = strands[i]
      const seedSpan = Math.max(0.008, s.length - 0.015)

      // Thread spans anchor -> teardrop eyelet
      const threadLen = seedSpan + 0.007
      evalCurvedPoint(
        s.anchorX,
        s.anchorY,
        s.anchorZ,
        s.angX,
        s.angZ,
        s.lagX,
        s.lagZ,
        threadLen,
        s.length,
        pos
      )
      dirVec.set(pos.x - s.anchorX, pos.y - s.anchorY, pos.z - s.anchorZ).normalize()
      quat.setFromUnitVectors(downAxis, dirVec)
      pos.set(s.anchorX, s.anchorY, s.anchorZ)
      scaleVec.set(1, threadLen, 1)
      mat4.compose(pos, quat, scaleVec)
      threadInst.setMatrixAt(i, mat4)

      // 6 mm faceted bead near bottom of strand
      const fm = facetMeta[i]
      const facetDist = seedSpan + 0.0032
      evalCurvedPoint(
        s.anchorX,
        s.anchorY,
        s.anchorZ,
        s.angX,
        s.angZ,
        s.lagX,
        s.lagZ,
        facetDist,
        s.length,
        pos
      )
      pos.x += fm.jx
      pos.y += fm.jy
      pos.z += fm.jz
      spinQuat.setFromAxisAngle(yAxis, fm.rotY)
      quat.multiply(spinQuat)
      scaleVec.setScalar(fm.scale)
      mat4.compose(pos, quat, scaleVec)
      facetInst.setMatrixAt(i, mat4)

      // 8 × 14 mm teardrop hanging at end of strand
      const dm = dropMeta[i]
      const dropStart = seedSpan + 0.0068
      evalCurvedPoint(
        s.anchorX,
        s.anchorY,
        s.anchorZ,
        s.angX,
        s.angZ,
        s.lagX,
        s.lagZ,
        dropStart,
        s.length,
        pos
      )
      // Align teardrop along lower tangent (lagged angle)
      const lx = Math.sin(s.lagX)
      const lz = Math.sin(s.lagZ)
      const ly = -Math.sqrt(Math.max(0.15, 1 - lx * lx - lz * lz))
      dirVec.set(lx, ly, lz).normalize()
      quat.setFromUnitVectors(downAxis, dirVec)
      spinQuat.setFromAxisAngle(yAxis, dm.rotY)
      quat.multiply(spinQuat)
      pos.x += dm.jx
      pos.y += dm.jy
      pos.z += dm.jz
      scaleVec.setScalar(dm.scale)
      mat4.compose(pos, quat, scaleVec)
      dropInst.setMatrixAt(i, mat4)
    }

    // 2. Update all 3 mm seed beads
    for (let i = 0; i < seedMeta.length; i++) {
      const m = seedMeta[i]
      const s = strands[m.strandIdx]
      const seedSpan = Math.max(0.008, s.length - 0.015)
      const dist = m.frac * seedSpan

      evalCurvedPoint(
        s.anchorX,
        s.anchorY,
        s.anchorZ,
        s.angX,
        s.angZ,
        s.lagX,
        s.lagZ,
        dist,
        s.length,
        pos
      )
      pos.x += m.jx
      pos.y += m.jy
      pos.z += m.jz

      const u = Math.min(1, dist / Math.max(0.001, s.length))
      const ax = s.angX + (s.lagX - s.angX) * (u * u * 0.85)
      const az = s.angZ + (s.lagZ - s.angZ) * (u * u * 0.85)
      const sx = Math.sin(ax)
      const sz = Math.sin(az)
      const sy = -Math.sqrt(Math.max(0.15, 1 - sx * sx - sz * sz))
      dirVec.set(sx, sy, sz).normalize()
      quat.setFromUnitVectors(downAxis, dirVec)
      spinQuat.setFromAxisAngle(yAxis, m.rotY)
      quat.multiply(spinQuat)
      scaleVec.setScalar(m.scale)
      mat4.compose(pos, quat, scaleVec)
      seedInst.setMatrixAt(i, mat4)
    }

    threadInst.instanceMatrix.needsUpdate = true
    seedInst.instanceMatrix.needsUpdate = true
    facetInst.instanceMatrix.needsUpdate = true
    dropInst.instanceMatrix.needsUpdate = true
  }

  // Initial resting pose
  updateFromSim(sim)

  return {
    group,
    updateFromSim,
    dispose: () => {
      threadGeo.dispose()
      seedGeo.dispose()
      facetGeo.dispose()
      dropGeo.dispose()
    },
  }
}
