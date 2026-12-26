import * as THREE from 'three'
import { VerletChainSim } from '../physics/verlet'

export interface PullChainAssembly {
  group: THREE.Group
  sim: VerletChainSim
  hitTarget: THREE.Mesh
  updateFromSim: () => void
  dispose: () => void
}

/**
 * Builds the antique metal ball pull-chain hanging from the front-right of the socket
 * down to ~40 mm below the beaded fringe, ending in a sculpted indigo silk tassel.
 */
export function createPullChainAssembly(
  chainMat: THREE.MeshStandardMaterial,
  tasselMat: THREE.MeshPhysicalMaterial,
  silverMat: THREE.MeshStandardMaterial
): PullChainAssembly {
  const group = new THREE.Group()
  group.name = 'pull-chain-assembly'

  // Exits front-right bell nozzle on the socket (0.024, 0.415, 0.024)
  // Hangs ~0.185 m down -> bottom of chain at y = 0.230 m, tassel reaches y = 0.195 m
  // (~45–60 mm below the lowest fringe teardrop at ~0.29 m -> clearly visible & easy to grab!)
  const anchor = new THREE.Vector3(0.026, 0.416, 0.026)
  const chainLength = 0.165
  const nodeCount = 15
  const sim = new VerletChainSim(anchor, nodeCount, chainLength)

  // Ball chain rendered with a single InstancedMesh (46 small 2.4 mm metallic beads)
  const ballCount = 46
  const ballGeo = new THREE.SphereGeometry(0.00145, 10, 8)
  const ballsInst = new THREE.InstancedMesh(ballGeo, chainMat, ballCount)
  ballsInst.name = 'pull-chain-balls'
  ballsInst.castShadow = true
  group.add(ballsInst)

  // Sculpted Indigo Silk Tassel attached to bottom Verlet node
  const tasselGroup = new THREE.Group()
  tasselGroup.name = 'indigo-silk-tassel'

  // Turned antique silver tassel cap (top 0 -> -0.011 m)
  const capProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.0028, -0.001),
    new THREE.Vector2(0.0052, -0.0045),
    new THREE.Vector2(0.0062, -0.0085),
    new THREE.Vector2(0.0054, -0.011),
  ]
  const capGeo = new THREE.LatheGeometry(capProfile, 24)
  capGeo.computeVertexNormals()
  const capMesh = new THREE.Mesh(capGeo, silverMat)
  capMesh.castShadow = true
  tasselGroup.add(capMesh)

  // Soft indigo silk flared tassel skirt with subtle vertical thread pleats (-0.010 -> -0.044 m)
  const skirtSegsR = 32
  const skirtSegsY = 12
  const skirtGeo = new THREE.CylinderGeometry(0.005, 0.0088, 0.034, skirtSegsR, skirtSegsY, false)
  skirtGeo.translate(0, -0.027, 0)
  const posAttr = skirtGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i)
    const y = posAttr.getY(i)
    const z = posAttr.getZ(i)
    const ang = Math.atan2(z, x)
    const r = Math.hypot(x, z)
    const frac = Math.max(0, Math.min(1, (-y - 0.01) / 0.034))
    // Fine vertical silk thread flutes
    const flute = 1 + Math.sin(ang * 18) * 0.065 * frac
    posAttr.setXYZ(i, x * flute, y, z * flute)
    if (r < 0.0005 && y < -0.04) {
      posAttr.setY(i, -0.041)
    }
  }
  skirtGeo.computeVertexNormals()
  const skirtMesh = new THREE.Mesh(skirtGeo, tasselMat)
  skirtMesh.name = 'tassel-silk-skirt'
  skirtMesh.castShadow = true
  tasselGroup.add(skirtMesh)

  // Generous invisible touch/mouse grab target around the tassel & lower chain (~44px friendly)
  const hitGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.095, 12)
  hitGeo.translate(0, -0.012, 0)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false })
  const hitTarget = new THREE.Mesh(hitGeo, hitMat)
  hitTarget.name = 'pull-chain-hit-target'
  tasselGroup.add(hitTarget)

  group.add(tasselGroup)

  // Pre-allocated scratch objects (zero allocations inside loop)
  const mat4 = new THREE.Matrix4()
  const p = new THREE.Vector3()
  const scaleOne = new THREE.Vector3(1, 1, 1)
  const identityQuat = new THREE.Quaternion()
  const dirVec = new THREE.Vector3()
  const downAxis = new THREE.Vector3(0, -1, 0)
  const tasselQuat = new THREE.Quaternion()

  const updateFromSim = () => {
    const nodes = sim.nodes
    const maxSeg = nodes.length - 1

    // Place 46 evenly spaced metal balls along the piecewise Verlet curve
    for (let i = 0; i < ballCount; i++) {
      const f = (i / (ballCount - 1)) * maxSeg
      const idx = Math.min(maxSeg - 1, Math.floor(f))
      const alpha = f - idx
      const a = nodes[idx]
      const b = nodes[idx + 1]
      p.set(
        a.x + (b.x - a.x) * alpha,
        a.y + (b.y - a.y) * alpha,
        a.z + (b.z - a.z) * alpha
      )
      mat4.compose(p, identityQuat, scaleOne)
      ballsInst.setMatrixAt(i, mat4)
    }
    ballsInst.instanceMatrix.needsUpdate = true

    // Position and align indigo silk tassel with the bottom chain link
    const prev = nodes[maxSeg - 1]
    const last = nodes[maxSeg]
    tasselGroup.position.set(last.x, last.y, last.z)
    dirVec.set(last.x - prev.x, last.y - prev.y, last.z - prev.z)
    if (dirVec.lengthSq() > 1e-9) {
      dirVec.normalize()
      tasselQuat.setFromUnitVectors(downAxis, dirVec)
      tasselGroup.quaternion.copy(tasselQuat)
    }
  }

  updateFromSim()

  return {
    group,
    sim,
    hitTarget,
    updateFromSim,
    dispose: () => {
      ballGeo.dispose()
      capGeo.dispose()
      skirtGeo.dispose()
      hitGeo.dispose()
      hitMat.dispose()
    },
  }
}
