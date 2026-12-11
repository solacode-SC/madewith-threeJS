import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { MOON_POS } from './SkyPhenomena'
import { DRAGON_PERCH_POS } from './StarlitMountain'

interface Keyframe {
  t: number
  pos: [number, number, number]
  target: [number, number, number]
  trackDragon?: number // 0..1 blend toward close-up dragon tracking shot
}

// 90-second 6-Act film choreography synced to the dragon's 43s loop
// (Roar + Monster Breach 1 at 32.7..39.5s, Roar + Monster Breach 2 at 75.7..82.5s)
const KEYFRAMES: Keyframe[] = [
  // Act I (0-14s): Iconic Hero Tree -> Low Shore Pier, Rowboat, Mushrooms & Reflections
  { t: 0.0, pos: [0.05, 1.65, 11.8], target: [0.05, 1.45, 0.0] },
  { t: 3.5, pos: [-0.45, 1.55, 10.6], target: [0.0, 1.5, 0.0] },
  { t: 8.5, pos: [-4.3, 1.2, 6.8], target: [-1.1, 1.15, 0.35] },
  { t: 14.0, pos: [-7.2, 2.2, 4.2], target: [-4.6, 1.35, -1.8] },

  // Act II (14-28s): Weeping Willow -> Jumping Fish -> Twin Pine -> Ancient Bonsai -> Night Birds
  { t: 19.5, pos: [-2.2, 2.6, 8.8], target: [0.6, 1.2, -1.2] },
  { t: 24.5, pos: [9.4, 3.0, 5.2], target: [2.8, 1.8, -2.6] },
  { t: 28.0, pos: [6.8, 5.8, 13.5], target: [3.2, 5.5, -10.0] },

  // Act III (28-44s): Wide Vista of First Dragon Summit Ascent, Red Fire Roar & Lake Monster Breach
  { t: 32.0, pos: [3.2, 10.8, 34.5], target: [2.2, 11.5, -18.0] },
  { t: 36.0, pos: [1.0, 11.2, 33.0], target: [0.2, 11.2, -18.5] },
  { t: 40.5, pos: [4.5, 9.6, 26.5], target: [6.5, 13.5, -20.0] },
  { t: 44.0, pos: [6.2, 6.4, 11.5], target: [0.0, 4.2, -2.5] },

  // Act IV (44-58s): Dynamic Close-Up Aerial Tracking Shot Alongside the Soaring Dragon
  { t: 46.5, pos: [4.0, 6.0, 9.0], target: [0.0, 4.5, -2.0], trackDragon: 1.0 },
  { t: 55.5, pos: [-4.0, 6.2, 8.5], target: [0.0, 4.5, -2.0], trackDragon: 1.0 },
  { t: 58.5, pos: [-7.5, 13.5, -2.5], target: [-12.0, 18.0, -28.0], trackDragon: 0.0 },

  // Act V (58.5-71.5s): Close-Up 3D Cratered Blood-Red Moon -> Pan Across Sky to 5x Mountain & Crags
  { t: 62.0, pos: [-9.5, 20.8, -16.5], target: [MOON_POS.x, MOON_POS.y, MOON_POS.z] },
  { t: 65.0, pos: [-2.5, 21.8, -17.5], target: [MOON_POS.x + 2.0, MOON_POS.y - 0.5, MOON_POS.z] },
  {
    t: 69.5,
    pos: [10.5, 18.5, -11.5],
    target: [DRAGON_PERCH_POS.x, DRAGON_PERCH_POS.y - 3.5, DRAGON_PERCH_POS.z],
  },
  { t: 72.5, pos: [6.0, 13.5, 25.0], target: [6.0, 13.0, -18.0] },

  // Act VI (72.5-84.5s): GRAND CLIMAX — Dragon Roars Red Fire Toward Moon + Colossal Lake Monster Breach!
  { t: 75.5, pos: [1.5, 11.2, 36.0], target: [0.4, 10.6, -18.0] },
  { t: 79.2, pos: [-0.8, 9.8, 30.5], target: [-0.6, 9.2, -16.5] },
  { t: 83.2, pos: [1.8, 10.5, 33.5], target: [1.2, 10.2, -16.0] },

  // Act VII (84.5-90.0s): Dragon Takeoff -> Serene Final Wide Moonlit Lake & Hero Tree Finale
  { t: 86.5, pos: [0.6, 4.4, 18.5], target: [0.2, 2.2, -3.5] },
  { t: 90.0, pos: [0.05, 2.1, 13.2], target: [0.05, 1.75, 0.0] },
]

function smoothstep01(x: number) {
  const c = THREE.MathUtils.clamp(x, 0, 1)
  return c * c * (3 - 2 * c)
}

interface CinemaDirectorProps {
  dragonPosRef: React.RefObject<THREE.Vector3>
}

export function CinemaDirector({ dragonPosRef }: CinemaDirectorProps) {
  const { camera } = useThree()
  const smoothPos = useRef(new THREE.Vector3(...KEYFRAMES[0].pos))
  const smoothTarget = useRef(new THREE.Vector3(...KEYFRAMES[0].target))
  const initialized = useRef(false)

  const kPos = useMemo(() => new THREE.Vector3(), [])
  const kTarget = useMemo(() => new THREE.Vector3(), [])
  const dPos = useMemo(() => new THREE.Vector3(), [])
  const dOffset = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ clock }, delta) => {
    const override = (
      window as unknown as {
        __overrideCamera?: { pos: [number, number, number]; target: [number, number, number] } | null
      }
    ).__overrideCamera
    if (override) {
      camera.position.set(...override.pos)
      camera.lookAt(...override.target)
      return
    }

    const t = clock.getElapsedTime()

    // Locate surrounding keyframes
    let idx = 0
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (t >= KEYFRAMES[i].t) idx = i
    }
    const a = KEYFRAMES[idx]
    const b = KEYFRAMES[Math.min(KEYFRAMES.length - 1, idx + 1)]
    const span = Math.max(0.001, b.t - a.t)
    const u = smoothstep01((t - a.t) / span)

    kPos.set(
      THREE.MathUtils.lerp(a.pos[0], b.pos[0], u),
      THREE.MathUtils.lerp(a.pos[1], b.pos[1], u),
      THREE.MathUtils.lerp(a.pos[2], b.pos[2], u),
    )
    kTarget.set(
      THREE.MathUtils.lerp(a.target[0], b.target[0], u),
      THREE.MathUtils.lerp(a.target[1], b.target[1], u),
      THREE.MathUtils.lerp(a.target[2], b.target[2], u),
    )

    const trackWeight = THREE.MathUtils.lerp(a.trackDragon ?? 0, b.trackDragon ?? 0, u)
    if (trackWeight > 0.001 && dragonPosRef.current.y < 50) {
      dPos.copy(dragonPosRef.current)
      // Graceful orbiting close-up offset alongside the soaring dragon
      const orbitA = t * 0.35
      dOffset.set(Math.cos(orbitA) * 5.6, 1.45, Math.sin(orbitA) * 5.6 + 2.2)
      kPos.lerp(dPos.clone().add(dOffset), trackWeight)
      kTarget.lerp(dPos, trackWeight)
    }

    if (!initialized.current) {
      smoothPos.current.copy(kPos)
      smoothTarget.current.copy(kTarget)
      initialized.current = true
    } else {
      const alpha = 1 - Math.exp(-3.2 * Math.min(delta, 0.05))
      smoothPos.current.lerp(kPos, alpha)
      smoothTarget.current.lerp(kTarget, alpha)
    }

    camera.position.copy(smoothPos.current)
    camera.lookAt(smoothTarget.current)
  })

  return null
}
