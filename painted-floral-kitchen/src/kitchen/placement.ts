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
  beginDrag: (item: KitchenPropItem, grabWorldPoint?: THREE.Vector3) => boolean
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

function getItemHalfExtents(item: KitchenPropItem): { hx: number; hz: number } {
  const c = Math.abs(Math.cos(item.group.rotation.y))
  const s = Math.abs(Math.sin(item.group.rotation.y))
  return {
    hx: item.halfX * c + item.halfZ * s,
    hz: item.halfX * s + item.halfZ * c,
  }
}

/**
 * Full 3D kitchen item placement with:
 * - 1:1 mouse-sticky hand carrying (follows mouse smoothly everywhere, never freezes or jumps upward!)
 * - Automatic lift-over clearance so dragged dishes rise UP & OVER other dishes, plants & faucet (zero clipping!)
 * - Open-only zone targeting (closed doors/drawers never hijack rays; front-aperture targeting for open shelves)
 * - Strict rotated 3D AABB + fixed-fixture obstacle collision (faucet, U-trap, walls, closed doors)
 * - Real water slosh/drop spill physics, pouring animation, puddle wiping, and Undo/Redo
 */
export function createItemPlacementSystem(
  scene: THREE.Scene,
  cabinetry: KitchenCabinetryHandle,
  propsLib: PropsLibraryHandle,
  waterSys: KitchenWaterHandle,
  audio: KitchenAudio,
  onPersist: (items: SavedItemState[]) => void,
  onHotWaterSplash?: (worldPos: THREE.Vector3) => void
): ItemPlacementHandle {
  const worldContainer = new THREE.Group()
  worldContainer.name = 'movable-kitchen-props'
  scene.add(worldContainer)

  const ub = cabinetry.upperCabinetBounds
  const bb = cabinetry.basinBounds
  const shelfBotY = ub.minY + 0.018
  const shelf1Y = ub.shelfYs[0] + 0.008
  const shelf2Y = ub.shelfYs[1] + 0.008

  // Solid fixed-fixture obstacle colliders (items never clip into brass faucet or under-sink plumbing!)
  const fixedObstacles: ObstacleBox[] = [
    { minX: 0.295, maxX: 0.395, minY: 0.80, maxY: 1.19, minZ: 0.045, maxZ: 0.155 },
    { minX: 0.285, maxX: 0.375, minY: 0.36, maxY: 0.65, minZ: 0.02, maxZ: 0.33 },
    { minX: 0.18, maxX: 0.26, minY: 0.28, maxY: 0.42, minZ: 0.01, maxZ: 0.09 },
    { minX: 0.41, maxX: 0.49, minY: 0.28, maxY: 0.42, minZ: 0.01, maxZ: 0.09 },
  ]

  const zones: SupportZone[] = [
    // Dedicated cast-iron stove burner grates (y = 0.838 m) on the left counter wing!
    { id: 'stoveLeft', minX: -2.14, maxX: -1.87, minZ: 0.16, maxZ: 0.45, surfaceY: 0.838, clearHeight: 0.56, parentGroup: worldContainer },
    { id: 'stoveRight', minX: -1.85, maxX: -1.58, minZ: 0.16, maxZ: 0.45, surfaceY: 0.838, clearHeight: 0.56, parentGroup: worldContainer },
    // Continuous wall-to-wall countertop from left wall (-2.42) to right wall (+2.42)!
    { id: 'counter', minX: -2.42, maxX: 2.42, minZ: 0.026, maxZ: 0.562, surfaceY: 0.81, clearHeight: 0.68, parentGroup: worldContainer },
    { id: 'basin', minX: bb.minX + 0.006, maxX: bb.maxX - 0.006, minZ: bb.minZ + 0.006, maxZ: bb.maxZ - 0.006, surfaceY: bb.floorY + 0.002, clearHeight: 0.36, parentGroup: worldContainer },
    { id: 'cabinetTop', minX: ub.minX + 0.025, maxX: ub.maxX - 0.025, minZ: 0.025, maxZ: ub.depth - 0.01, surfaceY: ub.maxY + 0.018, clearHeight: 0.58, parentGroup: worldContainer },
    // Left & right wall-to-wall cottage lower oak pot-rack shelves + floating oak wall shelves!
    { id: 'leftLowerShelf', minX: -2.35, maxX: -0.76, minZ: 0.085, maxZ: 0.495, surfaceY: 0.253, clearHeight: 0.43, parentGroup: worldContainer },
    { id: 'rightLowerShelf', minX: 0.78, maxX: 2.35, minZ: 0.085, maxZ: 0.495, surfaceY: 0.253, clearHeight: 0.43, parentGroup: worldContainer },
    { id: 'leftWallShelf', minX: -2.33, maxX: -1.64, minZ: 0.025, maxZ: 0.228, surfaceY: 1.494, clearHeight: 0.52, parentGroup: worldContainer },
    { id: 'rightWallShelf', minX: 1.70, maxX: 2.34, minZ: 0.025, maxZ: 0.228, surfaceY: 1.494, clearHeight: 0.52, parentGroup: worldContainer },
    { id: 'floor', minX: -2.34, maxX: 2.34, minZ: 0.64, maxZ: 2.05, surfaceY: 0.0, clearHeight: 1.8, parentGroup: worldContainer },

    // Upper cabinet shelves (4 bays × 3 levels)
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

  const zoneById = new Map<string, SupportZone>(zones.map((z) => [z.id, z]))
  const interiorZones = zones.filter((z) => Boolean(z.requiredOpenId))

  const attachItemToZone = (item: KitchenPropItem, zoneId: string) => {
    item.zoneId = zoneId
    const z = zoneById.get(zoneId === 'tray' ? 'counter' : zoneId)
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
    opacity: 0.78,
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
  let grabOffsetX = 0
  let grabOffsetY = 0.05
  let dragValid = false
  let dragTargetZoneId = 'counter'
  const dragTargetPos = new THREE.Vector3()
  const dragVisualTarget = new THREE.Vector3()
  let dragTiltTarget = 0
  let waterPlantTarget: KitchenPropItem | null = null
  let pourSinkTarget = false
  let dragTrayChildrenOrig: Array<{ item: KitchenPropItem; offset: THREE.Vector3 }> = []
  let prevDragWorld = new THREE.Vector3()
  let hasPrevDragWorld = false
  let dragSpeedAccum = 0
  let extraCounter = 1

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
  const upVec = new THREE.Vector3(0, 1, 0)
  const zVec = new THREE.Vector3(0, 0, 1)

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
    const z = zoneById.get(zId)
    return z ? isZoneOpen(z) : true
  }

  /**
   * Computes highest blocking topY at (wx, wz) across fixed fixtures & other props on the same level,
   * so while dragging the item naturally lifts UP & OVER obstacles instead of ever passing through them!
   */
  const computeOverObstacleY = (
    item: KitchenPropItem,
    wx: number,
    baseY: number,
    wz: number
  ): { blocked: boolean; clearTopY: number } => {
    const { hx, hz } = getItemHalfExtents(item)
    let blocked = false
    let clearTopY = baseY

    for (const ob of fixedObstacles) {
      const ox = wx - hx < ob.maxX + 0.006 && wx + hx > ob.minX - 0.006
      const oz = wz - hz < ob.maxZ + 0.006 && wz + hz > ob.minZ - 0.006
      const oy = baseY < ob.maxY && baseY + item.height > ob.minY
      if (ox && oz && oy) {
        blocked = true
        clearTopY = Math.max(clearTopY, ob.maxY)
      }
    }

    for (const other of propsLib.items) {
      if (other === item || other.removed) continue
      if (item.isTray && other.zoneId === 'tray') continue
      other.group.getWorldPosition(tmpOtherWorld)
      const { hx: ohx, hz: ohz } = getItemHalfExtents(other)
      const pad = 0.006
      const dx = Math.abs(wx - tmpOtherWorld.x)
      const dz = Math.abs(wz - tmpOtherWorld.z)
      if (dx < hx + ohx + pad && dz < hz + ohz + pad) {
        const otherTop = tmpOtherWorld.y + other.height
        if (baseY < otherTop - 0.006 && baseY + item.height > tmpOtherWorld.y + 0.006) {
          blocked = true
          clearTopY = Math.max(clearTopY, otherTop)
        }
      }
    }

    return { blocked, clearTopY }
  }

  const checkPlacementAt = (
    item: KitchenPropItem,
    z: SupportZone,
    rawX: number,
    rawZ: number
  ): { valid: boolean; zoneId: string; localPos: THREE.Vector3; worldPos: THREE.Vector3; carryY: number } => {
    const { hx, hz } = getItemHalfExtents(item)
    const minValidX = z.minX + hx
    const maxValidX = z.maxX - hx
    const minValidZ = z.minZ + hz
    const maxValidZ = z.maxZ - hz

    const effectiveClearH =
      z.id === 'counter' && rawX + hx > ub.minX && rawX - hx < ub.maxX && rawZ - hz < ub.depth + 0.02
        ? 0.42
        : z.clearHeight
    const fitsInZoneBox = minValidX <= maxValidX && minValidZ <= maxValidZ && item.height <= effectiveClearH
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

    // Check clean flat-top stacking (tray, plates, tea tins, linen) first
    if (valid && !z.isLocalSpace) {
      for (const other of propsLib.items) {
        if (other === item || other.removed) continue
        if (item.isTray && other.zoneId === 'tray') continue
        const otherZone = other.zoneId === 'tray' ? 'counter' : other.zoneId
        if (otherZone !== z.id) continue

        other.group.getWorldPosition(tmpOtherWorld)
        const { hx: ohx, hz: ohz } = getItemHalfExtents(other)
        const dx = Math.abs(worldPos.x - tmpOtherWorld.x)
        const dz = Math.abs(worldPos.z - tmpOtherWorld.z)

        if (
          other.flatTopY !== undefined &&
          !item.isTray &&
          dx <= Math.max(0.01, ohx - hx * 0.72) &&
          dz <= Math.max(0.01, ohz - hz * 0.72)
        ) {
          const stackY = tmpOtherWorld.y + other.flatTopY
          if (stackY - z.surfaceY + item.height <= z.clearHeight) {
            targetY = Math.max(targetY, stackY)
            worldPos.y = targetY
            if (other.isTray) targetZoneId = 'tray'
          }
        }
      }
    }

    // Check collisions against fixtures & neighboring props; compute lift-over carry height!
    const obs = computeOverObstacleY(item, worldPos.x, worldPos.y, worldPos.z)
    if (obs.blocked) valid = false

    // Also verify tray children don't collide when carrying the wooden tray
    if (valid && item.isTray) {
      for (const ch of dragTrayChildrenOrig) {
        const cx = worldPos.x + ch.offset.x
        const cy = worldPos.y + ch.offset.y
        const cz = worldPos.z + ch.offset.z
        const chObs = computeOverObstacleY(ch.item, cx, cy, cz)
        if (chObs.blocked) {
          valid = false
          break
        }
      }
    }

    // Visual carry Y: float gently 1.8 cm above clear surface, OR lift UP & OVER any obstacle so zero clipping occurs!
    const carryY = obs.blocked
      ? Math.min(z.surfaceY + z.clearHeight - item.height + 0.14, obs.clearTopY + 0.022)
      : worldPos.y + 0.018

    const localPos = z.isLocalSpace ? new THREE.Vector3(lx, 0, lz) : new THREE.Vector3(worldPos.x, targetY, worldPos.z)
    return { valid, zoneId: targetZoneId, localPos, worldPos, carryY }
  }

  /**
   * Mouse-sticky 3D ray targeting:
   * 1. Filled vessel over a plant pot -> water hover pose!
   * 2. Open interior bay (open shelf or open drawer) hit via its visible front aperture or floor plane!
   * 3. Sink basin cutout (hits basin floor cleanly when cursor is over the sink opening!)
   * 4. Stone countertop (when ray angles down onto counter surface)
   * 5. Upper cabinet top (only when cursor is aimed up at the top rim band y >= 1.98!)
   * 6. Plank floor (when ray hits floor in front of cabinet)
   * 7. Mid-air free carry plane (z = 0.64, cleanly in front of closed cabinets!) -> item ALWAYS sticks to mouse!
   */
  const evaluateDropCandidate = (
    item: KitchenPropItem,
    ray: THREE.Ray
  ): {
    valid: boolean
    zoneId: string
    localPos: THREE.Vector3
    worldPos: THREE.Vector3
    carryPos: THREE.Vector3
    waterTarget: KitchenPropItem | null
  } => {
    // 1. Carrying a filled vessel directly over any plant pot OR another fillable dish aims to pour water into it!
    if (item.fillable && item.fillLevel > 0.08) {
      for (const other of propsLib.items) {
        const canReceive = other.isPlant || (other.fillable && other.fillLevel < 0.96)
        if (!canReceive || other.removed || other === item) continue
        other.group.getWorldPosition(tmpOtherWorld)
        tmpPlane.setFromNormalAndCoplanarPoint(zVec, tmpOtherWorld)
        if (ray.intersectPlane(tmpPlane, tmpHit)) {
          if (
            Math.abs(tmpHit.x - tmpOtherWorld.x) < other.radius + 0.055 &&
            tmpHit.y >= tmpOtherWorld.y &&
            tmpHit.y <= tmpOtherWorld.y + other.height + 0.11
          ) {
            const pPos = new THREE.Vector3(tmpOtherWorld.x + 0.065, tmpOtherWorld.y + other.height + 0.03, tmpOtherWorld.z)
            return {
              valid: true,
              zoneId: item.zoneId,
              localPos: pPos,
              worldPos: tmpOtherWorld.clone().setY(tmpOtherWorld.y + 0.004),
              carryPos: pPos.clone(),
              waterTarget: other,
            }
          }
        }
      }
    }

    // 2. Check ONLY OPEN interior zones (open upper shelves, open base shelves, open drawers) via their front opening!
    let bestOpenDist = Infinity
    let bestOpenHit: { z: SupportZone; lx: number; lz: number } | null = null
    for (const z of interiorZones) {
      if (!isZoneOpen(z)) continue
      if (z.isLocalSpace) {
        // Open drawer: intersect its horizontal bottom plane in world space
        z.parentGroup.getWorldPosition(tmpWorldPos)
        tmpPlane.set(upVec, -tmpWorldPos.y)
        if (ray.direction.y < -0.02 && ray.intersectPlane(tmpPlane, tmpHit)) {
          tmpLocalHit.copy(tmpHit)
          z.parentGroup.worldToLocal(tmpLocalHit)
          if (tmpLocalHit.x >= z.minX && tmpLocalHit.x <= z.maxX && tmpLocalHit.z >= z.minZ && tmpLocalHit.z <= z.maxZ) {
            const d = ray.origin.distanceTo(tmpHit)
            if (d < bestOpenDist) {
              bestOpenDist = d
              bestOpenHit = { z, lx: tmpLocalHit.x, lz: tmpLocalHit.z }
            }
          }
        }
      } else {
        // Open shelf bay: test front aperture vertical plane (z = z.maxZ) so upper shelves work even above eye height!
        tmpPlane.set(zVec, -z.maxZ)
        if (ray.intersectPlane(tmpPlane, tmpHit)) {
          if (
            tmpHit.x >= z.minX &&
            tmpHit.x <= z.maxX &&
            tmpHit.y >= z.surfaceY - 0.01 &&
            tmpHit.y <= z.surfaceY + z.clearHeight
          ) {
            const d = ray.origin.distanceTo(tmpHit)
            if (d < bestOpenDist) {
              bestOpenDist = d
              // Place neatly mid-depth inside the open shelf bay
              const midZ = (z.minZ + z.maxZ) * 0.52
              bestOpenHit = { z, lx: tmpHit.x, lz: midZ }
            }
          }
        }
      }
    }
    if (bestOpenHit) {
      const checked = checkPlacementAt(item, bestOpenHit.z, bestOpenHit.lx, bestOpenHit.lz)
      return {
        ...checked,
        carryPos: new THREE.Vector3(checked.worldPos.x, checked.carryY, checked.worldPos.z),
        waterTarget: null,
      }
    }

    // 3. Upper cabinet top (y in [1.96, 2.38]) & Left/Right Floating Wall Shelves (y in [1.45, 1.94])!
    const capTopZ = zoneById.get('cabinetTop')!
    const leftWallZ = zoneById.get('leftWallShelf')!
    const rightWallZ = zoneById.get('rightWallShelf')!
    tmpPlane.set(zVec, -0.16)
    if (ray.intersectPlane(tmpPlane, tmpHit)) {
      if (tmpHit.x >= capTopZ.minX && tmpHit.x <= capTopZ.maxX && tmpHit.y >= 1.96 && tmpHit.y <= 2.38) {
        const checked = checkPlacementAt(item, capTopZ, tmpHit.x, 0.16)
        return {
          ...checked,
          carryPos: new THREE.Vector3(checked.worldPos.x, checked.carryY, checked.worldPos.z),
          waterTarget: null,
        }
      }
      if (tmpHit.x >= leftWallZ.minX && tmpHit.x <= leftWallZ.maxX && tmpHit.y >= 1.44 && tmpHit.y <= 1.92) {
        const checked = checkPlacementAt(item, leftWallZ, tmpHit.x, 0.125)
        return {
          ...checked,
          carryPos: new THREE.Vector3(checked.worldPos.x, checked.carryY, checked.worldPos.z),
          waterTarget: null,
        }
      }
      if (tmpHit.x >= rightWallZ.minX && tmpHit.x <= rightWallZ.maxX && tmpHit.y >= 1.44 && tmpHit.y <= 1.92) {
        const checked = checkPlacementAt(item, rightWallZ, tmpHit.x, 0.125)
        return {
          ...checked,
          carryPos: new THREE.Vector3(checked.worldPos.x, checked.carryY, checked.worldPos.z),
          waterTarget: null,
        }
      }
    }

    // 4. Countertop & Sink Basin:
    //    Check BOTH downward horizontal hit (for high/angled camera views) AND counter-depth vertical band (z = 0.28)
    //    so shallow eye-level front camera views track the mouse 1:1 across the entire wall-to-wall counter & into the sink!
    const counterZ = zoneById.get('counter')!
    const stoveLeftZ = zoneById.get('stoveLeft')!
    const stoveRightZ = zoneById.get('stoveRight')!
    const basinZ = zoneById.get('basin')!
    const leftLowZ = zoneById.get('leftLowerShelf')!
    const rightLowZ = zoneById.get('rightLowerShelf')!

    const checkCounterOrStove = (cx: number, cz: number) => {
      // Hovering over the 2-burner gas cooktop snaps cookware neatly onto the cast-iron grate centers!
      if (cx >= -2.18 && cx <= -1.54 && cz >= 0.09 && cz <= 0.53) {
        const useLeft = cx < -1.86
        const stZ = useLeft ? stoveLeftZ : stoveRightZ
        const bx = useLeft ? -2.005 : -1.715
        const bz = 0.305
        const snapX = Math.abs(cx - bx) < 0.075 ? bx : cx
        const snapZ = Math.abs(cz - bz) < 0.085 ? bz : cz
        const checked = checkPlacementAt(item, stZ, snapX, snapZ)
        return {
          ...checked,
          carryPos: new THREE.Vector3(checked.worldPos.x, checked.carryY, checked.worldPos.z),
          waterTarget: null,
        }
      }
      const checked = checkPlacementAt(item, counterZ, cx, cz)
      return {
        ...checked,
        carryPos: new THREE.Vector3(checked.worldPos.x, checked.carryY, checked.worldPos.z),
        waterTarget: null,
      }
    }

    // 4a. Horizontal plane hit (exact depth when looking down from Sink/Stove/Room/angled views)
    if (ray.direction.y < -0.01) {
      tmpPlane.set(upVec, -(counterZ.surfaceY + grabOffsetY))
      if (ray.intersectPlane(tmpPlane, tmpHit)) {
        const cx = tmpHit.x - grabOffsetX
        const cz = tmpHit.z
        if (cx >= bb.minX - 0.01 && cx <= bb.maxX + 0.01 && cz >= bb.minZ - 0.06 && cz <= bb.maxZ + 0.06) {
          const checked = checkPlacementAt(item, basinZ, cx, THREE.MathUtils.clamp(cz, basinZ.minZ, basinZ.maxZ))
          return {
            ...checked,
            carryPos: new THREE.Vector3(checked.worldPos.x, checked.carryY, checked.worldPos.z),
            waterTarget: null,
          }
        }
        if (cx >= counterZ.minX && cx <= counterZ.maxX && cz >= counterZ.minZ && cz <= counterZ.maxZ) {
          return checkCounterOrStove(cx, cz)
        }
      }
    }

    // 4b. Front-view counter, stove, sink & open lower pot-rack shelves corridor (z = 0.28 m): tracks mouse 1:1!
    tmpPlane.set(zVec, -0.28)
    if (ray.intersectPlane(tmpPlane, tmpHit)) {
      const vx = tmpHit.x - grabOffsetX
      const vy = tmpHit.y
      // Directly over sink basin opening -> drop straight into the sink under the tap!
      if (vx >= bb.minX - 0.02 && vx <= bb.maxX + 0.02 && vy >= 0.64 && vy <= 1.05) {
        const targetZ = THREE.MathUtils.clamp(0.27 + (0.86 - vy) * 0.45, basinZ.minZ + 0.02, basinZ.maxZ - 0.02)
        const checked = checkPlacementAt(item, basinZ, vx, targetZ)
        return {
          ...checked,
          carryPos: new THREE.Vector3(checked.worldPos.x, checked.carryY, checked.worldPos.z),
          waterTarget: null,
        }
      }
      // Across full wall-to-wall stone countertop (-2.42 .. +2.42) & gas stove grates -> glide smoothly & up/over dishes!
      if (vx >= counterZ.minX && vx <= counterZ.maxX && vy >= 0.76 && vy <= 1.24) {
        const targetZ = THREE.MathUtils.clamp(0.28 + (0.92 - vy) * 0.85, counterZ.minZ + 0.02, counterZ.maxZ - 0.02)
        return checkCounterOrStove(vx, targetZ)
      }
      // Open left & right lower oak pot-rack shelves underneath the counter wings (y in [0.22, 0.66])!
      if (vx >= leftLowZ.minX && vx <= leftLowZ.maxX && vy >= 0.22 && vy <= 0.66) {
        const checked = checkPlacementAt(item, leftLowZ, vx, 0.29)
        return {
          ...checked,
          carryPos: new THREE.Vector3(checked.worldPos.x, checked.carryY, checked.worldPos.z),
          waterTarget: null,
        }
      }
      if (vx >= rightLowZ.minX && vx <= rightLowZ.maxX && vy >= 0.22 && vy <= 0.66) {
        const checked = checkPlacementAt(item, rightLowZ, vx, 0.29)
        return {
          ...checked,
          carryPos: new THREE.Vector3(checked.worldPos.x, checked.carryY, checked.worldPos.z),
          waterTarget: null,
        }
      }
    }

    // 5. Plank floor in front of cabinet (y = 0 + grabOffsetY)
    if (ray.direction.y < -0.02) {
      const floorZ = zoneById.get('floor')!
      tmpPlane.set(upVec, -grabOffsetY)
      if (ray.intersectPlane(tmpPlane, tmpHit)) {
        const fx = tmpHit.x - grabOffsetX
        const fz = tmpHit.z
        if (fx >= floorZ.minX && fx <= floorZ.maxX && fz >= floorZ.minZ && fz <= floorZ.maxZ) {
          const checked = checkPlacementAt(item, floorZ, fx, fz)
          return {
            ...checked,
            carryPos: new THREE.Vector3(checked.worldPos.x, checked.carryY, checked.worldPos.z),
            waterTarget: null,
          }
        }
      }
    }

    // 6. Mid-air free carry plane (z = 0.64, cleanly in front of closed doors & counter!)
    //    Guarantees the item ALWAYS sticks smoothly to your mouse cursor everywhere across the entire room!
    const carryPlaneZ = 0.64
    tmpPlane.set(zVec, -carryPlaneZ)
    const airPos = new THREE.Vector3(0, 1.1, carryPlaneZ)
    if (ray.intersectPlane(tmpPlane, tmpHit)) {
      airPos.set(
        THREE.MathUtils.clamp(tmpHit.x - grabOffsetX, -2.38, 2.38),
        THREE.MathUtils.clamp(tmpHit.y - grabOffsetY, 0.08, 2.38),
        carryPlaneZ
      )
    }
    return {
      valid: false,
      zoneId: dragOrigZone,
      localPos: dragOrigPos.clone(),
      worldPos: new THREE.Vector3(airPos.x, airPos.y > 0.78 ? 0.81 : 0.004, Math.min(0.54, airPos.z)),
      carryPos: airPos,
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
        if (item.isPlant) propsLib.syncPlantState(item)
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

    beginDrag: (item, grabWorldPoint) => {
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
      item.group.getWorldPosition(tmpWorldPos)
      if (grabWorldPoint) {
        grabOffsetX = THREE.MathUtils.clamp(grabWorldPoint.x - tmpWorldPos.x, -item.halfX, item.halfX)
        grabOffsetY = THREE.MathUtils.clamp(grabWorldPoint.y - tmpWorldPos.y, 0.01, Math.max(0.02, item.height))
      } else {
        grabOffsetX = 0
        grabOffsetY = Math.min(0.08, item.height * 0.5)
      }
      dragValid = true
      dragTargetZoneId = item.zoneId
      dragTargetPos.copy(item.group.position)
      waterPlantTarget = null
      pourSinkTarget = false
      hasPrevDragWorld = false
      dragSpeedAccum = 0
      dragTiltTarget = 0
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
      dragVisualTarget.copy(item.group.position)
      dragVisualTarget.y += 0.018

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

      dragVisualTarget.copy(res.carryPos)

      if (hasPrevDragWorld) {
        const vx = (res.carryPos.x - prevDragWorld.x) * 26
        const vz = (res.carryPos.z - prevDragWorld.z) * 26
        const horizSpeed = Math.hypot(vx, vz)

        // Rapid movement of a full water cup sloshes & spills water drops out!
        if (dragItem.fillable && dragItem.fillLevel > 0.35 && horizSpeed > 1.75) {
          dragSpeedAccum += horizSpeed * 0.032
          if (dragSpeedAccum > 1.0) {
            dragSpeedAccum = 0
            const surfaceY = res.zoneId === 'floor' ? 0.0 : res.zoneId === 'basin' ? bb.floorY : 0.81
            const kind = res.zoneId === 'basin' ? 'sink' : 'puddle'
            spillFromVessel(dragItem, 0.16, surfaceY, kind, vx * 0.22, vz * 0.22)
          }
        }
        const tiltFromMove = dragItem.fillable && dragItem.fillLevel > 0.05 ? THREE.MathUtils.clamp(-vx * 0.05, -0.22, 0.22) : 0
        dragTiltTarget = res.waterTarget || pourSinkTarget ? -0.58 : tiltFromMove

        // Wiping spilled puddles with linen cloth or scrub brush
        if (dragItem.isWiper) {
          waterSys.wipePuddlesNear(res.carryPos.x, res.worldPos.y, res.carryPos.z, Math.max(dragItem.halfX, dragItem.halfZ) + 0.05)
        }
        // Gently brush & rustle nearby grass and flower pots as you carry items past them!
        if (horizSpeed > 0.15) {
          propsLib.disturbPlantsNear(res.carryPos, Math.max(dragItem.halfX, dragItem.halfZ), vx * 0.25, vz * 0.25)
        }
      }
      prevDragWorld.copy(res.carryPos)
      hasPrevDragWorld = true

      // Immediately stick tightly toward cursor (and smoothed each frame in update(dt) for buttery motion!)
      dragItem.group.position.lerp(dragVisualTarget, 0.72)
      dragItem.group.rotation.z = THREE.MathUtils.lerp(dragItem.group.rotation.z, dragTiltTarget, 0.45)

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
      if (!dragItem) {
        const zId = target.zoneId === 'tray' ? 'counter' : target.zoneId
        const z = zoneById.get(zId)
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
      const z = zoneById.get(zId)
      if (!z) return
      const check = checkPlacementAt(it, z, it.group.position.x + dx, it.group.position.z + dz)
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
        waterSys.wipePuddlesNear(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z, it.radius + 0.05)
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
        if (waterPlantTarget.isPlant) {
          spillFromVessel(dragItem, 0.50, tmpOtherWorld.y + waterPlantTarget.height * 0.55, 'plant')
          propsLib.waterPlant(waterPlantTarget, 0.65)
          audio.playLeafRustle(true)
        } else if (waterPlantTarget.fillable) {
          // Pour water from held dish/pitcher directly into another dish/pot (with sizzle if hot!)
          const prevTargetFill = waterPlantTarget.fillLevel
          const transfer = Math.min(dragItem.fillLevel, Math.max(0.15, 1.0 - prevTargetFill))
          spillFromVessel(dragItem, transfer, tmpOtherWorld.y + waterPlantTarget.height * 0.65, 'sink')
          waterPlantTarget.fillLevel = Math.min(1.0, prevTargetFill + transfer)
          updateWaterVisual(waterPlantTarget)
          if ((waterPlantTarget.waterTempC ?? 20) > 85 && prevTargetFill < 0.05) {
            onHotWaterSplash?.(tmpOtherWorld.clone().add(new THREE.Vector3(0, waterPlantTarget.height * 0.6, 0)))
          }
          // Cool boiling pot slightly when fresh cool water is poured in
          if ((waterPlantTarget.waterTempC ?? 20) > 35) {
            waterPlantTarget.waterTempC = Math.max(25, (waterPlantTarget.waterTempC ?? 20) - transfer * 28)
          }
        }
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
        // Dropping a full cup in mid-air or onto a blocked spot drops water out & returns cleanly!
        if (dragItem.fillable && dragItem.fillLevel > 0.12) {
          dragItem.group.getWorldPosition(tmpWorldPos)
          const landY = tmpWorldPos.z < 0.58 && tmpWorldPos.y > 0.75 ? 0.81 : 0.0
          spillFromVessel(dragItem, Math.min(0.48, dragItem.fillLevel), landY, 'puddle')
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
      // Smoothly finish converging held item directly to mouse target every render tick
      if (dragItem) {
        const a = Math.min(1, 1 - Math.exp(-26 * dt))
        dragItem.group.position.lerp(dragVisualTarget, a)
        dragItem.group.rotation.z = THREE.MathUtils.lerp(dragItem.group.rotation.z, dragTiltTarget, a)
        if (dragItem.isTray) {
          for (const ch of dragTrayChildrenOrig) {
            ch.item.group.position.copy(dragItem.group.position).add(ch.offset)
          }
        }
        syncSelectionRing()
      }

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
          propsLib.waterPlant(pourAnim.plantTarget, dt * 1.4)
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
      const counterZ = zoneById.get('counter')!
      const candidateSpots: Array<[number, number]> = [
        [-1.02, 0.32],
        [-1.78, 0.30],
        [1.16, 0.30],
        [1.92, 0.30],
        [-2.08, 0.30],
        [2.12, 0.30],
        [-0.82, 0.34],
        [-0.02, 0.45],
        [-0.14, 0.46],
        [0.68, 0.42],
        [-0.56, 0.46],
        [-1.55, 0.42],
        [1.70, 0.42],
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
        const floorZ = zoneById.get('floor')!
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
        if ((!it.fillable && !it.isPlant) || it.removed) continue
        it.group.getWorldPosition(tmpWorldPos)
        const d = Math.hypot(tmpWorldPos.x - spoutWorld.x, tmpWorldPos.z - spoutWorld.z)
        if (d < Math.max(0.062, it.radius) && tmpWorldPos.y < spoutWorld.y - 0.02) {
          if (it.isPlant) {
            return {
              rimY: tmpWorldPos.y + it.height * 0.55,
              fillLevel: it.wetSoil,
              addFill: (delta) => {
                propsLib.waterPlant(it, delta * 0.75)
              },
            }
          }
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
          if (it.isPlant) propsLib.syncPlantState(it)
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
