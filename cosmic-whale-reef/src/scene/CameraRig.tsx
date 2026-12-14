import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import {
  CAMERA_PRESETS,
  CELESTIAL_LAYOUT,
  REEF_LAYOUT,
  type CameraPresetId,
  type WhaleFeedingState,
} from './palette'
import { getGroundHeight } from './CosmicReef'

const CAMERA_OBSTACLES = [
  { center: new THREE.Vector3(...CELESTIAL_LAYOUT.oceanPlanet.center), minDist: CELESTIAL_LAYOUT.oceanPlanet.radius + 2.4 },
  { center: new THREE.Vector3(...CELESTIAL_LAYOUT.terracottaPlanet.center), minDist: CELESTIAL_LAYOUT.terracottaPlanet.radius + 2.2 },
  { center: new THREE.Vector3(...CELESTIAL_LAYOUT.crescentMoon.center), minDist: CELESTIAL_LAYOUT.crescentMoon.radius * 1.25 + 2.5 },
  { center: new THREE.Vector3(...CELESTIAL_LAYOUT.lowerCoralPlanet.center), minDist: CELESTIAL_LAYOUT.lowerCoralPlanet.radius + 2.2 },
  { center: new THREE.Vector3(...CELESTIAL_LAYOUT.farGasGiant.center), minDist: CELESTIAL_LAYOUT.farGasGiant.radius + 2.6 },
]

interface CameraRigProps {
  presetId: CameraPresetId
  presetTrigger: number
  parallaxEnabled: boolean
  speedMultiplier: number
  whaleWorldPosRef: React.RefObject<THREE.Vector3>
  whaleForwardRef: React.RefObject<THREE.Vector3>
  feedingStateRef: React.RefObject<WhaleFeedingState>
}

export function CameraRig({
  presetId,
  presetTrigger,
  parallaxEnabled,
  speedMultiplier,
  whaleWorldPosRef,
  whaleForwardRef,
  feedingStateRef,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const { camera } = useThree()

  const pointerTarget = useRef(new THREE.Vector2(0, 0))
  const pointerSmooth = useRef(new THREE.Vector2(0, 0))
  const prevOffset = useRef(new THREE.Vector3(0, 0, 0))
  const isDragging = useRef(false)
  const autoOrbitRef = useRef(false)
  const followWhaleRef = useRef(false)
  const feedingCamRef = useRef(false)

  const transitionRef = useRef<{
    active: boolean
    destPos: THREE.Vector3
    destTarget: THREE.Vector3
  }>({
    active: false,
    destPos: new THREE.Vector3(...CAMERA_PRESETS.artwork.position),
    destTarget: new THREE.Vector3(...CAMERA_PRESETS.artwork.target),
  })

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1
      pointerTarget.current.set(nx, ny)
    }
    const onLeave = () => {
      pointerTarget.current.set(0, 0)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerleave', onLeave, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  useEffect(() => {
    const preset = CAMERA_PRESETS[presetId]
    if (!preset) return
    autoOrbitRef.current = Boolean(preset.autoOrbit)
    followWhaleRef.current = Boolean(preset.followWhale)
    feedingCamRef.current = Boolean(preset.feedingCam)
    transitionRef.current = {
      active: !preset.followWhale && !preset.feedingCam,
      destPos: new THREE.Vector3(...preset.position),
      destTarget: new THREE.Vector3(...preset.target),
    }
  }, [presetId, presetTrigger])

  const rightVec = useRef(new THREE.Vector3())
  const upVec = useRef(new THREE.Vector3())
  const desiredOffset = useRef(new THREE.Vector3())
  const followCamPos = useRef(new THREE.Vector3())
  const followTarget = useRef(new THREE.Vector3())
  const followSide = useRef(new THREE.Vector3())
  const worldUp = useRef(new THREE.Vector3(0, 1, 0))
  const camPushVec = useRef(new THREE.Vector3())

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.getElapsedTime()
    const controls = controlsRef.current
    if (!controls) return

    camera.position.sub(prevOffset.current)
    prevOffset.current.set(0, 0, 0)

    // Keep tracking cameras smoothly locked even when running at 2.5x or 5x speed
    const trackRateScale = Math.min(3.8, 0.6 + speedMultiplier * 0.65)

    if (feedingCamRef.current && !isDragging.current) {
      // Dramatic front-quarter documentary Feeding Cam: frames the opening jaw, baleen plates & fish gulps!
      const alpha = 1 - Math.exp(-5.0 * trackRateScale * dt)
      followSide.current.crossVectors(whaleForwardRef.current, worldUp.current)
      if (followSide.current.lengthSq() < 0.0001) followSide.current.set(0, 0, 1)
      else followSide.current.normalize()

      const mouth = feedingStateRef.current.mouthPos
      followCamPos.current
        .copy(mouth)
        .addScaledVector(whaleForwardRef.current, 6.2)
        .addScaledVector(followSide.current, 6.8 + Math.sin(t * 0.45) * 1.4)
      followCamPos.current.y += 1.4 + Math.cos(t * 0.4) * 0.6

      followTarget.current
        .copy(mouth)
        .addScaledVector(whaleForwardRef.current, -1.6)

      camera.position.lerp(followCamPos.current, alpha)
      controls.target.lerp(followTarget.current, alpha)
    } else if (followWhaleRef.current && !isDragging.current) {
      const alpha = 1 - Math.exp(-4.4 * trackRateScale * dt)
      followSide.current.crossVectors(whaleForwardRef.current, worldUp.current)
      if (followSide.current.lengthSq() < 0.0001) followSide.current.set(0, 0, 1)
      else followSide.current.normalize()

      const sweep = Math.sin(t * 0.42) * 2.8
      followCamPos.current
        .copy(whaleWorldPosRef.current)
        .addScaledVector(followSide.current, 11.4 + sweep * 0.4)
        .addScaledVector(whaleForwardRef.current, -2.0 + sweep)
      followCamPos.current.y += 2.6 + Math.cos(t * 0.36) * 0.85

      camera.position.lerp(followCamPos.current, alpha)
      controls.target.lerp(whaleWorldPosRef.current, alpha)
    } else if (transitionRef.current.active) {
      const alpha = 1 - Math.exp(-4.6 * dt)
      camera.position.lerp(transitionRef.current.destPos, alpha)
      controls.target.lerp(transitionRef.current.destTarget, alpha)

      if (
        camera.position.distanceTo(transitionRef.current.destPos) < 0.04 &&
        controls.target.distanceTo(transitionRef.current.destTarget) < 0.04
      ) {
        camera.position.copy(transitionRef.current.destPos)
        controls.target.copy(transitionRef.current.destTarget)
        transitionRef.current.active = false
      }
    }

    controls.autoRotate =
      autoOrbitRef.current && !isDragging.current && !transitionRef.current.active
    controls.autoRotateSpeed = 0.45
    controls.update()

    const camRadial = Math.hypot(camera.position.x, camera.position.z)
    const minCamY =
      camRadial < 96
        ? Math.max(REEF_LAYOUT.cameraMinY, getGroundHeight(camera.position.x, camera.position.z) + 1.8)
        : -22
    if (camera.position.y < minCamY) {
      camera.position.y = minCamY
    }

    // Prevent tracking cameras from ever clipping inside planets
    for (let k = 0; k < CAMERA_OBSTACLES.length; k++) {
      const obs = CAMERA_OBSTACLES[k]
      camPushVec.current.subVectors(camera.position, obs.center)
      const d = camPushVec.current.length()
      if (d < obs.minDist) {
        if (d < 0.001) camPushVec.current.set(0, 1, 0)
        else camPushVec.current.divideScalar(d)
        camera.position.copy(obs.center).addScaledVector(camPushVec.current, obs.minDist)
      }
    }

    const targetX = parallaxEnabled && !isDragging.current ? pointerTarget.current.x : 0
    const targetY = parallaxEnabled && !isDragging.current ? pointerTarget.current.y : 0
    const smoothAlpha = 1 - Math.exp(-4.5 * dt)
    pointerSmooth.current.x += (targetX - pointerSmooth.current.x) * smoothAlpha
    pointerSmooth.current.y += (targetY - pointerSmooth.current.y) * smoothAlpha

    rightVec.current.setFromMatrixColumn(camera.matrixWorld, 0).normalize()
    upVec.current.setFromMatrixColumn(camera.matrixWorld, 1).normalize()

    desiredOffset.current
      .set(0, 0, 0)
      .addScaledVector(rightVec.current, pointerSmooth.current.x * 1.05)
      .addScaledVector(upVec.current, -pointerSmooth.current.y * 0.58)

    camera.position.add(desiredOffset.current)
    prevOffset.current.copy(desiredOffset.current)
    camera.lookAt(controls.target)
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={CAMERA_PRESETS.artwork.target}
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      minDistance={6.0}
      maxDistance={240}
      minPolarAngle={0.14}
      maxPolarAngle={Math.PI * 0.72}
      rotateSpeed={0.75}
      zoomSpeed={1.25}
      onStart={() => {
        isDragging.current = true
        transitionRef.current.active = false
        autoOrbitRef.current = false
        followWhaleRef.current = false
        feedingCamRef.current = false
      }}
      onEnd={() => {
        isDragging.current = false
      }}
    />
  )
}
