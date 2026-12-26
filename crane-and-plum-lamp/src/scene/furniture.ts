import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const TABLE_TOP_Y = 0.75
export const TABLE_WIDTH = 1.20 // x in [-0.60, +0.60]
export const TABLE_DEPTH = 0.55
export const TABLE_REAR_Z = -1.75 // 5 cm from back wall (z = -1.80)
export const TABLE_FRONT_Z = TABLE_REAR_Z + TABLE_DEPTH // -1.20
export const TABLE_CENTER_Z = (TABLE_REAR_Z + TABLE_FRONT_Z) * 0.5 // -1.475

/**
 * Builds the traditional Ming-style carved Chinese rosewood altar table (qiaotouan):
 * - Tabletop cleanly at y = 0.75 m, 1.20 m wide, 0.55 m deep, rear edge 5 cm from back wall
 * - Subtle upturned scrolled altar ends (qiaotou), carved openwork lattice apron,
 *   four chamfered square legs with double stretchers resting flush on floor y = 0.000
 */
export function createAltarTable(
  rosewoodMat: THREE.MeshPhysicalMaterial,
  brassMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group
  dispose: () => void
} {
  const group = new THREE.Group()
  group.name = 'rosewood-altar-table'

  const parts: THREE.BufferGeometry[] = []
  const topThick = 0.036

  // Main flat tabletop slab (top face strictly at y = TABLE_TOP_Y = 0.750 m)
  const slab = new THREE.BoxGeometry(TABLE_WIDTH, topThick, TABLE_DEPTH)
  slab.translate(0, TABLE_TOP_Y - topThick * 0.5, TABLE_CENTER_Z)
  parts.push(slab)

  // Subtle decorative mouldings under the tabletop lip
  const underLip = new THREE.BoxGeometry(TABLE_WIDTH - 0.04, 0.014, TABLE_DEPTH - 0.03)
  underLip.translate(0, TABLE_TOP_Y - topThick - 0.007, TABLE_CENTER_Z)
  parts.push(underLip)

  // Classic Ming upturned scrolled altar end-flanges (qiaotou) on left & right ends
  for (const sx of [-1, 1]) {
    const flange = new THREE.BoxGeometry(0.032, 0.022, TABLE_DEPTH + 0.004)
    flange.rotateZ(sx * 0.34)
    flange.translate(sx * (TABLE_WIDTH * 0.5 + 0.006), TABLE_TOP_Y + 0.002, TABLE_CENTER_Z)
    parts.push(flange)

    const scroll = new THREE.CylinderGeometry(0.013, 0.013, TABLE_DEPTH + 0.006, 12)
    scroll.rotateX(Math.PI / 2)
    scroll.translate(sx * (TABLE_WIDTH * 0.5 + 0.022), TABLE_TOP_Y + 0.012, TABLE_CENTER_Z)
    parts.push(scroll)
  }

  // Recessed carved apron rails & geometric key-fret spandrel brackets (y = 0.635 .. 0.700 m)
  const legInsetX = TABLE_WIDTH * 0.5 - 0.095 // ±0.505 m
  const legInsetZ = TABLE_DEPTH * 0.5 - 0.068 // ±0.207 m
  const apronY = TABLE_TOP_Y - topThick - 0.042

  for (const sz of [-1, 1]) {
    // Upper horizontal apron rail (front & back)
    const rail = new THREE.BoxGeometry(legInsetX * 2, 0.032, 0.022)
    rail.translate(0, apronY + 0.016, TABLE_CENTER_Z + sz * legInsetZ)
    parts.push(rail)

    // Lower beaded openwork stretcher bar
    const subRail = new THREE.BoxGeometry(legInsetX * 2 - 0.06, 0.016, 0.018)
    subRail.translate(0, apronY - 0.038, TABLE_CENTER_Z + sz * legInsetZ)
    parts.push(subRail)

    // Vertical fret struts linking upper & lower apron rails
    for (const fx of [-0.36, -0.18, 0, 0.18, 0.36]) {
      const strut = new THREE.BoxGeometry(0.016, 0.044, 0.018)
      strut.translate(fx, apronY - 0.011, TABLE_CENTER_Z + sz * legInsetZ)
      parts.push(strut)
    }

    // Carved corner cloud-spandrel brackets next to each leg
    for (const sx of [-1, 1]) {
      const sp = new THREE.BoxGeometry(0.065, 0.065, 0.018)
      sp.translate(sx * (legInsetX - 0.045), apronY - 0.018, TABLE_CENTER_Z + sz * legInsetZ)
      parts.push(sp)
    }
  }

  // Side apron rails (left & right)
  for (const sx of [-1, 1]) {
    const sRail = new THREE.BoxGeometry(0.022, 0.055, legInsetZ * 2)
    sRail.translate(sx * legInsetX, apronY + 0.005, TABLE_CENTER_Z)
    parts.push(sRail)
  }

  // Four solid beaded rosewood legs resting flush at y = 0.000 m + side double stretchers
  const legH = TABLE_TOP_Y - topThick
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.BoxGeometry(0.044, legH, 0.044)
      leg.translate(sx * legInsetX, legH * 0.5, TABLE_CENTER_Z + sz * legInsetZ)
      parts.push(leg)

      // Subtle horse-hoof (mati) foot pad at bottom of each leg
      const hoof = new THREE.BoxGeometry(0.052, 0.024, 0.052)
      hoof.translate(sx * legInsetX, 0.012, TABLE_CENTER_Z + sz * legInsetZ)
      parts.push(hoof)
    }

    // Paired traditional Ming side stretchers + delicate central carved lattice panel
    for (const sy of [0.16, 0.24]) {
      const st = new THREE.BoxGeometry(0.022, 0.022, legInsetZ * 2)
      st.translate(sx * legInsetX, sy, TABLE_CENTER_Z)
      parts.push(st)
    }
    const midBar = new THREE.BoxGeometry(0.018, 0.08, 0.022)
    midBar.translate(sx * legInsetX, 0.20, TABLE_CENTER_Z)
    parts.push(midBar)
  }

  const nonIdx = parts.map((g) => (g.index ? g.toNonIndexed() : g))
  const tableGeo = mergeGeometries(nonIdx, false)!
  for (const g of parts) g.dispose()
  for (const g of nonIdx) g.dispose()
  tableGeo.computeVertexNormals()

  const tableMesh = new THREE.Mesh(tableGeo, rosewoodMat)
  tableMesh.castShadow = true
  tableMesh.receiveShadow = true
  group.add(tableMesh)

  // Subtle brass corner sabots on the 4 horse-hoof feet
  const brassParts: THREE.BufferGeometry[] = []
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const sabot = new THREE.BoxGeometry(0.054, 0.012, 0.054)
      sabot.translate(sx * legInsetX, 0.006, TABLE_CENTER_Z + sz * legInsetZ)
      brassParts.push(sabot)
    }
  }
  const bNonIdx = brassParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const brassGeo = mergeGeometries(bNonIdx, false)!
  for (const g of brassParts) g.dispose()
  for (const g of bNonIdx) g.dispose()
  const brassMesh = new THREE.Mesh(brassGeo, brassMat)
  group.add(brassMesh)

  return {
    group,
    dispose: () => {
      tableGeo.dispose()
      brassGeo.dispose()
    },
  }
}
