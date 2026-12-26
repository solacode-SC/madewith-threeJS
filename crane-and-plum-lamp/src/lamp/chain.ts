import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FIXED_STEP, VerletRope } from '../physics/verlet'

export interface PullChainHandle {
  group: THREE.Group
  hitTarget: THREE.Mesh
  beginDrag: (worldPt: THREE.Vector3) => void
  updateDrag: (worldPt: THREE.Vector3) => number
  endDrag: (switched: boolean) => void
  brushTassel: (ray: THREE.Ray, vx: number, vz: number) => number
  impulseTassel: (vx: number, vy: number, vz: number) => void
  update: (dt: number) => void
  dispose: () => void
}

/**
 * Builds the brass ball pull-chain hanging from the socket bell nozzle in world coordinates,
 * ending in a sculpted red Chinese knot (panzhang) and a short red silk tassel.
 * Supports clicking/pulling to switch AND brushing with mouse/finger to swing!
 */
export function createPullChain(
  lampWorldOrigin: THREE.Vector3,
  brassMat: THREE.MeshStandardMaterial,
  redSilkMat: THREE.MeshPhysicalMaterial
): PullChainHandle {
  const group = new THREE.Group()
  group.name = 'chinese-knot-pull-chain'

  const anchor = new THREE.Vector3(
    lampWorldOrigin.x + 0.028,
    lampWorldOrigin.y + 0.415,
    lampWorldOrigin.z + 0.028
  )
  const chainLen = 0.145
  const nodeCount = 14
  const initPts: THREE.Vector3[] = []
  for (let i = 0; i < nodeCount; i++) {
    initPts.push(new THREE.Vector3(anchor.x, anchor.y - (i / (nodeCount - 1)) * chainLen, anchor.z))
  }
  const rope = new VerletRope(initPts, chainLen)

  // Instanced brass ball chain (40 beads)
  const ballCount = 40
  const ballGeo = new THREE.SphereGeometry(0.00145, 10, 8)
  const ballsInst = new THREE.InstancedMesh(ballGeo, brassMat, ballCount)
  ballsInst.castShadow = true
  group.add(ballsInst)

  // Red Chinese Knot (panzhang mystic braided diamond + 4 corner loops) + short red silk tassel
  const tasselGroup = new THREE.Group()
  const knotParts: THREE.BufferGeometry[] = []

  // Central braided red mystic knot diamond (0 -> -0.018 m)
  const knotCenter = new THREE.TorusKnotGeometry(0.0062, 0.0019, 36, 8, 2, 3)
  knotCenter.scale(0.95, 1.15, 0.48)
  knotCenter.translate(0, -0.011, 0)
  knotParts.push(knotCenter)

  // Two tiny gold-brass waist beads above & below the red Chinese knot
  const topCollar = new THREE.SphereGeometry(0.0032, 12, 10)
  topCollar.translate(0, -0.002, 0)
  const botCollar = new THREE.SphereGeometry(0.0038, 12, 10)
  botCollar.translate(0, -0.022, 0)
  const collarNonIdx = [topCollar.toNonIndexed(), botCollar.toNonIndexed()]
  const collarGeo = mergeGeometries(collarNonIdx, false)!
  topCollar.dispose()
  botCollar.dispose()
  for (const g of collarNonIdx) g.dispose()
  const collarMesh = new THREE.Mesh(collarGeo, brassMat)
  collarMesh.castShadow = true
  tasselGroup.add(collarMesh)

  // Short fluted crimson silk tassel hanging cleanly below the Chinese knot (-0.023 .. -0.056 m)
  const skirtGeo = new THREE.CylinderGeometry(0.0042, 0.0076, 0.032, 28, 10, false)
  skirtGeo.translate(0, -0.039, 0)
  const sp = skirtGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i)
    const y = sp.getY(i)
    const z = sp.getZ(i)
    const ang = Math.atan2(z, x)
    const f = Math.max(0, Math.min(1, (-y - 0.023) / 0.032))
    const fl = 1 + Math.sin(ang * 16) * 0.07 * f
    sp.setXYZ(i, x * fl, y, z * fl)
  }
  skirtGeo.computeVertexNormals()
  knotParts.push(skirtGeo)

  const kNonIdx = knotParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const tasselGeo = mergeGeometries(kNonIdx, false)!
  for (const g of knotParts) g.dispose()
  for (const g of kNonIdx) g.dispose()
  tasselGeo.computeVertexNormals()

  const tasselMesh = new THREE.Mesh(tasselGeo, redSilkMat)
  tasselMesh.name = 'red-chinese-knot-tassel'
  tasselMesh.castShadow = true
  tasselGroup.add(tasselMesh)

  // Generous invisible touch/mouse grab target
  const hitGeo = new THREE.CylinderGeometry(0.024, 0.026, 0.095, 12)
  hitGeo.translate(0, -0.022, 0)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false })
  const hitTarget = new THREE.Mesh(hitGeo, hitMat)
  hitTarget.name = 'pull-chain-hit-target'
  tasselGroup.add(hitTarget)
  group.add(tasselGroup)

  let dragging = false
  const dragTarget = new THREE.Vector3()
  const mat4 = new THREE.Matrix4()
  const pos = new THREE.Vector3()
  const oneScale = new THREE.Vector3(1, 1, 1)
  const idQuat = new THREE.Quaternion()
  const dirVec = new THREE.Vector3()
  const downAxis = new THREE.Vector3(0, -1, 0)
  const tasselQuat = new THREE.Quaternion()
  const tasselCenter = new THREE.Vector3()
  const rayClosest = new THREE.Vector3()

  const syncMeshes = () => {
    const nodes = rope.nodes
    const maxSeg = nodes.length - 1
    for (let i = 0; i < ballCount; i++) {
      const f = (i / (ballCount - 1)) * maxSeg
      const idx = Math.min(maxSeg - 1, Math.floor(f))
      const a = nodes[idx]
      const b = nodes[idx + 1]
      const t = f - idx
      pos.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
      mat4.compose(pos, idQuat, oneScale)
      ballsInst.setMatrixAt(i, mat4)
    }
    ballsInst.instanceMatrix.needsUpdate = true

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

  syncMeshes()

  return {
    group,
    hitTarget,
    beginDrag: (worldPt) => {
      dragging = true
      dragTarget.copy(worldPt)
    },
    updateDrag: (worldPt) => {
      dragTarget.copy(worldPt)
      const restBottomY = anchor.y - chainLen
      return Math.max(0, restBottomY - worldPt.y)
    },
    endDrag: (switched) => {
      dragging = false
      if (switched) {
        const last = rope.nodes[rope.nodes.length - 1]
        last.py -= 0.0022
        last.px += (Math.random() - 0.5) * 0.0014
        last.pz += (Math.random() - 0.5) * 0.0014
      }
    },
    brushTassel: (ray, vx, vz) => {
      if (dragging) return 0
      const speed = Math.hypot(vx, vz)
      if (speed < 0.05) return 0
      const last = rope.nodes[rope.nodes.length - 1]
      tasselCenter.set(last.x, last.y - 0.025, last.z)
      ray.closestPointToPoint(tasselCenter, rayClosest)
      const dist = rayClosest.distanceTo(tasselCenter)
      if (dist < 0.055) {
        const falloff = 1 - dist / 0.055
        const imp = falloff * Math.min(1.4, speed * 0.35)
        last.px -= THREE.MathUtils.clamp(vx * imp * FIXED_STEP * 0.65, -0.004, 0.004)
        last.pz -= THREE.MathUtils.clamp(vz * imp * FIXED_STEP * 0.65, -0.004, 0.004)
        return falloff * Math.min(1, speed * 0.45)
      }
      return 0
    },
    impulseTassel: (vx, vy, vz) => {
      const last = rope.nodes[rope.nodes.length - 1]
      last.px -= vx * FIXED_STEP
      last.py -= vy * FIXED_STEP
      last.pz -= vz * FIXED_STEP
    },
    update: (dt) => {
      rope.step(dt, {
        damping: 0.99,
        iterations: 6,
        segScale: dragging ? 1.07 : 1.0,
        onBeforeConstraints: () => {
          if (dragging) {
            const tip = rope.nodes[rope.nodes.length - 1]
            const dx = dragTarget.x - anchor.x
            const dy = dragTarget.y - anchor.y
            const dz = dragTarget.z - anchor.z
            const dist = Math.hypot(dx, dy, dz)
            const maxR = chainLen + 0.022
            let tx = dragTarget.x
            let ty = dragTarget.y
            let tz = dragTarget.z
            if (dist > maxR && dist > 1e-6) {
              const s = maxR / dist
              tx = anchor.x + dx * s
              ty = anchor.y + dy * s
              tz = anchor.z + dz * s
            }
            tip.x += (tx - tip.x) * 0.45
            tip.y += (ty - tip.y) * 0.45
            tip.z += (tz - tip.z) * 0.45
          }
        },
        onAfterIteration: () => {
          const nodes = rope.nodes
          nodes[0].x = anchor.x
          nodes[0].y = anchor.y
          nodes[0].z = anchor.z
          // Keep tassel cleanly outside porcelain upper bulb
          for (let i = 1; i < nodes.length; i++) {
            const n = nodes[i]
            const rx = n.x - lampWorldOrigin.x
            const rz = n.z - lampWorldOrigin.z
            const rad = Math.hypot(rx, rz)
            const localY = n.y - lampWorldOrigin.y
            const minR = localY < 0.24 ? 0.112 : 0.072
            if (rad < minR && rad > 1e-6) {
              const s = minR / rad
              n.x = lampWorldOrigin.x + rx * s
              n.z = lampWorldOrigin.z + rz * s
            }
          }
        },
      })
      syncMeshes()
    },
    dispose: () => {
      ballGeo.dispose()
      collarGeo.dispose()
      tasselGeo.dispose()
      hitGeo.dispose()
      hitMat.dispose()
    },
  }
}
