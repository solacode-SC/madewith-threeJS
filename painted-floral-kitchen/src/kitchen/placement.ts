import * as THREE from 'three'
import { KitchenAudio } from '../audio'
import { SavedItemState } from '../state'
import { KitchenCabinetryHandle } from './cabinetry'
import { KitchenPropItem, PropsLibraryHandle } from './propsAndPlants'

export interface SupportZone {
  id: string
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  surfaceY: number
  clearHeight: number
  requiredOpenId?: string // Must be open (> 0.3) to place items inside!
  parentGroup: THREE.Object3D
  isLocalSpace?: boolean
}

export interface PlacementSnapshot {
  items: SavedItemState[]
}

export interface ItemPlacementHandle {
  zones: SupportZone[]
  getSelectedItem: () => KitchenPropItem | null
  selectItem: (id: string | null) => void
  cycleSelection: (dir?: number) => KitchenPropItem | null
  beginDrag: (item: KitchenPropItem) => void
  updateDragRay: (ray: THREE.Ray) => void
  rotateDragging: (deltaRad: number) => void
  nudgeSelected: (dx: number, dz: number) => void
  endDrag: () => void
  cancelDrag: () => void
  isDragging: () => boolean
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
 * Full 3D kitchen item placement, ghost validation, cabinet/drawer parenting,
 * tray-carrying, plate/bowl stacking, plant watering, and Undo/Redo system.
 */
export function createItemPlacementSystem(
  scene: THREE.Scene,
  cabinetry: KitchenCabinetryHandle,
  propsLib: PropsLibraryHandle,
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

  // Define all physical support zones with exact bounds, headroom height & door/drawer locks
  const zones: SupportZone[] = [
    // Counter (left & right of sink basin)
    { id: 'counter', minX: -0.68, maxX: 0.70, minZ: 0.04, maxZ: 0.54, surfaceY: 0.81, clearHeight: 0.42, parentGroup: worldContainer },
    { id: 'splashLedge', minX: -0.66, maxX: 0.68, minZ: 0.006, maxZ: 0.025, surfaceY: 0.95, clearHeight: 0.28, parentGroup: worldContainer },
    { id: 'basin', minX: bb.minX + 0.03, maxX: bb.maxX - 0.03, minZ: bb.minZ + 0.03, maxZ: bb.maxZ - 0.03, surfaceY: bb.floorY + 0.002, clearHeight: 0.36, parentGroup: worldContainer },
    { id: 'cabinetTop', minX: ub.minX + 0.04, maxX: ub.maxX - 0.04, minZ: 0.04, maxZ: ub.depth - 0.02, surfaceY: ub.maxY + 0.018, clearHeight: 0.60, parentGroup: worldContainer },
    { id: 'floor', minX: -1.45, maxX: 1.45, minZ: 0.62, maxZ: 1.85, surfaceY: 0.0, clearHeight: 1.8, parentGroup: worldContainer },

    // Upper cabinet shelves (4 bays × 3 levels) — require their door to be open!
    { id: 'upper1_bot', minX: -0.60, maxX: -0.35, minZ: 0.04, maxZ: 0.26, surfaceY: shelfBotY, clearHeight: 0.21, requiredOpenId: 'upper1', parentGroup: worldContainer },
    { id: 'upper1_mid', minX: -0.60, maxX: -0.35, minZ: 0.04, maxZ: 0.26, surfaceY: shelf1Y, clearHeight: 0.20, requiredOpenId: 'upper1', parentGroup: worldContainer },
    { id: 'upper1_top', minX: -0.60, maxX: -0.35, minZ: 0.04, maxZ: 0.26, surfaceY: shelf2Y, clearHeight: 0.23, requiredOpenId: 'upper1', parentGroup: worldContainer },

    { id: 'upper2_bot', minX: -0.29, maxX: -0.03, minZ: 0.04, maxZ: 0.26, surfaceY: shelfBotY, clearHeight: 0.21, requiredOpenId: 'upper2', parentGroup: worldContainer },
    { id: 'upper2_mid', minX: -0.29, maxX: -0.03, minZ: 0.04, maxZ: 0.26, surfaceY: shelf1Y, clearHeight: 0.20, requiredOpenId: 'upper2', parentGroup: worldContainer },
    { id: 'upper2_top', minX: -0.29, maxX: -0.03, minZ: 0.04, maxZ: 0.26, surfaceY: shelf2Y, clearHeight: 0.23, requiredOpenId: 'upper2', parentGroup: worldContainer },

    { id: 'upper3_bot', minX: 0.03, maxX: 0.29, minZ: 0.04, maxZ: 0.26, surfaceY: shelfBotY, clearHeight: 0.21, requiredOpenId: 'upper3', parentGroup: worldContainer },
    { id: 'upper3_mid', minX: 0.03, maxX: 0.29, minZ: 0.04, maxZ: 0.26, surfaceY: shelf1Y, clearHeight: 0.20, requiredOpenId: 'upper3', parentGroup: worldContainer },
    { id: 'upper3_top', minX: 0.03, maxX: 0.29, minZ: 0.04, maxZ: 0.26, surfaceY: shelf2Y, clearHeight: 0.23, requiredOpenId: 'upper3', parentGroup: worldContainer },

    { id: 'upper4_bot', minX: 0.35, maxX: 0.60, minZ: 0.04, maxZ: 0.26, surfaceY: shelfBotY, clearHeight: 0.21, requiredOpenId: 'upper4', parentGroup: worldContainer },
    { id: 'upper4_mid', minX: 0.35, maxX: 0.60, minZ: 0.04, maxZ: 0.26, surfaceY: shelf1Y, clearHeight: 0.20, requiredOpenId: 'upper4', parentGroup: worldContainer },
    { id: 'upper4_top', minX: 0.35, maxX: 0.60, minZ: 0.04, maxZ: 0.26, surfaceY: shelf2Y, clearHeight: 0.23, requiredOpenId: 'upper4', parentGroup: worldContainer },

    // Base cabinet interiors (Door A & Under-sink Doors C)
    { id: 'doorA_bot', minX: -0.63, maxX: -0.36, minZ: 0.05, maxZ: 0.49, surfaceY: 0.107, clearHeight: 0.24, requiredOpenId: 'doorA', parentGroup: worldContainer },
    { id: 'doorA_mid', minX: -0.63, maxX: -0.36, minZ: 0.05, maxZ: 0.49, surfaceY: 0.378, clearHeight: 0.24, requiredOpenId: 'doorA', parentGroup: worldContainer },
    { id: 'undersink', minX: 0.06, maxX: 0.64, minZ: 0.08, maxZ: 0.49, surfaceY: 0.107, clearHeight: 0.34, requiredOpenId: 'doorCL', parentGroup: worldContainer },
  ]

  // Add all 5 drawer floor zones (parented to each drawer's contentsGroup so items move with drawers!)
  for (const drId of ['drawerA', 'drawerB1', 'drawerB2', 'drawerB3', 'drawerC']) {
    const el = cabinetry.articulated.get(drId)
    if (el?.contentsGroup) {
      const halfW = el.width * 0.42
      const dMax = drId === 'drawerC' ? 0.09 : 0.38
      zones.push({
        id: drId,
        minX: -halfW,
        maxX: halfW,
        minZ: -dMax,
        maxZ: -0.02,
        surfaceY: 0,
        clearHeight: Math.max(0.055, el.height - 0.015),
        requiredOpenId: drId,
        parentGroup: el.contentsGroup,
        isLocalSpace: true,
      })
    }
  }

  // Mount every initial item cleanly in its parent (drawer contentsGroup or worldContainer)
  const attachItemToZone = (item: KitchenPropItem, zoneId: string) => {
    item.zoneId = zoneId
    const z = zones.find((zz) => zz.id === zoneId)
    const targetParent = z?.parentGroup ?? worldContainer
    if (item.group.parent !== targetParent) {
      targetParent.add(item.group)
    }
  }

  for (const item of propsLib.items) {
    attachItemToZone(item, item.zoneId)
  }

  // Selection ring & drag placement ghost (soft green = valid, ruby red = invalid)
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

  const ghostGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.12, 24)
  ghostGeo.translate(0, 0.06, 0)
  const ghostMat = new THREE.MeshBasicMaterial({
    color: '#4ad47a',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  })
  const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat)
  ghostMesh.visible = false
  scene.add(ghostMesh)

  let selectedId: string | null = null
  let dragItem: KitchenPropItem | null = null
  let dragOrigPos = new THREE.Vector3()
  let dragOrigRotY = 0
  let dragOrigZone = ''
  let dragValid = false
  let dragTargetZoneId = 'counter'
  let dragTargetPos = new THREE.Vector3()
  let waterPlantTarget: KitchenPropItem | null = null
  let extraCounter = 1

  const undoStack: SavedItemState[][] = []
  const redoStack: SavedItemState[][] = []

  const tmpWorldPos = new THREE.Vector3()
  const tmpOtherWorld = new THREE.Vector3()
  const tmpPlane = new THREE.Plane()
  const tmpHit = new THREE.Vector3()
  const tmpLocalHit = new THREE.Vector3()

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
    const sc = Math.max(0.6, it.radius / 0.06)
    selRing.scale.set(sc, 1, sc)
    selRing.visible = true
  }

  const updateWaterVisual = (it: KitchenPropItem) => {
    if (!it.waterMesh || it.waterMinY === undefined || it.waterMaxY === undefined) return
    it.waterMesh.visible = it.fillLevel > 0.02
    it.waterMesh.position.y = THREE.MathUtils.lerp(it.waterMinY, it.waterMaxY, it.fillLevel)
  }

  const updateSoilVisual = (it: KitchenPropItem) => {
    if (!it.soilMat) return
    // Darken dry potting soil (#5b4331) smoothly to rich moist dark earth (#261a11) when watered!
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

  const evaluateDropCandidate = (
    item: KitchenPropItem,
    ray: THREE.Ray
  ): { valid: boolean; zoneId: string; localPos: THREE.Vector3; worldPos: THREE.Vector3; waterTarget: KitchenPropItem | null } => {
    // 1. Special interaction: carrying a filled jug/mug over a plant pot waters the plant!
    if (item.fillable && item.fillLevel > 0.15) {
      for (const other of propsLib.items) {
        if (!other.isPlant || other.removed || other === item) continue
        other.group.getWorldPosition(tmpOtherWorld)
        tmpPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), tmpOtherWorld.clone().setY(tmpOtherWorld.y + other.height * 0.6))
        if (ray.intersectPlane(tmpPlane, tmpHit)) {
          if (Math.hypot(tmpHit.x - tmpOtherWorld.x, tmpHit.z - tmpOtherWorld.z) < other.radius + 0.06) {
            return {
              valid: true,
              zoneId: item.zoneId,
              localPos: new THREE.Vector3(tmpOtherWorld.x + 0.05, tmpOtherWorld.y + other.height + 0.05, tmpOtherWorld.z),
              worldPos: new THREE.Vector3(tmpOtherWorld.x + 0.05, tmpOtherWorld.y + other.height + 0.05, tmpOtherWorld.z),
              waterTarget: other,
            }
          }
        }
      }
    }

    let bestDist = Infinity
    let bestResult: { valid: boolean; zoneId: string; localPos: THREE.Vector3; worldPos: THREE.Vector3; waterTarget: null } | null = null

    for (const z of zones) {
      if (z.isLocalSpace) {
        z.parentGroup.getWorldPosition(tmpWorldPos)
      } else {
        tmpWorldPos.set(0, z.surfaceY, 0)
      }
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

      // Check footprint inside zone bounds (allow slight margin for red invalid preview)
      const inBounds = lx >= z.minX && lx <= z.maxX && lz >= z.minZ && lz <= z.maxZ
      if (!inBounds) continue

      // Reject counter surface right over the open sink basin cutout (redirects to basin zone!)
      if (z.id === 'counter' && lx > bb.minX - 0.01 && lx < bb.maxX + 0.01 && lz > bb.minZ - 0.01 && lz < bb.maxZ + 0.01) {
        continue
      }

      let targetY = z.isLocalSpace ? 0 : z.surfaceY
      let targetZoneId = z.id
      let valid = isZoneOpen(z) && item.height <= z.clearHeight

      // Check stacking onto flat-topped items (tray, plates, bowls!) or collision with solids
      if (valid && !z.isLocalSpace) {
        for (const other of propsLib.items) {
          if (other === item || other.removed || other.zoneId !== z.id) continue
          // Don't collide with items carried by the tray when dragging the tray itself
          if (item.isTray && other.zoneId === 'tray') continue
          other.group.getWorldPosition(tmpOtherWorld)
          const dXZ = Math.hypot(tmpHit.x - tmpOtherWorld.x, tmpHit.z - tmpOtherWorld.z)

          // Can stack small item cleanly on flat top (wooden tray, plates, tea tins, bowls)
          if (other.flatTopY !== undefined && !item.isTray && dXZ < other.radius * 0.82 && item.radius <= other.radius * 1.05) {
            const stackY = tmpOtherWorld.y + other.flatTopY
            if (stackY - z.surfaceY + item.height <= z.clearHeight) {
              targetY = Math.max(targetY, stackY)
              if (other.isTray) targetZoneId = 'tray'
              continue
            }
          }

          // Check 3D horizontal + vertical overlap
          const minGap = (item.radius + other.radius) * 0.78
          const vOverlap = targetY < tmpOtherWorld.y + other.height - 0.01 && targetY + item.height > tmpOtherWorld.y + 0.01
          if (dXZ < minGap && vOverlap) {
            valid = false
            break
          }
        }
      }

      bestDist = dist
      const localPos = z.isLocalSpace
        ? new THREE.Vector3(lx, 0, lz)
        : new THREE.Vector3(tmpHit.x, targetY, tmpHit.z)
      const worldPos = z.isLocalSpace
        ? z.parentGroup.localToWorld(localPos.clone())
        : localPos.clone()
      bestResult = { valid, zoneId: targetZoneId, localPos, worldPos, waterTarget: null }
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

    beginDrag: (item) => {
      dragItem = item
      selectedId = item.id
      dragOrigPos.copy(item.group.position)
      dragOrigRotY = item.group.rotation.y
      dragOrigZone = item.zoneId
      dragValid = true
      dragTargetZoneId = item.zoneId
      dragTargetPos.copy(item.group.position)
      waterPlantTarget = null

      ghostMesh.scale.set(item.radius / 0.06, item.height / 0.12, item.radius / 0.06)
      ghostMesh.visible = true
      syncSelectionRing()
    },

    updateDragRay: (ray) => {
      if (!dragItem) return
      const res = evaluateDropCandidate(dragItem, ray)
      dragValid = res.valid
      dragTargetZoneId = res.zoneId
      dragTargetPos.copy(res.localPos)
      waterPlantTarget = res.waterTarget

      ghostMesh.position.copy(res.worldPos)
      ghostMat.color.set(res.waterTarget ? '#58c4f6' : res.valid ? '#4ad47a' : '#e05252')
      ghostMesh.visible = true
    },

    rotateDragging: (deltaRad) => {
      const target = dragItem ?? propsLib.items.find((x) => x.id === selectedId && !x.removed)
      if (!target) return
      target.group.rotation.y += deltaRad
      if (!dragItem) onPersist(serializeItems())
    },

    nudgeSelected: (dx, dz) => {
      const it = propsLib.items.find((x) => x.id === selectedId && !x.removed)
      if (!it) return
      pushUndo()
      it.group.position.x += dx
      it.group.position.z += dz
      // If moving the carved wooden tray, carry items sitting on it!
      if (it.isTray) {
        for (const child of propsLib.items) {
          if (child.zoneId === 'tray' && !child.removed) {
            child.group.position.x += dx
            child.group.position.z += dz
          }
        }
      }
      syncSelectionRing()
      onPersist(serializeItems())
    },

    endDrag: () => {
      if (!dragItem) return
      ghostMesh.visible = false

      if (waterPlantTarget && dragItem.fillable && dragItem.fillLevel > 0.1) {
        // Pour filled jug/mug into the plant pot -> visibly darkens soil!
        pushUndo()
        dragItem.fillLevel = Math.max(0, dragItem.fillLevel - 0.5)
        waterPlantTarget.wetSoil = Math.min(1, waterPlantTarget.wetSoil + 0.65)
        updateWaterVisual(dragItem)
        updateSoilVisual(waterPlantTarget)
        audio.playWaterPour()
        // Return jug cleanly to where user picked it up
        attachItemToZone(dragItem, dragOrigZone)
        dragItem.group.position.copy(dragOrigPos)
        dragItem.group.rotation.y = dragOrigRotY
        onPersist(serializeItems())
      } else if (dragValid) {
        pushUndo()
        const oldPos = dragItem.group.position.clone()
        attachItemToZone(dragItem, dragTargetZoneId === 'tray' ? 'counter' : dragTargetZoneId)
        dragItem.zoneId = dragTargetZoneId
        dragItem.group.position.copy(dragTargetPos)

        // If moving the carved wooden tray, carry everything standing on the tray along with it!
        if (dragItem.isTray) {
          const dx = dragTargetPos.x - oldPos.x
          const dy = dragTargetPos.y - oldPos.y
          const dz = dragTargetPos.z - oldPos.z
          for (const other of propsLib.items) {
            if (other !== dragItem && other.zoneId === 'tray' && !other.removed) {
              other.group.position.x += dx
              other.group.position.y += dy
              other.group.position.z += dz
            }
          }
        }
        audio.playItemPlace(dragItem.materialSound)
        onPersist(serializeItems())
      } else {
        // Red invalid drop snaps item back cleanly
        attachItemToZone(dragItem, dragOrigZone)
        dragItem.group.position.copy(dragOrigPos)
        dragItem.group.rotation.y = dragOrigRotY
      }

      dragItem = null
      waterPlantTarget = null
      syncSelectionRing()
    },

    cancelDrag: () => {
      if (!dragItem) return
      ghostMesh.visible = false
      attachItemToZone(dragItem, dragOrigZone)
      dragItem.group.position.copy(dragOrigPos)
      dragItem.group.rotation.y = dragOrigRotY
      dragItem = null
      waterPlantTarget = null
      syncSelectionRing()
    },

    isDragging: () => dragItem !== null,

    addExtraItem: (kind) => {
      pushUndo()
      const id = `extra-${kind}-${extraCounter++}-${Date.now().toString(36).slice(-3)}`
      const item = propsLib.createExtraItem(kind, id)
      // Place cleanly on an open counter spot near front-centre-left
      const slotX = -0.18 + ((extraCounter % 5) - 2) * 0.08
      item.group.position.set(slotX, 0.81, 0.43)
      attachItemToZone(item, 'counter')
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
