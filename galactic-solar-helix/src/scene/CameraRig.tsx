import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { CAMERA_PRESETS, type CameraPresetId } from './galacticMath'

interface CameraRigProps {
  presetId: CameraPresetId
  presetTrigger: number
  sunPosRef: React.RefObject<THREE.Vector3>
  sunTangentRef: React.RefObject<THREE.Vector3>
  planetPositionsRef: React.RefObject<Record<string, THREE.Vector3>>
  isFilmMode?: boolean
  isShortAspect?: boolean
  onCinemaShotChange?: (shotTitle: string) => void
  onUserOrbitInterrupt?: () => void
}

const FILM_CYCLE_SECONDS = 80

export function CameraRig({
  presetId,
  presetTrigger,
  sunPosRef,
  sunTangentRef,
  planetPositionsRef,
  isFilmMode = false,
  isShortAspect = false,
  onCinemaShotChange,
  onUserOrbitInterrupt,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null)
  const { camera } = useThree()

  const isTransitioningRef = useRef(false)
  const cinemaTimeRef = useRef(0)
  const lastShotIdxRef = useRef(-1)

  const desiredPosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.hero.position))
  const desiredTargetRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.hero.target))
  const prevSunPosRef = useRef(new THREE.Vector3())
  const hasPrevSunRef = useRef(false)

  const tmpOffset = useMemo(() => new THREE.Vector3(), [])
  const tmpSide = useMemo(() => new THREE.Vector3(), [])
  const tmpUp = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const tmpDelta = useMemo(() => new THREE.Vector3(), [])
  const tmpGoalPos = useMemo(() => new THREE.Vector3(), [])
  const tmpGoalTarget = useMemo(() => new THREE.Vector3(), [])

  // For vertical 9:16 short-form video, pull back slightly on wide shots so nothing clips horizontally
  const distMul = isShortAspect ? 1.32 : 1.0

  useEffect(() => {
    const preset = CAMERA_PRESETS[presetId]
    if (preset.cinemaTour) {
      cinemaTimeRef.current = 0
      lastShotIdxRef.current = -1
      isTransitioningRef.current = false
    } else if (preset.followSun) {
      const sun = sunPosRef.current
      const tan = sunTangentRef.current
      tmpSide.crossVectors(tmpUp, tan).normalize()
      desiredPosRef.current
        .copy(sun)
        .addScaledVector(tan, 12.5)
        .addScaledVector(tmpSide, 11.0)
        .addScaledVector(tmpUp, 6.2)
      desiredTargetRef.current.copy(sun).addScaledVector(tan, -3.5)
      hasPrevSunRef.current = false
      isTransitioningRef.current = true
    } else {
      desiredPosRef.current.set(...preset.position)
      desiredTargetRef.current.set(...preset.target)
      isTransitioningRef.current = true
    }
  }, [presetId, presetTrigger, sunPosRef, sunTangentRef, tmpSide, tmpUp])

  useFrame((_, delta) => {
    const controls = controlsRef.current
    if (!controls) return
    const dt = Math.min(delta, 0.05)

    const preset = CAMERA_PRESETS[presetId]

    if (preset.cinemaTour || isFilmMode) {
      cinemaTimeRef.current = (cinemaTimeRef.current + dt) % FILM_CYCLE_SECONDS
      const t = cinemaTimeRef.current
      const sun = sunPosRef.current
      const tan = sunTangentRef.current
      tmpSide.crossVectors(tmpUp, tan).normalize()

      let shotIdx = 0
      let shotLabel = 'ACT I · MILKY WAY & SOLAR HELIX'
      let smoothSpeed = 2.0

      if (t < 9) {
        // Act I (0-9s): Grand Milky Way Establishing Swoop
        shotIdx = 0
        shotLabel = 'ACT I · MILKY WAY & SOLAR HELIX'
        const p = t / 9
        const angle = -0.38 + p * 0.56
        tmpGoalPos.set(
          (Math.sin(angle) * 56 - 4) * distMul,
          20.5 - Math.sin(p * Math.PI) * 5.0,
          Math.cos(angle) * 56 * distMul
        )
        tmpGoalTarget.set(-3 + p * 4, -1.0, 4 - p * 3)
        smoothSpeed = 1.9
      } else if (t < 17) {
        // Act II (9-17s): Sagittarius A* Black Hole & Crimson Fermi Bubbles
        shotIdx = 1
        shotLabel = 'ACT II · SAGITTARIUS A* & FERMI LOBES'
        const p = (t - 9) / 8
        const angle = -0.35 + p * 1.25
        const r = (20.5 + p * 5.5) * (isShortAspect ? 1.18 : 1.0)
        tmpGoalPos.set(
          Math.sin(angle) * r,
          2.2 + Math.sin(p * Math.PI) * 8.2,
          Math.cos(angle) * r
        )
        tmpGoalTarget.set(0, 0.4, 0)
        smoothSpeed = 2.3
      } else if (t < 25) {
        // Act III (17-25s): Undulating Emerald Galactic Wave & Heliosphere Chase
        shotIdx = 2
        shotLabel = 'ACT III · GALACTIC WAVE & HELIOSPHERE'
        const p = (t - 17) / 8
        const sweep = (p - 0.5) * 1.1
        tmpGoalPos
          .copy(sun)
          .addScaledVector(tan, (14.5 - p * 6.0) * (isShortAspect ? 1.2 : 1.0))
          .addScaledVector(tmpSide, Math.cos(sweep) * 14.5 * (isShortAspect ? 1.2 : 1.0))
          .addScaledVector(tmpUp, 6.2 + Math.sin(p * Math.PI) * 3.0)
        tmpGoalTarget.copy(sun).addScaledVector(tan, -3.8)
        smoothSpeed = 2.8
      } else if (t < 33) {
        // Act IV (25-33s): The Sun (Helios) & Inner Rocky Corkscrew (Mercury, Venus, Mars)
        shotIdx = 3
        shotLabel = 'ACT IV · HELIOS & INNER HELICAL COILS'
        const p = (t - 25) / 8
        const ang = p * 1.4 - 0.5
        const r = 6.2 * (isShortAspect ? 1.22 : 1.0)
        tmpGoalPos
          .copy(sun)
          .addScaledVector(tan, Math.cos(ang) * r)
          .addScaledVector(tmpSide, Math.sin(ang) * r)
          .addScaledVector(tmpUp, 2.2 + Math.sin(p * Math.PI) * 1.8)
        tmpGoalTarget.copy(sun)
        smoothSpeed = 3.8
      } else if (t < 42) {
        // Act V (33-42s): Realistic Earth & Moon Close-Up
        shotIdx = 4
        shotLabel = 'ACT V · EARTH, CLOUDS & MOON'
        const p = (t - 33) / 9
        const earthPos = planetPositionsRef.current['earth'] ?? sun
        const orbitA = p * 1.65 - 0.4
        const r = 1.65 * (isShortAspect ? 1.15 : 1.0)
        tmpGoalPos.set(
          earthPos.x + Math.cos(orbitA) * r,
          earthPos.y + 0.45 + Math.sin(p * Math.PI) * 0.35,
          earthPos.z + Math.sin(orbitA) * r
        )
        tmpGoalTarget.copy(earthPos)
        smoothSpeed = 4.6
      } else if (t < 50) {
        // Act VI (42-50s): Jupiter & Great Red Spot Flyby
        shotIdx = 5
        shotLabel = 'ACT VI · JUPITER & GREAT RED SPOT'
        const p = (t - 42) / 8
        const jupPos = planetPositionsRef.current['jupiter'] ?? sun
        const orbitA = 0.5 + p * 1.5
        const r = 2.65 * (isShortAspect ? 1.18 : 1.0)
        tmpGoalPos.set(
          jupPos.x + Math.cos(orbitA) * r,
          jupPos.y + 0.72 - p * 0.35,
          jupPos.z + Math.sin(orbitA) * r
        )
        tmpGoalTarget.copy(jupPos)
        smoothSpeed = 4.4
      } else if (t < 59) {
        // Act VII (50-59s): Saturn & Cassini-Divided Rings Showcase
        shotIdx = 6
        shotLabel = 'ACT VII · SATURN & CASSINI RINGS'
        const p = (t - 50) / 9
        const satPos = planetPositionsRef.current['saturn'] ?? sun
        const orbitA = 0.9 + p * 1.55
        const r = 3.15 * (isShortAspect ? 1.22 : 1.0)
        tmpGoalPos.set(
          satPos.x + Math.cos(orbitA) * r,
          satPos.y + 1.15 - p * 0.5,
          satPos.z + Math.sin(orbitA) * r
        )
        tmpGoalTarget.copy(satPos)
        smoothSpeed = 4.2
      } else if (t < 66) {
        // Act VIII (59-66s): Ice Giants (Uranus & Neptune) at the Heliospheric Frontier
        shotIdx = 7
        shotLabel = 'ACT VIII · URANUS, NEPTUNE & HELIOPAUSE'
        const p = (t - 59) / 7
        const nepPos = planetPositionsRef.current['neptune'] ?? sun
        const orbitA = 0.4 + p * 1.35
        const r = 2.4 * (isShortAspect ? 1.18 : 1.0)
        tmpGoalPos.set(
          nepPos.x + Math.cos(orbitA) * r,
          nepPos.y + 0.75,
          nepPos.z + Math.sin(orbitA) * r
        )
        tmpGoalTarget.copy(nepPos)
        smoothSpeed = 4.2
      } else if (t < 73) {
        // Act IX (66-73s): Overhead Milky Way Spiral Arms Overview
        shotIdx = 8
        shotLabel = 'ACT IX · MILKY WAY SPIRAL ARMS'
        const p = (t - 66) / 7
        const ang = p * 0.65
        tmpGoalPos.set(
          Math.sin(ang) * 24 * distMul,
          64 * distMul,
          Math.cos(ang) * 24 * distMul
        )
        tmpGoalTarget.set(0, 0, 0)
        smoothSpeed = 2.0
      } else {
        // Act X (73-80s): Grand Finale Hero Panorama Pullback
        shotIdx = 9
        shotLabel = 'ACT X · COSMIC HELIX FINALE'
        const p = (t - 73) / 7
        tmpGoalPos.set(
          (-18 + p * 6) * distMul,
          22 - p * 4,
          (50 + p * 8) * distMul
        )
        tmpGoalTarget.set(-2, -1.2, 3)
        smoothSpeed = 2.0
      }

      if (shotIdx !== lastShotIdxRef.current) {
        lastShotIdxRef.current = shotIdx
        onCinemaShotChange?.(shotLabel)
      }

      const alpha = 1 - Math.exp(-dt * smoothSpeed)
      camera.position.lerp(tmpGoalPos, alpha)
      controls.target.lerp(tmpGoalTarget, alpha)
    } else if (preset.followSun) {
      const sun = sunPosRef.current
      if (isTransitioningRef.current) {
        const tan = sunTangentRef.current
        tmpSide.crossVectors(tmpUp, tan).normalize()
        tmpOffset
          .copy(sun)
          .addScaledVector(tan, 12.5)
          .addScaledVector(tmpSide, 11.0)
          .addScaledVector(tmpUp, 6.2)

        const lerpAlpha = 1 - Math.exp(-dt * 3.8)
        camera.position.lerp(tmpOffset, lerpAlpha)
        desiredTargetRef.current.copy(sun).addScaledVector(tan, -3.2)
        controls.target.lerp(desiredTargetRef.current, lerpAlpha)

        if (camera.position.distanceTo(tmpOffset) < 0.35) {
          isTransitioningRef.current = false
          prevSunPosRef.current.copy(sun)
          hasPrevSunRef.current = true
        }
      } else {
        if (hasPrevSunRef.current) {
          tmpDelta.subVectors(sun, prevSunPosRef.current)
          camera.position.add(tmpDelta)
          controls.target.add(tmpDelta)
        }
        prevSunPosRef.current.copy(sun)
        hasPrevSunRef.current = true
      }
    } else if (isTransitioningRef.current) {
      const lerpAlpha = 1 - Math.exp(-dt * 4.2)
      camera.position.lerp(desiredPosRef.current, lerpAlpha)
      controls.target.lerp(desiredTargetRef.current, lerpAlpha)

      if (
        camera.position.distanceTo(desiredPosRef.current) < 0.15 &&
        controls.target.distanceTo(desiredTargetRef.current) < 0.15
      ) {
        isTransitioningRef.current = false
      }
    }

    controls.update()
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      minDistance={1.1}
      maxDistance={155}
      onStart={() => {
        isTransitioningRef.current = false
        if (CAMERA_PRESETS[presetId].cinemaTour && !isFilmMode) {
          onUserOrbitInterrupt?.()
        }
      }}
    />
  )
}
