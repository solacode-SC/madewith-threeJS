import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { QualityTier } from '../state'
import { createCanvasTexture, createRng } from '../textures/random'

export const MIRROR_CENTER_Y = 1.45
export const MIRROR_RADIUS = 0.35 // 0.70 m across
export const MIRROR_WALL_Z = -1.795

export interface RoundMirrorHandle {
  group: THREE.Group
  reflector: Reflector
  setQuality: (quality: QualityTier) => void
  dispose: () => void
}

/**
 * Generates an alpha-blended antique mirror edge-ageing vignette + faint chamfered bevel sheen
 * overlaid cleanly over the live Reflector surface without obstructing the centre reflection.
 */
function createMirrorAgeingOverlayTexture(): THREE.CanvasTexture {
  const size = 512
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const cx = size * 0.5
  const cy = size * 0.5
  const r = size * 0.5

  ctx.clearRect(0, 0, size, size)

  // Faint warm mercury-glass edge tarnish & foxing around the outer 12% rim only
  const vig = ctx.createRadialGradient(cx, cy, r * 0.78, cx, cy, r)
  vig.addColorStop(0, 'rgba(28, 25, 20, 0)')
  vig.addColorStop(0.55, 'rgba(38, 34, 26, 0.08)')
  vig.addColorStop(0.84, 'rgba(42, 36, 26, 0.28)')
  vig.addColorStop(1, 'rgba(24, 20, 14, 0.52)')
  ctx.fillStyle = vig
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()

  // Crisp delicate inner bevel highlight line at 92% radius
  ctx.strokeStyle = 'rgba(245, 240, 224, 0.28)'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(cx, cy, r * 0.925, 0, Math.PI * 2)
  ctx.stroke()

  // Delicate antique silvering speckles strictly around the outer perimeter
  const rng = createRng(33197)
  for (let i = 0; i < 160; i++) {
    const a = rng() * Math.PI * 2
    const rad = r * (0.86 + rng() * 0.13)
    ctx.fillStyle = `rgba(48, 42, 32, ${0.08 + rng() * 0.22})`
    ctx.beginPath()
    ctx.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 1.5 + rng() * 4.5, 0, Math.PI * 2)
    ctx.fill()
  }

  return createCanvasTexture(c, true, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping)
}

/**
 * Builds the 0.70 m round wall mirror centred at (0, 1.45, -1.795) in an aged bronze frame
 * with real depth, bevelled inner rim, subtle antique tint & edge ageing, and live Reflector.
 * Renders at half resolution on Low quality and avoids recursive reflections.
 */
export function createRoundMirror(
  bronzeMat: THREE.MeshStandardMaterial,
  initialQuality: QualityTier
): RoundMirrorHandle {
  const group = new THREE.Group()
  group.name = 'antique-round-mirror'
  group.position.set(0, MIRROR_CENTER_Y, MIRROR_WALL_Z)

  // --- 1. LIVE REFLECTOR DISC (r = 0.342 m inside bevelled bronze frame) ---
  const res = initialQuality === 'high' ? 1024 : 512
  const reflectorGeo = new THREE.CircleGeometry(MIRROR_RADIUS - 0.008, 84)
  const reflector = new Reflector(reflectorGeo, {
    color: 0xd8d2c6, // Subtle warm silvered glass tint
    textureWidth: res,
    textureHeight: res,
    clipBias: 0.002,
    multisample: initialQuality === 'high' ? 2 : 0,
  })
  reflector.name = 'mirror-reflector-surface'
  reflector.position.z = 0.015
  group.add(reflector)

  // --- 2. SUBTLE EDGE AGEING & BEVEL HIGHLIGHT OVERLAY (lit MeshStandardMaterial so pitch black when room is dark!) ---
  const ageTex = createMirrorAgeingOverlayTexture()
  const ageMat = new THREE.MeshStandardMaterial({
    map: ageTex,
    roughness: 0.35,
    metalness: 0.25,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  const ageGeo = new THREE.CircleGeometry(MIRROR_RADIUS - 0.008, 64)
  const ageMesh = new THREE.Mesh(ageGeo, ageMat)
  ageMesh.position.z = 0.0158
  ageMesh.renderOrder = 3
  group.add(ageMesh)

  // --- 3. AGED BRONZE MOULDED FRAME WITH REAL DEPTH & BEVELLED RIM ---
  const frameParts: THREE.BufferGeometry[] = []

  // Turned 3D cross-section profile rotated around Z (using LatheGeometry rotated to Z!)
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(MIRROR_RADIUS - 0.016, 0.015), // Inner glass seat
    new THREE.Vector2(MIRROR_RADIUS - 0.006, 0.025), // Bevelled inner rabbet lip
    new THREE.Vector2(MIRROR_RADIUS + 0.004, 0.032), // Raised front bead
    new THREE.Vector2(MIRROR_RADIUS + 0.018, 0.034), // Outer domed ogee crest
    new THREE.Vector2(MIRROR_RADIUS + 0.032, 0.026), // Stepped outer cove
    new THREE.Vector2(MIRROR_RADIUS + 0.038, 0.016), // Outer rim flange
    new THREE.Vector2(MIRROR_RADIUS + 0.038, 0.0),   // Flush against back wall
    new THREE.Vector2(MIRROR_RADIUS - 0.016, 0.0),
  ]
  const rimLathe = new THREE.LatheGeometry(profile, 96)
  rimLathe.rotateX(Math.PI / 2)
  frameParts.push(rimLathe)

  // Subtle inner beaded bronze fillet ring hugging the mirror bevel
  const innerBead = new THREE.TorusGeometry(MIRROR_RADIUS - 0.006, 0.0042, 10, 96)
  innerBead.translate(0, 0, 0.023)
  frameParts.push(innerBead)

  // Dark solid backing disc behind mirror so zero light leaks through the back wall
  const backDisc = new THREE.CylinderGeometry(MIRROR_RADIUS + 0.03, MIRROR_RADIUS + 0.03, 0.012, 64)
  backDisc.rotateX(Math.PI / 2)
  backDisc.translate(0, 0, 0.006)
  frameParts.push(backDisc)

  const fNonIdx = frameParts.map((g) => (g.index ? g.toNonIndexed() : g))
  const frameGeo = mergeGeometries(fNonIdx, false)!
  for (const g of frameParts) g.dispose()
  for (const g of fNonIdx) g.dispose()
  frameGeo.computeVertexNormals()

  const frameMesh = new THREE.Mesh(frameGeo, bronzeMat)
  frameMesh.name = 'mirror-aged-bronze-frame'
  frameMesh.castShadow = true
  frameMesh.receiveShadow = true
  group.add(frameMesh)

  return {
    group,
    reflector,
    setQuality: (quality) => {
      const targetSize = quality === 'high' ? 1024 : 512
      reflector.getRenderTarget().setSize(targetSize, targetSize)
    },
    dispose: () => {
      reflector.dispose()
      reflectorGeo.dispose()
      ageGeo.dispose()
      ageTex.dispose()
      ageMat.dispose()
      frameGeo.dispose()
    },
  }
}
