import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import { CAMERA_PRESETS, REEF_LAYOUT, type CameraPresetId } from './palette'

interface CameraRigProps {
  presetId: CameraPresetId
  presetTrigger: number
  parallaxEnabled: boolean
  whaleWorldPosRef: React.RefObject<THREE.Vector3>
  whaleForwardRef: React.RefObject<THREE.Vector3>
}

export function CameraRig({
  presetId,
  presetTrigger,
  parallaxEnabled,
  whaleWorldPosRef,
  whaleForwardRef,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const { camera } = useThree()

  const pointerTarget = useRef(new THREE.Vector2(0, 0))
  const pointerSmooth = useRef(new THREE.Vector2(0, 0))
  const prevOffset = useRef(new THREE.Vector3(0, 0, 0))
  const isDragging = useRef(false)
  const autoOrbitRef = useRef(false)
  const followWhaleRef = useRef(false)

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
    transitionRef.current = {
      active: !preset.followWhale,
      destPos: new THREE.Vector3(...preset.position),
      destTarget: new THREE.Vector3(...preset.target),
    }
  }, [presetId, presetTrigger])

  const rightVec = useRef(new THREE.Vector3())
  const upVec = useRef(new THREE.Vector3())
  const desiredOffset = useRef(new THREE.Vector3())
  const followCamPos = useRef(new THREE.Vector3())
  const followSide = useRef(new THREE.Vector3())
  const worldUp = useRef(new THREE.Vector3(0, 1, 0))

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.getElapsedTime()
    const controls = controlsRef.current
    if (!controls) return

    // Remove previous frame's parallax offset so OrbitControls & transitions stay pure
    camera.position.sub(prevOffset.current)
    prevOffset.current.set(0, 0, 0)

    if (followWhaleRef.current && !isDragging.current) {
      // Documentary-film tracking shot: glides smoothly alongside & slightly above the whale's wings
      const alpha = 1 - Math.exp(-4.2 * dt)
      followSide.current.crossVectors(whaleForwardRef.current, worldUp.current)
      if (followSide.current.lengthSq() < 0.0001) followSide.current.set(0, 0, 1)
      else followSide.current.normalize()

      const sweep = Math.sin(t * 0.45) * 2.6
      followCamPos.current
        .copy(whaleWorldPosRef.current)
        .addScaledVector(followSide.current, 10.8 + sweep * 0.45)
        .addScaledVector(whaleForwardRef.current, -2.2 + sweep)
      followCamPos.current.y += 2.8 + Math.cos(t * 0.38) * 0.9

      camera.position.lerp(followCamPos.current, alpha)
      controls.target.lerp(whaleWorldPosRef.current, alpha)
    } else if (transitionRef.current.active) {
      const alpha = 1 - Math.exp(-4.8 * dt)
      camera.position.lerp(transitionRef.current.destPos, alpha)
      controls.target.lerp(transitionRef.current.destTarget, alpha)

      if (
        camera.position.distanceTo(transitionRef.current.destPos) < 0.03 &&
        controls.target.distanceTo(transitionRef.current.destTarget) < 0.03
      ) {
        camera.position.copy(transitionRef.current.destPos)
        controls.target.copy(transitionRef.current.destTarget)
        transitionRef.current.active = false
      }
    }

    controls.autoRotate = autoOrbitRef.current && !isDragging.current && !transitionRef.current.active
    controls.autoRotateSpeed = 0.55
    controls.update()

    // Keep the camera above the seabed so it never sinks into the reef
    if (camera.position.y < REEF_LAYOUT.cameraMinY) {
      camera.position.y = REEF_LAYOUT.cameraMinY
    }

    // Buttery mouse-move parallax relative to camera basis
    const targetX = parallaxEnabled && !isDragging.current ? pointerTarget.current.x : 0
    const targetY = parallaxEnabled && !isDragging.current ? pointerTarget.current.y : 0
    const smoothAlpha = 1 - Math.exp(-4.5 * dt)
    pointerSmooth.current.x += (targetX - pointerSmooth.current.x) * smoothAlpha
    pointerSmooth.current.y += (targetY - pointerSmooth.current.y) * smoothAlpha

    rightVec.current.setFromMatrixColumn(camera.matrixWorld, 0).normalize()
    upVec.current.setFromMatrixColumn(camera.matrixWorld, 1).normalize()

    desiredOffset.current
      .set(0, 0, 0)
      .addScaledVector(rightVec.current, pointerSmooth.current.x * 1.15)
      .addScaledVector(upVec.current, -pointerSmooth.current.y * 0.65)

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
      minDistance={6.5}
      maxDistance={42}
      minPolarAngle={0.28}
      maxPolarAngle={Math.PI * 0.62}
      rotateSpeed={0.72}
      zoomSpeed={0.82}
      onStart={() => {
        isDragging.current = true
        transitionRef.current.active = false
        autoOrbitRef.current = false
        followWhaleRef.current = false
      }}
      onEnd={() => {
        isDragging.current = false
      }}
    />
  )
}
