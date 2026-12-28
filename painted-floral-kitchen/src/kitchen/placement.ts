import * as THREE from 'three'
import { KitchenAudio } from '../audio'
import { SavedItemState } from '../state'
import { KitchenCabinetryHandle } from './cabinetry'
import { KitchenPropItem, PropsLibraryHandle } from './propsAndPlants'
import { KitchenWaterHandle } from './water'

export interface SupportZone {
  id: string
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  surfaceY: number
  clearHeight: number
  requiredOpenId?: string // Must be open (> 0.3) to place or pull items in/out!
  parentGroup: THREE.Object3D
  isLocalSpace?: boolean
}

interface ObstacleBox {
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
}

export interface ItemPlacementHandle {
  zones: SupportZone[]
  getSelectedItem: () => KitchenPropItem | null
  selectItem: (id: string | null) => void
  cycleSelection: (dir?: number) => KitchenPropItem | null
  canGrabItem: (item: KitchenPropItem) => boolean
  beginDrag: (item: KitchenPropItem) => boolean
  updateDragRay: (ray: THREE.Ray) => void
  rotateDragging: (deltaRad: number) => void
  nudgeSelected: (dx: number, dz: number) => void
  pourSelected: () => boolean
  endDrag: () => void
  cancelDrag: () => void
  isDragging: () => boolean
  update: (dt: number) => void
  addExtraItem: (kind: string) => KitchenPropItem
  removeSelectedItem: () => boolean
  undo: () => boolean
  redo: () => boolean
  canUndo: () => boolean
  canRedo: () => boolean
  getVesselUnderSpout: (spoutWorld: THREE.Vector3) => { rimY: number; fillLevel: number; addFill: (d: number) => void } | null
  serializeItems: () => SavedItemState[]
  restoreItems: (saved: SavedItemState[]) => void
  resetAllItems: () => void
  dispose: () => void
}

/**
 * Computes exact rotated horizontal half-extents (hx, hz) for any prop so rectangular items
 * (wooden tray, cutting board, skillet, cutlery divider) collide accurately without ever passing
 * through walls, shelves, faucets, pipes, or neighboring props!
 */
function getItemHalfExtents(item: KitchenPropItem): { hx: number; hz: number } {
  const c = Math.abs(Math.cos(item.group.rotation.y))
  const s = Math.abs(Math.sin(item.group.rotation.y))
  return {
    hx: item.halfX * c + item.halfZ * s,
    hz: item.halfX * s + item.halfZ * c,
  }
}

/**
 * Full 3D kitchen item placement, strict rotated-AABB collision, fixed-fixture obstacle blocking
 * (faucet, U-trap pipes, cabinet walls, closed doors), tray carrying, plate/bowl stacking,
 * real water slosh/drop spill physics, pouring animation, puddle wiping, and Undo/Redo.
 */
export function createItemPlacementSystem(
  scene: THREE.Scene,
  cabinetry: KitchenCabinetryHandle,
  propsLib: PropsLibraryHandle,
  waterSys: KitchenWaterHandle,
  audio: KitchenAudio,
  onPersist: (items: SavedItemState[]) => void
): ItemPlacementHandle {
  const worldContainer = new THREE.Group()
  worldContainer.name = 'movable-kitchen-props'
  scene.add(worldContainer)

  const ub = cabinetry.upperCabinetBounds
  const bb = cabinetry.basinBounds
  const shelfBotY = ub.minY + 0.018
  const shelf1Y = ub.shelfYs[0] + 0.008
  const shelf2Y = ub.shelfYs[1] + 0.008

  // Solid fixed-fixture obstacle colliders (items can NEVER pass through faucet or under-sink plumbing!)
  const fixedObstacles: ObstacleBox[] = [
    // Brass faucet base & riser behind sink
    { minX: 0.295, maxX: 0.395, minY: 0.80, maxY: 1.19, minZ: 0.045, maxZ: 0.145 },
    // Under-sink chrome U-trap & drain pipe
    { minX: 0.285, maxX: 0.375, minY: 0.36, maxY: 0.65, minZ: 0.02, maxZ: 0.33 },
    // Under-sink hot & cold shut-off valve bodies
    { minX: 0.18, maxX: 0.26, minY: 0.28, maxY: 0.42, minZ: 0.01, maxZ: 0.09 },
    { minX: 0.41, maxX: 0.49, minY: 0.28, maxY: 0.42, minZ: 0.01, maxZ: 0.09 },
  ]

  // Exact physical support zones with strict wall boundaries & headroom clearances
  const zones: SupportZone[] = [
    { id: 'counter', minX: -0.69, maxX: 0.71, minZ: 0.026, maxZ: 0.56, surfaceY: 0.81, clearHeight: 0.42, parentGroup: worldContainer },
    { id: 'basin', minX: bb.minX + 0.006, maxX: bb.maxX - 0.006, minZ: bb.minZ + 0.006, maxZ: bb.maxZ - 0.006, surfaceY: bb.floorY + 0.002, clearHeight: 0.36, parentGroup: worldContainer },
    { id: 'cabinetTop', minX: ub.minX + 0.025, maxX: ub.maxX - 0.025, minZ: 0.025, maxZ: ub.depth - 0.01, surfaceY: ub.maxY + 0.018, clearHeight: 0.58, parentGroup: worldContainer },
    { id: 'floor', minX: -1.65, maxX: 1.65, minZ: 0.64, maxZ: 2.05, surfaceY: 0.0, clearHeight: 1.8, parentGroup: worldContainer },

    // Upper cabinet shelves (4 bays × 3 levels) — require their door to be open to drag in/out!
    { id: 'upper1_bot', minX: -0.61, maxX: -0.34, minZ: 0.025, maxZ: 0.275, surfaceY: shelfBotY, clearHeight: 0.21, requiredOpenId: 'upper1', parentGroup: worldContainer },
    { id: 'upper1_mid', minX: -0.61, maxX: -0.34, minZ: 0.025, maxZ: 0.275, surfaceY: shelf1Y, clearHeight: 0.20, requiredOpenId: 'upper1', parentGroup: worldContainer },
    { id: 'upper1_top', minX: -0.61, maxX: -0.34, minZ: 0.025, maxZ: 0.275, surfaceY: shelf2Y, clearHeight: 0.23, requiredOpenId: 'upper1', parentGroup: worldContainer },

    { id: 'upper2_bot', minX: -0.30, maxX: -0.02, minZ: 0.025, maxZ: 0.275, surfaceY: shelfBotY, clearHeight: 0.21, requiredOpenId: 'upper2', parentGroup: worldContainer },
    { id: 'upper2_mid', minX: -0.30, maxX: -0.02, minZ: 0.025, maxZ: 0.275, surfaceY: shelf1Y, clearHeight: 0.20, requiredOpenId: 'upper2', parentGroup: worldContainer },
    { id: 'upper2_top', minX: -0.30, maxX: -0.02, minZ: 0.025, maxZ: 0.275, surfaceY: shelf2Y, clearHeight: 0.23, requiredOpenId: 'upper2', parentGroup: worldContainer },

    { id: 'upper3_bot', minX: 0.02, maxX: 0.30, minZ: 0.025, maxZ: 0.275, surfaceY: shelfBotY, clearHeight: 0.21, requiredOpenId: 'upper3', parentGroup: worldContainer },
    { id: 'upper3_mid', minX: 0.02, maxX: 0.30, minZ: 0.025, maxZ: 0.275, surfaceY: shelf1Y, clearHeight: 0.20, requiredOpenId: 'upper3', parentGroup: worldContainer },
    { id: 'upper3_top', minX: 0.02, maxX: 0.30, minZ: 0.025, maxZ: 0.275, surfaceY: shelf2Y, clearHeight: 0.23, requiredOpenId: 'upper3', parentGroup: worldContainer },

    { id: 'upper4_bot', minX: 0.34, maxX: 0.61, minZ: 0.025, maxZ: 0.275, surfaceY: shelfBotY, clearHeight: 0.21, requiredOpenId: 'upper4', parentGroup: worldContainer },
    { id: 'upper4_mid', minX: 0.34, maxX: 0.61, minZ: 0.025, maxZ: 0.275, surfaceY: shelf1Y, clearHeight: 0.20, requiredOpenId: 'upper4', parentGroup: worldContainer },
    { id: 'upper4_top', minX: 0.34, maxX: 0.61, minZ: 0.025, maxZ: 0.275, surfaceY: shelf2Y, clearHeight: 0.23, requiredOpenId: 'upper4', parentGroup: worldContainer },

    // Base cabinet interiors (Door A & Under-sink Doors C)
    { id: 'doorA_bot', minX: -0.64, maxX: -0.35, minZ: 0.035, maxZ: 0.51, surfaceY: 0.107, clearHeight: 0.25, requiredOpenId: 'doorA', parentGroup: worldContainer },
    { id: 'doorA_mid', minX: -0.64, maxX: -0.35, minZ: 0.035, maxZ: 0.51, surfaceY: 0.378, clearHeight: 0.25, requiredOpenId: 'doorA', parentGroup: worldContainer },
    { id: 'undersink', minX: 0.05, maxX: 0.65, minZ: 0.04, maxZ: 0.51, surfaceY: 0.107, clearHeight: 0.38, requiredOpenId: 'doorCL', parentGroup: worldContainer },
  ]

  // All 5 wooden drawer floor zones (parented directly to drawer contentsGroup)
  for (const drId of ['drawerA', 'drawerB1', 'drawerB2', 'drawerB3', 'drawerC']) {
    const el = cabinetry.articulated.get(drId)
    if (el?.contentsGroup) {
      const halfW = el.width * 0.44
      const dMax = drId === 'drawerC' ? 0.095 : 0.41
      zones.push({
        id: drId,
        minX: -halfW,
        maxX: halfW,
        minZ: -dMax,
        maxZ: -0.015,
        surfaceY: 0,
        clearHeight: Math.max(0.052, el.height - 0.016),
        requiredOpenId: drId,
        parentGroup: el.contentsGroup,
        isLocalSpace: true,
      })
    }
  }

  const attachItemToZone = (item: KitchenPropItem, zoneId: string) => {
    item.zoneId = zoneId
    const z = zones.find((zz) => zz.id === (zoneId === 'tray' ? 'counter' : zoneId))
    const targetParent = z?.parentGroup ?? worldContainer
    if (item.group.parent !== targetParent) {
      targetParent.add(item.group)
    }
  }

  for (const item of propsLib.items) {
    attachItemToZone(item, item.zoneId)
  }

  // Selection ring & soft drag target footprint indicator
  const selRingGeo = new THREE.RingGeometry(0.055, 0.066, 32)
  selRingGeo.rotateX(-Math.PI / 2)
  const selRingMat = new THREE.MeshBasicMaterial({
    color: '#e8b658',
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const selRing = new THREE.Mesh(selRingGeo, selRingMat)
  selRing.visible = false
  scene.add(selRing)

  const ghostGeo = new THREE.RingGeometry(0.042, 0.058, 32)
  ghostGeo.rotateX(-Math.PI / 2)
  const ghostMat = new THREE.MeshBasicMaterial({
    color: '#4ad47a',
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat)
  ghostMesh.visible = false
  scene.add(ghostMesh)

  let selectedId: string | null = null
  let dragItem: KitchenPropItem | null = null
  const dragOrigPos = new THREE.Vector3()
  let dragOrigRotY = 0
  let dragOrigZone = ''
  let dragValid = false
  let dragTargetZoneId = 'counter'
  const dragTargetPos = new THREE.Vector3()
  let waterPlantTarget: KitchenPropItem | null = null
  let pourSinkTarget = false
  let dragTrayChildrenOrig: Array<{ item: KitchenPropItem; offset: THREE.Vector3 }> = []
  let prevDragWorld = new THREE.Vector3()
  let hasPrevDragWorld = false
  let dragSpeedAccum = 0
  let extraCounter = 1

  // Active smooth tilt-pour animation state (when user clicks Pour or presses F on a filled cup!)
  let pourAnim: {
    item: KitchenPropItem
    time: number
    duration: number
    surfaceY: number
    landingKind: 'plant' | 'sink' | 'puddle'
    plantTarget: KitchenPropItem | null
  } | null = null

  const undoStack: SavedItemState[][] = []
  const redoStack: SavedItemState[][] = []

  const tmpWorldPos = new THREE.Vector3()
  const tmpOtherWorld = new THREE.Vector3()
  const tmpPlane = new THREE.Plane()
  const tmpHit = new THREE.Vector3()
  const tmpLocalHit = new THREE.Vector3()
  const tmpRimWorld = new THREE.Vector3()

  const serializeItems = (): SavedItemState[] =>
    propsLib.items.map((it) => ({
      id: it.id,
      kind: it.kind,
      zoneId: it.zoneId,
      x: Number(it.group.position.x.toFixed(4)),
      y: Number(it.group.position.y.toFixed(4)),
      z: Number(it.group.position.z.toFixed(4)),
      rotY: Number(it.group.rotation.y.toFixed(4)),
      fillLevel: it.fillLevel > 0 ? Number(it.fillLevel.toFixed(3)) : undefined,
      wetSoil: it.wetSoil > 0 ? Number(it.wetSoil.toFixed(3)) : undefined,
      removed: it.removed || undefined,
    }))

  const pushUndo = () => {
    undoStack.push(serializeItems())
    if (undoStack.length > 35) undoStack.shift()
    redoStack.length = 0
  }

  const syncSelectionRing = () => {
    const it = propsLib.items.find((x) => x.id === selectedId && !x.removed)
    if (!it) {
      selRing.visible = false
      return
    }
    it.group.getWorldPosition(tmpWorldPos)
    selRing.position.set(tmpWorldPos.x, tmpWorldPos.y + 0.004, tmpWorldPos.z)
    const { hx, hz } = getItemHalfExtents(it)
    selRing.scale.set(Math.max(0.65, hx / 0.058), 1, Math.max(0.65, hz / 0.058))
    selRing.visible = true
  }

  const updateWaterVisual = (it: KitchenPropItem) => {
    if (!it.waterMesh || it.waterMinY === undefined || it.waterMaxY === undefined) return
    it.waterMesh.visible = it.fillLevel > 0.02
    it.waterMesh.position.y = THREE.MathUtils.lerp(it.waterMinY, it.waterMaxY, it.fillLevel)
  }

  const updateSoilVisual = (it: KitchenPropItem) => {
    if (!it.soilMat) return
    it.soilMat.color.setRGB(
      THREE.MathUtils.lerp(0.357, 0.145, it.wetSoil),
      THREE.MathUtils.lerp(0.263, 0.100, it.wetSoil),
      THREE.MathUtils.lerp(0.192, 0.065, it.wetSoil)
    )
  }

  const isZoneOpen = (z: SupportZone): boolean => {
    if (!z.requiredOpenId) return true
    if (z.id === 'undersink') {
      return (
        (cabinetry.articulated.get('doorCL')?.openAmount ?? 0) > 0.28 ||
        (cabinetry.articulated.get('doorCR')?.openAmount ?? 0) > 0.28
      )
    }
    return (cabinetry.articulated.get(z.requiredOpenId)?.openAmount ?? 0) > 0.28
  }

  const canGrabItem = (item: KitchenPropItem): boolean => {
    const zId = item.zoneId === 'tray' ? 'counter' : item.zoneId
    const z = zones.find((zz) => zz.id === zId)
    return z ? isZoneOpen(z) : true
  }

  const overlapsObstacle = (wx: number, wy: number, wz: number, hx: number, hz: number, h: number): boolean => {
    for (const ob of fixedObstacles) {
      const ox = wx - hx < ob.maxX && wx + hx > ob.minX
      const oz = wz - hz < ob.maxZ && wz + hz > ob.minZ
      const oy = wy < ob.maxY && wy + h > ob.minY
      if (ox && oz && oy) return true
    }
    return false
  }

  const checkPlacementAt = (
    item: KitchenPropItem,
    z: SupportZone,
    rawX: number,
    rawZ: number
  ): { valid: boolean; zoneId: string; localPos: THREE.Vector3; worldPos: THREE.Vector3 } => {
    const { hx, hz } = getItemHalfExtents(item)
    // Strictly clamp inward by item's rotated half-extents so ZERO edges ever poke through cabinet walls or off ledges!
    const minValidX = z.minX + hx
    const maxValidX = z.maxX - hx
    const minValidZ = z.minZ + hz
    const maxValidZ = z.maxZ - hz

    const fitsInZoneBox = minValidX <= maxValidX && minValidZ <= maxValidZ && item.height <= z.clearHeight
    const lx = fitsInZoneBox ? THREE.MathUtils.clamp(rawX, minValidX, maxValidX) : THREE.MathUtils.clamp(rawX, z.minX, z.maxX)
    const lz = fitsInZoneBox ? THREE.MathUtils.clamp(rawZ, minValidZ, maxValidZ) : THREE.MathUtils.clamp(rawZ, z.minZ, z.maxZ)

    let targetY = z.isLocalSpace ? 0 : z.surfaceY
    let targetZoneId = z.id
    let valid = fitsInZoneBox && isZoneOpen(z)

    const worldPos = z.isLocalSpace
      ? z.parentGroup.localToWorld(new THREE.Vector3(lx, 0, lz))
      : new THREE.Vector3(lx, targetY, lz)

    // Reject counter placement overlapping the open sink basin cutout
    if (
      z.id === 'counter' &&
      worldPos.x + hx > bb.minX + 0.004 &&
      worldPos.x - hx < bb.maxX - 0.004 &&
      worldPos.z + hz > bb.minZ + 0.004 &&
      worldPos.z - hz < bb.maxZ - 0.004
    ) {
      valid = false
    }

    // Reject intersection with fixed fixtures (brass faucet riser, under-sink U-trap & valves!)
    if (valid && overlapsObstacle(worldPos.x, worldPos.y, worldPos.z, hx, hz, item.height)) {
      valid = false
    }

    // Check stacking & strict 3D AABB separation against all other props!
    if (valid) {
      for (const other of propsLib.items) {
        if (other === item || other.removed) continue
        if (item.isTray && other.zoneId === 'tray') continue

        const otherZone = other.zoneId === 'tray' ? 'counter' : other.zoneId
        if (otherZone !== z.id) continue

        other.group.getWorldPosition(tmpOtherWorld)
        const { hx: ohx, hz: ohz } = getItemHalfExtents(other)
        const dx = Math.abs(worldPos.x - tmpOtherWorld.x)
        const dz = Math.abs(worldPos.z - tmpOtherWorld.z)

        // Clean stacking onto flat-topped items (carved wooden tray, plates, tea tins, folded linen!)
        if (
          other.flatTopY !== undefined &&
          !item.isTray &&
          !z.isLocalSpace &&
          dx <= Math.max(0.01, ohx - hx * 0.72) &&
          dz <= Math.max(0.01, ohz - hz * 0.72)
        ) {
          const stackY = tmpOtherWorld.y + other.flatTopY
          if (stackY - z.surfaceY + item.height <= z.clearHeight) {
            targetY = Math.max(targetY, stackY)
            worldPos.y = targetY
            if (other.isTray) targetZoneId = 'tray'
            continue
          }
        }

        // Strict 3D AABB overlap check (with 4 mm physical air margin so nothing ever clips!)
        const pad = 0.004
        const xOverlap = dx < hx + ohx + pad
        const zOverlap = dz < hz + ohz + pad
        const yOverlap = worldPos.y < tmpOtherWorld.y + other.height - 0.006 && worldPos.y + item.height > tmpOtherWorld.y + 0.006
        if (xOverlap && zOverlap && yOverlap) {
          valid = false
          break
        }
      }
    }

    // If dragging the wooden tray itself, also verify none of its carried children collide with neighbors/faucet!
    if (valid && item.isTray) {
      for (const ch of dragTrayChildrenOrig) {
        const cx = worldPos.x + ch.offset.x
        const cy = worldPos.y + ch.offset.y
        const cz = worldPos.z + ch.offset.z
        const { hx: chx, hz: chz } = getItemHalfExtents(ch.item)
        if (overlapsObstacle(cx, cy, cz, chx, chz, ch.item.height)) {
          valid = false
          break
        }
      }
    }

    const localPos = z.isLocalSpace ? new THREE.Vector3(lx, 0, lz) : new THREE.Vector3(worldPos.x, targetY, worldPos.z)
    return { valid, zoneId: targetZoneId, localPos, worldPos }
  }

  const evaluateDropCandidate = (
    item: KitchenPropItem,
    ray: THREE.Ray
  ): { valid: boolean; zoneId: string; localPos: THREE.Vector3; worldPos: THREE.Vector3; waterTarget: KitchenPropItem | null } => {
    // 1. Carrying a filled vessel over any plant pot aims to water it!
    if (item.fillable && item.fillLevel > 0.08) {
      for (const other of propsLib.items) {
        if (!other.isPlant || other.removed || other === item) continue
        other.group.getWorldPosition(tmpOtherWorld)
        tmpPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), tmpOtherWorld.clone().setY(tmpOtherWorld.y + other.height * 0.65))
        if (ray.intersectPlane(tmpPlane, tmpHit)) {
          if (Math.hypot(tmpHit.x - tmpOtherWorld.x, tmpHit.z - tmpOtherWorld.z) < other.radius + 0.065) {
            const pPos = new THREE.Vector3(tmpOtherWorld.x + 0.065, tmpOtherWorld.y + other.height + 0.035, tmpOtherWorld.z)
            return { valid: true, zoneId: item.zoneId, localPos: pPos, worldPos: pPos.clone(), waterTarget: other }
          }
        }
      }
    }

    let bestDist = Infinity
    let bestResult: { valid: boolean; zoneId: string; localPos: THREE.Vector3; worldPos: THREE.Vector3; waterTarget: null } | null = null

    for (const z of zones) {
      if (z.isLocalSpace) z.parentGroup.getWorldPosition(tmpWorldPos)
      else tmpWorldPos.set(0, z.surfaceY, 0)
      const planeY = z.isLocalSpace ? tmpWorldPos.y : z.surfaceY
      tmpPlane.set(new THREE.Vector3(0, 1, 0), -planeY)
      if (!ray.intersectPlane(tmpPlane, tmpHit)) continue

      const dist = ray.origin.distanceTo(tmpHit)
      if (dist > 8 || dist >= bestDist) continue

      let lx = tmpHit.x
      let lz = tmpHit.z
      if (z.isLocalSpace) {
        tmpLocalHit.copy(tmpHit)
        z.parentGroup.worldToLocal(tmpLocalHit)
        lx = tmpLocalHit.x
        lz = tmpLocalHit.z
      }

      if (lx < z.minX || lx > z.maxX || lz < z.minZ || lz > z.maxZ) continue

      // Redirect clicks over the sink basin hole from counter plane to basin zone!
      if (z.id === 'counter' && lx > bb.minX - 0.005 && lx < bb.maxX + 0.005 && lz > bb.minZ - 0.005 && lz < bb.maxZ + 0.005) {
        continue
      }

      const checked = checkPlacementAt(item, z, lx, lz)
      bestDist = dist
      bestResult = { ...checked, waterTarget: null }
    }

    if (bestResult) return bestResult
    return {
      valid: false,
      zoneId: dragOrigZone,
      localPos: dragOrigPos.clone(),
      worldPos: dragItem ? dragItem.group.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(),
      waterTarget: null,
    }
  }

  const spillFromVessel = (
    item: KitchenPropItem,
    fractionToSpill: number,
    surfaceY: number,
    landingKind: 'plant' | 'sink' | 'puddle',
    vx = 0,
    vz = 0
  ) => {
    if (!item.fillable || item.fillLevel <= 0.02) return
    const actual = Math.min(item.fillLevel, fractionToSpill)
    item.fillLevel = Math.max(0, item.fillLevel - actual)
    updateWaterVisual(item)
    item.group.getWorldPosition(tmpRimWorld)
    tmpRimWorld.y += item.height * 0.92
    waterSys.spawnSpill(tmpRimWorld, actual, surfaceY, landingKind, vx, vz)
    audio.playWaterPour()
  }

  const restoreItems = (saved: SavedItemState[]) => {
    for (const s of saved) {
      let item = propsLib.items.find((x) => x.id === s.id)
      if (!item && !s.removed) {
        item = propsLib.createExtraItem(s.kind, s.id)
      }
      if (!item) continue
      item.removed = Boolean(s.removed)
      item.group.visible = !item.removed
      if (!item.removed) {
        attachItemToZone(item, s.zoneId)
        item.group.position.set(s.x, s.y, s.z)
        item.group.rotation.y = s.rotY
        item.group.rotation.z = 0
        item.fillLevel = s.fillLevel ?? 0
        item.wetSoil = s.wetSoil ?? 0
        updateWaterVisual(item)
        updateSoilVisual(item)
      }
    }
    syncSelectionRing()
  }

  return {
    zones,
    getSelectedItem: () => propsLib.items.find((x) => x.id === selectedId && !x.removed) ?? null,
    selectItem: (id) => {
      selectedId = id
      syncSelectionRing()
    },
    cycleSelection: (dir = 1) => {
      const visible = propsLib.items.filter((x) => !x.removed)
      if (visible.length === 0) return null
      const idx = visible.findIndex((x) => x.id === selectedId)
      const next = visible[(idx + dir + visible.length) % visible.length]
      selectedId = next.id
      syncSelectionRing()
      return next
    },
    canGrabItem,

    beginDrag: (item) => {
      // Real door/drawer logic: cannot pull an item straight through a closed cabinet door or drawer!
      if (!canGrabItem(item)) {
        audio.playWoodTap(0.55)
        return false
      }
      pourAnim = null
      dragItem = item
      selectedId = item.id
      dragOrigPos.copy(item.group.position)
      dragOrigRotY = item.group.rotation.y
      dragOrigZone = item.zoneId
      dragValid = true
      dragTargetZoneId = item.zoneId
      dragTargetPos.copy(item.group.position)
      waterPlantTarget = null
      pourSinkTarget = false
      hasPrevDragWorld = false
      dragSpeedAccum = 0
      dragTrayChildrenOrig = []
      if (item.isTray) {
        for (const child of propsLib.items) {
          if (child !== item && child.zoneId === 'tray' && !child.removed) {
            dragTrayChildrenOrig.push({
              item: child,
              offset: child.group.position.clone().sub(item.group.position),
            })
          }
        }
      }

      if (item.group.parent !== worldContainer) {
        item.group.getWorldPosition(tmpWorldPos)
        worldContainer.add(item.group)
        item.group.position.copy(tmpWorldPos)
      }

      const { hx, hz } = getItemHalfExtents(item)
      ghostMesh.scale.set(Math.max(0.65, hx / 0.05), 1, Math.max(0.65, hz / 0.05))
      ghostMesh.visible = true
      syncSelectionRing()
      return true
    },

    updateDragRay: (ray) => {
      if (!dragItem) return
      const res = evaluateDropCandidate(dragItem, ray)
      dragValid = res.valid
      dragTargetZoneId = res.zoneId
      dragTargetPos.copy(res.localPos)
      waterPlantTarget = res.waterTarget
      pourSinkTarget = Boolean(!res.waterTarget && dragItem.fillable && dragItem.fillLevel > 0.08 && res.zoneId === 'basin')

      const hoverLift = res.waterTarget ? 0.015 : 0.030
      const nextX = res.worldPos.x
      const nextY = res.worldPos.y + hoverLift
      const nextZ = res.worldPos.z

      // Detect rapid / jerky movement of a full water cup -> water sloshes & drops out onto surface below!
      if (hasPrevDragWorld) {
        const vx = (nextX - prevDragWorld.x) * 28
        const vz = (nextZ - prevDragWorld.z) * 28
        const horizSpeed = Math.hypot(vx, vz)

        if (dragItem.fillable && dragItem.fillLevel > 0.35 && horizSpeed > 1.85) {
          dragSpeedAccum += horizSpeed * 0.028
          if (dragSpeedAccum > 1.0) {
            dragSpeedAccum = 0
            const surfaceY = res.zoneId === 'floor' ? 0.0 : res.zoneId === 'basin' ? bb.floorY : 0.81
            const kind = res.zoneId === 'basin' ? 'sink' : 'puddle'
            spillFromVessel(dragItem, 0.16, surfaceY, kind, vx * 0.25, vz * 0.25)
          }
        }
        // Subtle inertia tilt when moving filled vessels!
        const tiltFromMove = dragItem.fillable && dragItem.fillLevel > 0.05 ? THREE.MathUtils.clamp(-vx * 0.05, -0.22, 0.22) : 0
        dragItem.group.rotation.z = res.waterTarget || pourSinkTarget ? -0.58 : tiltFromMove

        // Dragging a linen cloth or scrub brush wipes away wet puddles cleanly!
        if (dragItem.isWiper) {
          waterSys.wipePuddlesNear(nextX, res.worldPos.y, nextZ, Math.max(dragItem.halfX, dragItem.halfZ) + 0.04)
        }
      }
      prevDragWorld.set(nextX, nextY, nextZ)
      hasPrevDragWorld = true

      dragItem.group.position.set(nextX, nextY, nextZ)
      if (dragItem.isTray) {
        for (const ch of dragTrayChildrenOrig) {
          ch.item.group.position.copy(dragItem.group.position).add(ch.offset)
        }
      }

      ghostMesh.position.set(res.worldPos.x, res.worldPos.y + 0.004, res.worldPos.z)
      ghostMat.color.set(res.waterTarget || pourSinkTarget ? '#58c4f6' : res.valid ? '#4ad47a' : '#e05252')
      ghostMesh.visible = true
      syncSelectionRing()
    },

    rotateDragging: (deltaRad) => {
      const target = dragItem ?? propsLib.items.find((x) => x.id === selectedId && !x.removed)
      if (!target) return
      const prevRot = target.group.rotation.y
      target.group.rotation.y += deltaRad
      // If rotating in place (not dragging), verify rotated AABB still fits without intersecting neighbors!
      if (!dragItem) {
        const zId = target.zoneId === 'tray' ? 'counter' : target.zoneId
        const z = zones.find((zz) => zz.id === zId)
        if (z) {
          const check = checkPlacementAt(target, z, target.group.position.x, target.group.position.z)
          if (!check.valid) {
            target.group.rotation.y = prevRot
            audio.playWoodTap(0.45)
            return
          }
          target.group.position.copy(check.localPos)
        }
        syncSelectionRing()
        onPersist(serializeItems())
      }
    },

    nudgeSelected: (dx, dz) => {
      const it = propsLib.items.find((x) => x.id === selectedId && !x.removed)
      if (!it || !canGrabItem(it)) return
      const zId = it.zoneId === 'tray' ? 'counter' : it.zoneId
      const z = zones.find((zz) => zz.id === zId)
      if (!z) return
      const nextX = it.group.position.x + dx
      const nextZ = it.group.position.z + dz
      const check = checkPlacementAt(it, z, nextX, nextZ)
      if (!check.valid) {
        audio.playWoodTap(0.4)
        return
      }
      pushUndo()
      const deltaX = check.localPos.x - it.group.position.x
      const deltaZ = check.localPos.z - it.group.position.z
      it.group.position.copy(check.localPos)
      if (it.isTray) {
        for (const child of propsLib.items) {
          if (child.zoneId === 'tray' && !child.removed) {
            child.group.position.x += deltaX
            child.group.position.z += deltaZ
          }
        }
      }
      if (it.isWiper) {
        it.group.getWorldPosition(tmpWorldPos)
        waterSys.wipePuddlesNear(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z, it.radius + 0.04)
      }
      syncSelectionRing()
      onPersist(serializeItems())
    },

    pourSelected: () => {
      const it = propsLib.items.find((x) => x.id === selectedId && !x.removed)
      if (!it || !it.fillable || it.fillLevel <= 0.03) return false
      pushUndo()
      it.group.getWorldPosition(tmpWorldPos)
      const isOverSink =
        tmpWorldPos.x > bb.minX && tmpWorldPos.x < bb.maxX && tmpWorldPos.z > bb.minZ && tmpWorldPos.z < bb.maxZ
      let nearbyPlant: KitchenPropItem | null = null
      for (const other of propsLib.items) {
        if (other.isPlant && !other.removed && other !== it) {
          other.group.getWorldPosition(tmpOtherWorld)
          if (Math.hypot(tmpOtherWorld.x - tmpWorldPos.x, tmpOtherWorld.z - tmpWorldPos.z) < 0.22) {
            nearbyPlant = other
            break
          }
        }
      }
      const surfaceY = isOverSink ? bb.floorY : tmpWorldPos.y
      pourAnim = {
        item: it,
        time: 0,
        duration: 0.72,
        surfaceY,
        landingKind: nearbyPlant ? 'plant' : isOverSink ? 'sink' : 'puddle',
        plantTarget: nearbyPlant,
      }
      return true
    },

    endDrag: () => {
      if (!dragItem) return
      ghostMesh.visible = false
      dragItem.group.rotation.z = 0

      if (waterPlantTarget && dragItem.fillable && dragItem.fillLevel > 0.08) {
        pushUndo()
        waterPlantTarget.group.getWorldPosition(tmpOtherWorld)
        spillFromVessel(dragItem, 0.50, tmpOtherWorld.y + waterPlantTarget.height * 0.55, 'plant')
        waterPlantTarget.wetSoil = Math.min(1, waterPlantTarget.wetSoil + 0.65)
        updateSoilVisual(waterPlantTarget)
        attachItemToZone(dragItem, dragOrigZone === 'tray' ? 'counter' : dragOrigZone)
        dragItem.zoneId = dragOrigZone
        dragItem.group.position.copy(dragOrigPos)
        dragItem.group.rotation.y = dragOrigRotY
        onPersist(serializeItems())
      } else if (pourSinkTarget && dragItem.fillable && dragItem.fillLevel > 0.08) {
        pushUndo()
        const poured = dragItem.fillLevel
        spillFromVessel(dragItem, poured, bb.floorY, 'sink')
        waterSys.addPourWater(poured)
        attachItemToZone(dragItem, dragOrigZone === 'tray' ? 'counter' : dragOrigZone)
        dragItem.zoneId = dragOrigZone
        dragItem.group.position.copy(dragOrigPos)
        dragItem.group.rotation.y = dragOrigRotY
        onPersist(serializeItems())
      } else if (dragValid) {
        pushUndo()
        const dropHeight = Math.abs(dragOrigPos.y - dragTargetPos.y)
        attachItemToZone(dragItem, dragTargetZoneId === 'tray' ? 'counter' : dragTargetZoneId)
        dragItem.zoneId = dragTargetZoneId
        dragItem.group.position.copy(dragTargetPos)

        // Dropping a filled cup onto the floor OR from a significant height spills water out!
        if (dragItem.fillable && dragItem.fillLevel > 0.15 && (dragTargetZoneId === 'floor' || dropHeight > 0.45)) {
          const surfaceY = dragTargetZoneId === 'floor' ? 0.0 : dragTargetZoneId === 'basin' ? bb.floorY : dragTargetPos.y
          spillFromVessel(dragItem, dragItem.fillLevel * 0.72, surfaceY, dragTargetZoneId === 'basin' ? 'sink' : 'puddle')
        }

        if (dragItem.isTray) {
          for (const ch of dragTrayChildrenOrig) {
            ch.item.group.position.copy(dragTargetPos).add(ch.offset)
          }
        }
        audio.playItemPlace(dragItem.materialSound)
        onPersist(serializeItems())
      } else {
        // Dropping a full cup onto an INVALID / blocked spot spills splash water where it bumped & snaps back!
        if (dragItem.fillable && dragItem.fillLevel > 0.12) {
          dragItem.group.getWorldPosition(tmpWorldPos)
          const landY = tmpWorldPos.y > 0.75 ? 0.81 : 0.0
          spillFromVessel(dragItem, Math.min(0.45, dragItem.fillLevel), landY, 'puddle')
        }
        attachItemToZone(dragItem, dragOrigZone === 'tray' ? 'counter' : dragOrigZone)
        dragItem.zoneId = dragOrigZone
        dragItem.group.position.copy(dragOrigPos)
        dragItem.group.rotation.y = dragOrigRotY
        if (dragItem.isTray) {
          for (const ch of dragTrayChildrenOrig) {
            ch.item.group.position.copy(dragOrigPos).add(ch.offset)
          }
        }
        audio.playWoodTap(0.6)
      }

      dragItem = null
      waterPlantTarget = null
      pourSinkTarget = false
      dragTrayChildrenOrig = []
      hasPrevDragWorld = false
      syncSelectionRing()
    },

    cancelDrag: () => {
      if (!dragItem) return
      ghostMesh.visible = false
      dragItem.group.rotation.z = 0
      attachItemToZone(dragItem, dragOrigZone === 'tray' ? 'counter' : dragOrigZone)
      dragItem.zoneId = dragOrigZone
      dragItem.group.position.copy(dragOrigPos)
      dragItem.group.rotation.y = dragOrigRotY
      if (dragItem.isTray) {
        for (const ch of dragTrayChildrenOrig) {
          ch.item.group.position.copy(dragOrigPos).add(ch.offset)
        }
      }
      dragItem = null
      waterPlantTarget = null
      pourSinkTarget = false
      dragTrayChildrenOrig = []
      hasPrevDragWorld = false
      syncSelectionRing()
    },

    isDragging: () => dragItem !== null,

    update: (dt) => {
      if (!pourAnim) return
      pourAnim.time += dt
      const u = Math.min(1, pourAnim.time / pourAnim.duration)
      const tilt = Math.sin(u * Math.PI) * -0.92
      pourAnim.item.group.rotation.z = tilt
      if (u > 0.25 && u < 0.75 && pourAnim.item.fillLevel > 0.02) {
        const dropFrac = Math.min(pourAnim.item.fillLevel, dt * 1.9)
        pourAnim.item.fillLevel = Math.max(0, pourAnim.item.fillLevel - dropFrac)
        updateWaterVisual(pourAnim.item)
        pourAnim.item.group.getWorldPosition(tmpRimWorld)
        tmpRimWorld.y += pourAnim.item.height * 0.75
        tmpRimWorld.x -= 0.045
        waterSys.spawnSpill(tmpRimWorld, dropFrac * 1.8, pourAnim.surfaceY, pourAnim.landingKind, -0.06, 0.04)
        if (pourAnim.plantTarget) {
          pourAnim.plantTarget.wetSoil = Math.min(1, pourAnim.plantTarget.wetSoil + dt * 1.4)
          updateSoilVisual(pourAnim.plantTarget)
        }
      }
      if (u >= 1) {
        pourAnim.item.group.rotation.z = 0
        pourAnim = null
        onPersist(serializeItems())
      }
    },

    addExtraItem: (kind) => {
      pushUndo()
      const id = `extra-${kind}-${extraCounter++}-${Date.now().toString(36).slice(-3)}`
      const item = propsLib.createExtraItem(kind, id)
      const counterZ = zones.find((z) => z.id === 'counter')!
      // Search clean non-overlapping open counter slots so newly spawned items NEVER clip existing ones!
      const candidateSpots: Array<[number, number]> = [
        [-0.02, 0.45],
        [-0.14, 0.46],
        [0.04, 0.46],
        [0.63, 0.44],
        [-0.56, 0.46],
        [0.62, 0.36],
        [-0.28, 0.46],
      ]
      let placed = false
      for (const [cx, cz] of candidateSpots) {
        const check = checkPlacementAt(item, counterZ, cx, cz)
        if (check.valid) {
          item.group.position.copy(check.localPos)
          attachItemToZone(item, check.zoneId)
          placed = true
          break
        }
      }
      if (!placed) {
        // Fallback to clean floor spot in front of counter
        const floorZ = zones.find((z) => z.id === 'floor')!
        const fCheck = checkPlacementAt(item, floorZ, ((extraCounter % 7) - 3) * 0.22, 0.95)
        item.group.position.copy(fCheck.localPos)
        attachItemToZone(item, 'floor')
      }
      selectedId = item.id
      audio.playItemPlace(item.materialSound)
      syncSelectionRing()
      onPersist(serializeItems())
      return item
    },

    removeSelectedItem: () => {
      const it = propsLib.items.find((x) => x.id === selectedId && !x.removed)
      if (!it) return false
      pushUndo()
      it.removed = true
      it.group.visible = false
      selectedId = null
      syncSelectionRing()
      onPersist(serializeItems())
      return true
    },

    undo: () => {
      const prev = undoStack.pop()
      if (!prev) return false
      redoStack.push(serializeItems())
      restoreItems(prev)
      onPersist(prev)
      return true
    },

    redo: () => {
      const next = redoStack.pop()
      if (!next) return false
      undoStack.push(serializeItems())
      restoreItems(next)
      onPersist(next)
      return true
    },

    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,

    getVesselUnderSpout: (spoutWorld) => {
      for (const it of propsLib.items) {
        if (!it.fillable || it.removed) continue
        it.group.getWorldPosition(tmpWorldPos)
        const d = Math.hypot(tmpWorldPos.x - spoutWorld.x, tmpWorldPos.z - spoutWorld.z)
        if (d < Math.max(0.055, it.radius) && tmpWorldPos.y < spoutWorld.y - 0.02) {
          return {
            rimY: tmpWorldPos.y + it.height,
            fillLevel: it.fillLevel,
            addFill: (delta) => {
              it.fillLevel = Math.min(1, it.fillLevel + delta)
              updateWaterVisual(it)
            },
          }
        }
      }
      return null
    },

    serializeItems,
    restoreItems,

    resetAllItems: () => {
      pourAnim = null
      undoStack.length = 0
      redoStack.length = 0
      for (const it of propsLib.items) {
        if (it.id.startsWith('extra-')) {
          it.removed = true
          it.group.visible = false
        } else {
          it.removed = false
          it.group.visible = true
          attachItemToZone(it, it.defaultZoneId)
          it.group.position.copy(it.defaultPos)
          it.group.rotation.y = it.defaultRotY
          it.group.rotation.z = 0
          it.fillLevel = 0
          it.wetSoil = 0
          updateWaterVisual(it)
          updateSoilVisual(it)
        }
      }
      selectedId = null
      syncSelectionRing()
    },

    dispose: () => {
      selRingGeo.dispose()
      selRingMat.dispose()
      ghostGeo.dispose()
      ghostMat.dispose()
    },
  }
}
