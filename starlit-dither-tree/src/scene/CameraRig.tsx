import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import { CAMERA_PRESETS, type CameraPresetId } from './palette'

interface CameraRigProps {
  presetId: CameraPresetId
  presetTrigger: number
  parallaxEnabled: boolean
}

export function CameraRig({
  presetId,
  presetTrigger,
  parallaxEnabled,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const { camera } = useThree()

  const pointerTarget = useRef(new THREE.Vector2(0, 0))
  const pointerSmooth = useRef(new THREE.Vector2(0, 0))
  const prevOffset = useRef(new THREE.Vector3(0, 0, 0))
  const isDragging = useRef(false)

  const transitionRef = useRef<{
    active: boolean
    destPos: THREE.Vector3
    destTarget: THREE.Vector3
  }>({
    active: false,
    destPos: new THREE.Vector3(...CAMERA_PRESETS.hero.position),
    destTarget: new THREE.Vector3(...CAMERA_PRESETS.hero.target),
  })

  // Track mouse position across the viewport for smooth 3D parallax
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

  // Smoothly glide camera when a preset is selected
  useEffect(() => {
    const preset = CAMERA_PRESETS[presetId]
    if (!preset) return
    transitionRef.current = {
      active: true,
      destPos: new THREE.Vector3(...preset.position),
      destTarget: new THREE.Vector3(...preset.target),
    }
  }, [presetId, presetTrigger])

  const rightVec = useRef(new THREE.Vector3())
  const upVec = useRef(new THREE.Vector3())
  const desiredOffset = useRef(new THREE.Vector3())

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const controls = controlsRef.current
    if (!controls) return

    // Remove previous frame's parallax offset so OrbitControls & transitions stay pure
    camera.position.sub(prevOffset.current)
    prevOffset.current.set(0, 0, 0)

    if (transitionRef.current.active) {
      const alpha = 1 - Math.exp(-5.0 * dt)
      camera.position.lerp(transitionRef.current.destPos, alpha)
      controls.target.lerp(transitionRef.current.destTarget, alpha)

      if (
        camera.position.distanceTo(transitionRef.current.destPos) < 0.025 &&
        controls.target.distanceTo(transitionRef.current.destTarget) < 0.025
      ) {
        camera.position.copy(transitionRef.current.destPos)
        controls.target.copy(transitionRef.current.destTarget)
        transitionRef.current.active = false
      }
    }

    controls.update()

    // Apply buttery mouse-move parallax relative to camera basis
    const targetX = parallaxEnabled && !isDragging.current ? pointerTarget.current.x : 0
    const targetY = parallaxEnabled && !isDragging.current ? pointerTarget.current.y : 0
    const smoothAlpha = 1 - Math.exp(-4.5 * dt)
    pointerSmooth.current.x += (targetX - pointerSmooth.current.x) * smoothAlpha
    pointerSmooth.current.y += (targetY - pointerSmooth.current.y) * smoothAlpha

    rightVec.current.setFromMatrixColumn(camera.matrixWorld, 0).normalize()
    upVec.current.setFromMatrixColumn(camera.matrixWorld, 1).normalize()

    desiredOffset.current
      .set(0, 0, 0)
      .addScaledVector(rightVec.current, pointerSmooth.current.x * 0.85)
      .addScaledVector(upVec.current, -pointerSmooth.current.y * 0.42)

    // Never dip below the water surface
    if (camera.position.y + desiredOffset.current.y < 0.45) {
      desiredOffset.current.y = Math.max(0, 0.45 - camera.position.y)
    }

    camera.position.add(desiredOffset.current)
    prevOffset.current.copy(desiredOffset.current)
    camera.lookAt(controls.target)
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={CAMERA_PRESETS.hero.target}
      enableDamping
      dampingFactor={0.07}
      enablePan={false}
      minDistance={5.2}
      maxDistance={85}
      minPolarAngle={0.32}
      maxPolarAngle={Math.PI * 0.485}
      rotateSpeed={0.72}
      zoomSpeed={0.8}
      onStart={() => {
        isDragging.current = true
        transitionRef.current.active = false
      }}
      onEnd={() => {
        isDragging.current = false
      }}
    />
  )
}
