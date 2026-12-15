import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { CAMERA_PRESETS, type CameraPresetId } from './palette'

interface CameraRigProps {
  presetId: CameraPresetId
  presetTrigger: number
  parallaxEnabled: boolean
}

export function CameraRig({ presetId, presetTrigger, parallaxEnabled }: CameraRigProps) {
  const { camera, gl } = useThree()

  const posRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.hero.position))
  const desiredPosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.hero.position))

  const yawRef = useRef(0)
  const pitchRef = useRef(0.12)
  const desiredYawRef = useRef(0)
  const desiredPitchRef = useRef(0.12)

  const pointerRef = useRef({ x: 0, y: 0 })
  const draggingRef = useRef(false)
  const lastPointerRef = useRef({ x: 0, y: 0 })
  const keysRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const preset = CAMERA_PRESETS[presetId]
    desiredPosRef.current.set(...preset.position)

    const dx = preset.target[0] - preset.position[0]
    const dy = preset.target[1] - preset.position[1]
    const dz = preset.target[2] - preset.position[2]
    const horiz = Math.max(0.001, Math.hypot(dx, dz))

    desiredYawRef.current = Math.atan2(-dx, -dz)
    desiredPitchRef.current = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -1.15, 1.15)

    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = preset.fov
      camera.updateProjectionMatrix()
    }
  }, [presetId, presetTrigger, camera])

  useEffect(() => {
    const dom = gl.domElement

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        [
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'KeyW',
          'KeyS',
          'KeyA',
          'KeyD',
          'KeyQ',
          'KeyE',
        ].includes(e.code)
      ) {
        keysRef.current.add(e.code)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.code)
    const onPointerDown = (e: PointerEvent) => {
      draggingRef.current = true
      lastPointerRef.current = { x: e.clientX, y: e.clientY }
    }
    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointerRef.current.y = (e.clientY / window.innerHeight) * 2 - 1

      if (draggingRef.current) {
        const dx = e.clientX - lastPointerRef.current.x
        const dy = e.clientY - lastPointerRef.current.y
        lastPointerRef.current = { x: e.clientX, y: e.clientY }
        desiredYawRef.current -= dx * 0.0044
        desiredPitchRef.current = THREE.MathUtils.clamp(
          desiredPitchRef.current - dy * 0.0034,
          -1.05,
          1.15,
        )
      }
    }
    const onPointerUp = () => {
      draggingRef.current = false
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const step = -Math.sign(e.deltaY) * 1.15
      const fwdX = -Math.sin(desiredYawRef.current)
      const fwdZ = -Math.cos(desiredYawRef.current)
      desiredPosRef.current.x = THREE.MathUtils.clamp(desiredPosRef.current.x + fwdX * step, -7.2, 7.2)
      desiredPosRef.current.z = THREE.MathUtils.clamp(desiredPosRef.current.z + fwdZ * step, -7.2, 7.6)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    dom.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      dom.removeEventListener('wheel', onWheel)
    }
  }, [gl])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const keys = keysRef.current

    const turnSpeed = 1.9 * dt
    if (keys.has('KeyQ')) desiredYawRef.current += turnSpeed
    if (keys.has('KeyE')) desiredYawRef.current -= turnSpeed

    const moveSpeed = 5.6 * dt
    const fwdX = -Math.sin(desiredYawRef.current)
    const fwdZ = -Math.cos(desiredYawRef.current)
    const rightX = Math.cos(desiredYawRef.current)
    const rightZ = -Math.sin(desiredYawRef.current)

    let moveF = 0
    let moveR = 0
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveF += 1
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveF -= 1
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveR += 1
    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveR -= 1

    if (moveF !== 0 || moveR !== 0) {
      const len = Math.hypot(moveF, moveR)
      desiredPosRef.current.x = THREE.MathUtils.clamp(
        desiredPosRef.current.x + ((fwdX * moveF + rightX * moveR) / len) * moveSpeed,
        -7.2,
        7.2,
      )
      desiredPosRef.current.z = THREE.MathUtils.clamp(
        desiredPosRef.current.z + ((fwdZ * moveF + rightZ * moveR) / len) * moveSpeed,
        -7.2,
        7.6,
      )
    }

    // Gentle sunlit cinematic orbit in 'walk' mode
    if (presetId === 'walk') {
      const ang = t * 0.22
      desiredPosRef.current.set(Math.sin(ang) * 5.2, 3.2 + Math.sin(t * 0.5) * 0.35, 3.8 + Math.cos(ang) * 2.8)
      const dx = -0.8 - desiredPosRef.current.x
      const dy = 4.2 - desiredPosRef.current.y
      const dz = -7.5 - desiredPosRef.current.z
      desiredYawRef.current = Math.atan2(-dx, -dz)
      desiredPitchRef.current = Math.atan2(dy, Math.hypot(dx, dz))
    }

    const damp = 1 - Math.exp(-6.2 * dt)
    posRef.current.lerp(desiredPosRef.current, damp)

    let yawDiff = desiredYawRef.current - yawRef.current
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2
    yawRef.current += yawDiff * damp
    pitchRef.current = THREE.MathUtils.lerp(pitchRef.current, desiredPitchRef.current, damp)

    const px = parallaxEnabled && !draggingRef.current ? pointerRef.current.x * 0.16 : 0
    const py = parallaxEnabled && !draggingRef.current ? -pointerRef.current.y * 0.1 : 0

    camera.position.set(
      THREE.MathUtils.clamp(posRef.current.x + px * Math.cos(yawRef.current), -7.6, 7.6),
      THREE.MathUtils.clamp(posRef.current.y + py + Math.sin(t * 0.7) * 0.018, 0.7, 14.5),
      THREE.MathUtils.clamp(posRef.current.z - px * Math.sin(yawRef.current), -7.6, 8.0),
    )

    camera.rotation.order = 'YXZ'
    camera.rotation.y =
      yawRef.current - (parallaxEnabled && !draggingRef.current ? pointerRef.current.x * 0.045 : 0)
    camera.rotation.x =
      pitchRef.current - (parallaxEnabled && !draggingRef.current ? pointerRef.current.y * 0.032 : 0)
    camera.rotation.z = 0
  })

  return null
}
