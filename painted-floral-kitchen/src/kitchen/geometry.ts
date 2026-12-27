import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Creates a cleanly bevelled 3D box (1.5–2.5 mm chamfered edges) centred at the origin,
 * with normalized [0..1] planar UVs so distressed wood paint maps smoothly across faces.
 */
export function createBevelledBox(
  w: number,
  h: number,
  d: number,
  bevel = 0.0022
): THREE.BufferGeometry {
  const b = Math.min(bevel, w * 0.18, h * 0.18, d * 0.35)
  const iw = Math.max(0.001, w - b * 2)
  const ih = Math.max(0.001, h - b * 2)
  const id = Math.max(0.001, d - b * 2)

  const shape = new THREE.Shape()
  shape.moveTo(-iw * 0.5, -ih * 0.5)
  shape.lineTo(iw * 0.5, -ih * 0.5)
  shape.lineTo(iw * 0.5, ih * 0.5)
  shape.lineTo(-iw * 0.5, ih * 0.5)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 4,
  })
  geo.translate(0, 0, -id * 0.5)

  // Normalize front/back UVs to [0..1] so distressed paint edge wear aligns with the plank edges!
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    uv.setXY(i, THREE.MathUtils.clamp((x + w * 0.5) / w, 0, 1), THREE.MathUtils.clamp((y + h * 0.5) / h, 0, 1))
  }
  uv.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds a real stile-and-rail cabinet door outer frame with a graceful shallow-arched inner cutout
 * (real ShapeGeometry hole + 2 mm bevelled extrusion), centred at (0, 0, 0).
 */
export function createArchedDoorFrame(
  w: number,
  h: number,
  depth: number,
  frameW = 0.036,
  archRise = 0.022
): {
  frameGeo: THREE.BufferGeometry
  panelGeo: THREE.BufferGeometry
} {
  const b = 0.0022
  const hw = w * 0.5 - b
  const hh = h * 0.5 - b
  const id = Math.max(0.002, depth - b * 2)

  const outer = new THREE.Shape()
  outer.moveTo(-hw, -hh)
  outer.lineTo(hw, -hh)
  outer.lineTo(hw, hh)
  outer.lineTo(-hw, hh)
  outer.closePath()

  const innerW = Math.max(0.02, w - frameW * 2)
  const ihw = innerW * 0.5
  const botY = -h * 0.5 + frameW
  const topSpringY = h * 0.5 - frameW - archRise
  const topApexY = h * 0.5 - frameW + archRise * 0.18

  const hole = new THREE.Path()
  hole.moveTo(-ihw, botY)
  hole.lineTo(ihw, botY)
  hole.lineTo(ihw, topSpringY)
  hole.quadraticCurveTo(0, topApexY + archRise * 0.9, -ihw, topSpringY)
  hole.closePath()
  outer.holes.push(hole)

  const frameGeo = new THREE.ExtrudeGeometry(outer, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 24,
  })
  frameGeo.translate(0, 0, -id * 0.5)
  const fPos = frameGeo.attributes.position as THREE.BufferAttribute
  const fUv = frameGeo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < fPos.count; i++) {
    fUv.setXY(
      i,
      THREE.MathUtils.clamp((fPos.getX(i) + w * 0.5) / w, 0, 1),
      THREE.MathUtils.clamp((fPos.getY(i) + h * 0.5) / h, 0, 1)
    )
  }
  fUv.needsUpdate = true
  frameGeo.computeVertexNormals()

  // Recessed inner panel (slightly wider than cutout so zero light leaks through seam!)
  const pad = 0.004
  const pShape = new THREE.Shape()
  pShape.moveTo(-ihw - pad, botY - pad)
  pShape.lineTo(ihw + pad, botY - pad)
  pShape.lineTo(ihw + pad, topSpringY)
  pShape.quadraticCurveTo(0, topApexY + archRise * 0.9 + pad, -ihw - pad, topSpringY)
  pShape.closePath()

  const panelGeo = new THREE.ExtrudeGeometry(pShape, {
    depth: 0.006,
    bevelEnabled: false,
    curveSegments: 24,
  })
  panelGeo.translate(0, 0, -0.005)
  const pPos = panelGeo.attributes.position as THREE.BufferAttribute
  const pUv = panelGeo.attributes.uv as THREE.BufferAttribute
  const panelH = topApexY + archRise * 0.45 - botY
  for (let i = 0; i < pPos.count; i++) {
    pUv.setXY(
      i,
      THREE.MathUtils.clamp((pPos.getX(i) + ihw) / (ihw * 2), 0, 1),
      THREE.MathUtils.clamp((pPos.getY(i) - botY) / Math.max(0.01, panelH), 0, 1)
    )
  }
  pUv.needsUpdate = true
  panelGeo.computeVertexNormals()

  return { frameGeo, panelGeo }
}

/**
 * Natural-wood scalloped bottom rail & four short square bevelled wooden feet (y = 0 .. 0.084 m).
 */
export function createScallopedBaseRail(
  xMin: number,
  xMax: number,
  depth: number,
  railTopY = 0.084
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const w = xMax - xMin
  const cx = (xMin + xMax) * 0.5
  const footW = 0.046
  const footH = railTopY

  // Four sturdy bevelled wooden corner feet + one central support foot
  for (const fx of [xMin + footW * 0.52, cx, xMax - footW * 0.52]) {
    for (const fz of [0.04, depth - 0.032]) {
      const foot = createBevelledBox(footW, footH, 0.046, 0.0025)
      foot.translate(fx, footH * 0.5, fz)
      parts.push(foot)
    }
  }

  // Sculpted front scalloped apron rail matching the photo's double-bay curves!
  const shape = new THREE.Shape()
  const samples = 64
  shape.moveTo(xMin, railTopY)
  shape.lineTo(xMax, railTopY)
  shape.lineTo(xMax, 0.020)
  for (let i = samples; i >= 0; i--) {
    const u = i / samples
    const x = xMin + u * w
    // Two gentle double-arch scallops across the left & right spans
    const span = (u * 2) % 1
    const arch = Math.sin(span * Math.PI)
    const dip = 0.024 + arch * 0.032
    shape.lineTo(x, dip)
  }
  shape.closePath()

  const apron = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.0018,
    bevelSegments: 2,
  })
  apron.translate(0, 0, depth - 0.036)
  parts.push(apron)

  // Side wooden apron rails connecting front & rear feet
  for (const sx of [xMin + 0.015, xMax - 0.015]) {
    const side = createBevelledBox(0.022, 0.046, depth - 0.06, 0.002)
    side.translate(sx, railTopY - 0.024, depth * 0.5)
    parts.push(side)
  }

  const nonIdx = parts.map((g) => (g.index ? g.toNonIndexed() : g))
  const merged = mergeGeometries(nonIdx, false)!
  for (const g of parts) g.dispose()
  for (const g of nonIdx) g.dispose()
  merged.computeVertexNormals()
  return merged
}

/**
 * Vintage antique brass cup pull (hooded bin pull) for Drawers A, B1, B2, B3.
 */
export function createBrassCupPull(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  // Half-dome hooded brass shell facing forward (+Z)
  const shell = new THREE.SphereGeometry(0.024, 18, 12, 0, Math.PI, 0, Math.PI * 0.55)
  shell.scale(1.45, 0.82, 0.72)
  shell.rotateX(-Math.PI * 0.04)
  shell.translate(0, -0.004, 0.002)
  parts.push(shell)

  // Flat mounting flange rim + 2 tiny rivets
  const flange = new THREE.CylinderGeometry(0.036, 0.036, 0.003, 20, 1, false, 0, Math.PI)
  flange.rotateX(Math.PI / 2)
  flange.rotateZ(Math.PI)
  flange.scale(1.05, 0.58, 1)
  flange.translate(0, -0.004, 0.0015)
  parts.push(flange)

  for (const sx of [-0.031, 0.031]) {
    const riv = new THREE.SphereGeometry(0.0028, 8, 6)
    riv.translate(sx, -0.001, 0.0035)
    parts.push(riv)
  }

  const nonIdx = parts.map((g) => (g.index ? g.toNonIndexed() : g))
  const merged = mergeGeometries(nonIdx, false)!
  for (const g of parts) g.dispose()
  for (const g of nonIdx) g.dispose()
  merged.computeVertexNormals()
  return merged
}

/**
 * Curved vertical antique brass door handle (used in pair meeting at centre of Doors C).
 */
export function createBrassVerticalHandle(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.056, 0.0),
    new THREE.Vector3(0, -0.046, 0.026),
    new THREE.Vector3(0, 0, 0.034),
    new THREE.Vector3(0, 0.046, 0.026),
    new THREE.Vector3(0, 0.056, 0.0),
  ])
  parts.push(new THREE.TubeGeometry(curve, 24, 0.0056, 10, false))

  for (const sy of [-0.056, 0.056]) {
    const base = new THREE.CylinderGeometry(0.0085, 0.010, 0.007, 14)
    base.rotateX(Math.PI / 2)
    base.translate(0, sy, 0.0035)
    parts.push(base)
  }

  const nonIdx = parts.map((g) => (g.index ? g.toNonIndexed() : g))
  const merged = mergeGeometries(nonIdx, false)!
  for (const g of parts) g.dispose()
  for (const g of nonIdx) g.dispose()
  merged.computeVertexNormals()
  return merged
}

/**
 * Turned round antique brass cabinet knob (used on all 4 upper doors!).
 */
export function createBrassKnob(): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0075, 0.0),
    new THREE.Vector2(0.0075, 0.0025),
    new THREE.Vector2(0.0038, 0.005),
    new THREE.Vector2(0.0042, 0.011),
    new THREE.Vector2(0.0098, 0.016),
    new THREE.Vector2(0.0112, 0.021),
    new THREE.Vector2(0.0086, 0.0255),
    new THREE.Vector2(0.0, 0.027),
  ]
  const geo = new THREE.LatheGeometry(profile, 20)
  geo.rotateX(Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

/**
 * Antique brass butt hinge (knuckle centred cleanly on x = 0, z = 0 pivot axis!).
 */
export function createBrassButtHinge(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const knuckle = new THREE.CylinderGeometry(0.0042, 0.0042, 0.044, 12)
  parts.push(knuckle)
  for (const sy of [-0.024, 0.024]) {
    const finial = new THREE.SphereGeometry(0.0044, 10, 8)
    finial.translate(0, sy, 0)
    parts.push(finial)
  }
  const leaf = createBevelledBox(0.014, 0.040, 0.003, 0.0006)
  leaf.translate(0.007, 0, -0.001)
  parts.push(leaf)

  const nonIdx = parts.map((g) => (g.index ? g.toNonIndexed() : g))
  const merged = mergeGeometries(nonIdx, false)!
  for (const g of parts) g.dispose()
  for (const g of nonIdx) g.dispose()
  merged.computeVertexNormals()
  return merged
}
