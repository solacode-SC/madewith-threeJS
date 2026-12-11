import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

type StarKind = 'cross' | 'hollowX' | 'dot'

interface HeroStarSpec {
  pos: [number, number, number]
  kind: StarKind
  scale: number
  phase: number
}

// Signature stars placed in 3D space so from the Hero view they faithfully echo
// the exact constellation framing the tree in the reference artwork
const HERO_STARS: HeroStarSpec[] = [
  // Left sky
  { pos: [-5.1, 6.2, -10.0], kind: 'dot', scale: 0.14, phase: 0.2 },
  { pos: [-3.9, 5.4, -12.0], kind: 'dot', scale: 0.14, phase: 1.5 },
  { pos: [-5.2, 4.7, -11.5], kind: 'hollowX', scale: 0.34, phase: 0.9 },
  { pos: [-5.1, 3.4, -10.5], kind: 'cross', scale: 0.62, phase: 0.0 },
  { pos: [-5.3, 2.3, -11.0], kind: 'dot', scale: 0.14, phase: 2.1 },
  { pos: [-4.2, 1.9, -10.0], kind: 'dot', scale: 0.14, phase: 3.0 },
  { pos: [-5.0, 1.2, -11.0], kind: 'dot', scale: 0.15, phase: 1.1 },
  { pos: [-3.9, 1.0, -9.5], kind: 'dot', scale: 0.13, phase: 2.7 },

  // Upper sky
  { pos: [-2.1, 5.7, -10.0], kind: 'cross', scale: 0.66, phase: 1.2 },
  { pos: [0.05, 5.5, -11.0], kind: 'hollowX', scale: 0.36, phase: 2.4 },
  { pos: [1.8, 6.2, -12.5], kind: 'dot', scale: 0.14, phase: 0.7 },
  { pos: [2.8, 5.3, -11.5], kind: 'dot', scale: 0.14, phase: 1.9 },

  // Right sky
  { pos: [4.3, 5.7, -12.0], kind: 'dot', scale: 0.15, phase: 0.4 },
  { pos: [4.2, 4.7, -10.5], kind: 'hollowX', scale: 0.38, phase: 1.7 },
  { pos: [5.4, 3.6, -11.0], kind: 'hollowX', scale: 0.36, phase: 2.9 },
  { pos: [4.2, 3.1, -11.5], kind: 'dot', scale: 0.14, phase: 0.8 },
  { pos: [5.1, 1.1, -10.5], kind: 'cross', scale: 0.46, phase: 2.2 },
  { pos: [3.8, 0.7, -9.8], kind: 'dot', scale: 0.14, phase: 1.4 },
]

function makePixelStarTexture(kind: StarKind): THREE.CanvasTexture {
  const size = 9
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)

  // R = 255 (bright cream), G = 255 (sharp 1-bit bypass!), B = 255
  ctx.fillStyle = '#FFFFFF'

  if (kind === 'cross') {
    // 7x7 4-point diamond/plus sparkle star (exact match to reference)
    const pixels: [number, number][] = [
      [4, 1],
      [4, 2],
      [3, 3],
      [4, 3],
      [5, 3],
      [1, 4],
      [2, 4],
      [3, 4],
      [4, 4],
      [5, 4],
      [6, 4],
      [7, 4],
      [3, 5],
      [4, 5],
      [5, 5],
      [4, 6],
      [4, 7],
    ]
    for (const [x, y] of pixels) ctx.fillRect(x, y, 1, 1)
  } else if (kind === 'hollowX') {
    // 3x3 hollow X star (4 diagonal corners around empty center)
    const pixels: [number, number][] = [
      [3, 3],
      [5, 3],
      [3, 5],
      [5, 5],
    ]
    for (const [x, y] of pixels) ctx.fillRect(x, y, 1, 1)
  } else {
    // Crisp 1-pixel pinprick star
    ctx.fillRect(4, 4, 1, 1)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.magFilter = THREE.NearestFilter
  tex.minFilter = THREE.NearestFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  return tex
}

function seededRandom(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123
  return x - Math.floor(x)
}

interface StarfieldProps {
  firefliesEnabled: boolean
}

export function Starfield({ firefliesEnabled }: StarfieldProps) {
  const heroRefs = useRef<(THREE.Sprite | null)[]>([])
  const fireflyGroupRef = useRef<THREE.Group>(null)

  const { textures, materials, domeStars, fireflies } = useMemo(() => {
    const texMap: Record<StarKind, THREE.CanvasTexture> = {
      cross: makePixelStarTexture('cross'),
      hollowX: makePixelStarTexture('hollowX'),
      dot: makePixelStarTexture('dot'),
    }

    const matMap: Record<StarKind, THREE.SpriteMaterial> = {
      cross: new THREE.SpriteMaterial({
        map: texMap.cross,
        transparent: true,
        alphaTest: 0.5,
        depthWrite: false,
      }),
      hollowX: new THREE.SpriteMaterial({
        map: texMap.hollowX,
        transparent: true,
        alphaTest: 0.5,
        depthWrite: false,
      }),
      dot: new THREE.SpriteMaterial({
        map: texMap.dot,
        transparent: true,
        alphaTest: 0.5,
        depthWrite: false,
      }),
    }

    // Surrounding 360° 3D celestial dome of stars for full orbit exploration
    const dome: HeroStarSpec[] = []
    for (let i = 0; i < 150; i++) {
      const r1 = seededRandom(i * 3 + 1)
      const r2 = seededRandom(i * 3 + 2)
      const r3 = seededRandom(i * 3 + 3)

      const theta = r1 * Math.PI * 2
      // Keep above the lake horizon (y > 0.8)
      const phi = r2 * Math.PI * 0.44 + 0.05
      const radius = 20 + r3 * 22

      const x = Math.cos(theta) * Math.cos(phi) * radius
      const y = Math.sin(phi) * radius + 0.8
      const z = Math.sin(theta) * Math.cos(phi) * radius

      // Avoid crowding directly behind the hero tree silhouette
      if (z < -6 && Math.abs(x) < 5.5 && y < 7.5) continue

      const kindRoll = seededRandom(i * 7 + 19)
      const kind: StarKind =
        kindRoll > 0.86 ? 'cross' : kindRoll > 0.64 ? 'hollowX' : 'dot'
      const scale =
        kind === 'cross'
          ? 0.72 + seededRandom(i + 41) * 0.35
          : kind === 'hollowX'
            ? 0.45 + seededRandom(i + 53) * 0.25
            : 0.22 + seededRandom(i + 67) * 0.14

      dome.push({
        pos: [x, y, z],
        kind,
        scale,
        phase: seededRandom(i + 99) * Math.PI * 2,
      })
    }

    // Subtle Milky Way cosmic star-dust band arching diagonally across the upper night sky
    for (let i = 0; i < 110; i++) {
      const u = seededRandom(i * 11 + 201)
      const spread = (seededRandom(i * 11 + 202) - 0.5) * 0.22
      const theta = u * Math.PI * 2
      // Tilted great-circle galactic band
      const phi = Math.max(0.08, 0.22 + Math.sin(theta + 0.6) * 0.32 + spread)
      const radius = 34 + seededRandom(i * 11 + 203) * 14

      const x = Math.cos(theta) * Math.cos(phi) * radius
      const y = Math.sin(phi) * radius + 2.0
      const z = Math.sin(theta) * Math.cos(phi) * radius

      dome.push({
        pos: [x, y, z],
        kind: 'dot',
        scale: 0.14 + seededRandom(i * 11 + 204) * 0.1,
        phase: seededRandom(i * 11 + 205) * Math.PI * 2,
      })
    }

    // Gentle floating fireflies / star-motes around the tree & shoreline
    const flies = Array.from({ length: 24 }, (_, i) => {
      const angle = seededRandom(i * 5 + 3) * Math.PI * 2
      const rad = 1.6 + seededRandom(i * 5 + 4) * 3.8
      const baseY = 0.25 + seededRandom(i * 5 + 5) * 3.2
      return {
        angle,
        rad,
        baseY,
        speed: 0.18 + seededRandom(i * 5 + 6) * 0.28,
        bobSpeed: 0.8 + seededRandom(i * 5 + 7) * 1.1,
        phase: seededRandom(i * 5 + 8) * Math.PI * 2,
      }
    })

    return {
      textures: texMap,
      materials: matMap,
      domeStars: dome,
      fireflies: flies,
    }
  }, [])

  // Keep reference to textures for cleanup if needed
  void textures

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()

    // Subtle quantized twinkle on hero stars
    for (let i = 0; i < HERO_STARS.length; i++) {
      const sprite = heroRefs.current[i]
      if (!sprite) continue
      const spec = HERO_STARS[i]
      const pulse = 0.88 + 0.18 * Math.sin(t * 1.8 + spec.phase)
      sprite.scale.setScalar(spec.scale * pulse)
    }

    // Drift fireflies lazily around the tree & lake
    if (fireflyGroupRef.current && firefliesEnabled) {
      const children = fireflyGroupRef.current.children
      for (let i = 0; i < children.length; i++) {
        const f = fireflies[i]
        const child = children[i]
        const a = f.angle + t * f.speed * 0.25
        child.position.set(
          Math.cos(a) * f.rad,
          f.baseY + Math.sin(t * f.bobSpeed + f.phase) * 0.28,
          Math.sin(a) * f.rad * 0.85,
        )
        const blink = Math.sin(t * 2.4 + f.phase) > -0.35 ? 0.12 : 0.0
        child.scale.setScalar(blink)
      }
    }
  })

  return (
    <group name="starfield">
      {/* Hero constellation stars */}
      {HERO_STARS.map((star, idx) => (
        <sprite
          key={`hero-star-${idx}`}
          ref={(el) => {
            heroRefs.current[idx] = el
          }}
          position={star.pos}
          scale={[star.scale, star.scale, 1]}
          material={materials[star.kind]}
        />
      ))}

      {/* 360° 3D celestial star dome */}
      {domeStars.map((star, idx) => (
        <sprite
          key={`dome-star-${idx}`}
          position={star.pos}
          scale={[star.scale, star.scale, 1]}
          material={materials[star.kind]}
        />
      ))}

      {/* Floating night fireflies */}
      {firefliesEnabled && (
        <group ref={fireflyGroupRef} name="fireflies">
          {fireflies.map((_, idx) => (
            <sprite
              key={`firefly-${idx}`}
              material={materials.dot}
              scale={[0.12, 0.12, 1]}
            />
          ))}
        </group>
      )}
    </group>
  )
}
