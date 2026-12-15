import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { CAMERA_PRESETS, HALLWAY, type CameraPresetId } from './palette'

interface CameraRigProps {
  presetId: CameraPresetId
  presetTrigger: number
  parallaxEnabled: boolean
}

export function CameraRig({ presetId, presetTrigger, parallaxEnabled }: CameraRigProps) {
  const { camera, gl } = useThree()

  const posRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.hero.position))
  const desiredPosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.hero.position))

  // Full 360-degree yaw & comfortable pitch angles (0 yaw = looking down -Z corridor)
  const yawRef = useRef(0)
  const pitchRef = useRef(-0.01)
  const desiredYawRef = useRef(0)
  const desiredPitchRef = useRef(-0.01)

  const pointerRef = useRef({ x: 0, y: 0 })
  const draggingRef = useRef(false)
  const lastPointerRef = useRef({ x: 0, y: 0 })
  const keysRef = useRef<Set<string>>(new Set())

  // Compute yaw & pitch from a preset's position -> target
  useEffect(() => {
    const preset = CAMERA_PRESETS[presetId]
    desiredPosRef.current.set(...preset.position)

    const dx = preset.target[0] - preset.position[0]
    const dy = preset.target[1] - preset.position[1]
    const dz = preset.target[2] - preset.position[2]
    const horizDist = Math.max(0.001, Math.hypot(dx, dz))

    // In Three.js YXZ Euler, yaw = atan2(-dx, -dz) aligns -Z forward with (dx, dz)
    desiredYawRef.current = Math.atan2(-dx, -dz)
    desiredPitchRef.current = THREE.MathUtils.clamp(Math.atan2(dy, horizDist), -1.1, 1.1)

    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = preset.fov
      camera.updateProjectionMatrix()
    }
  }, [presetId, presetTrigger, camera])

  // Keyboard (WASD/Arrows + Q/E turn), 360° drag look, mouse parallax, and scroll walk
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
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code)
    }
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
        // Unclamped 360-degree horizontal rotation so you can turn all the way around!
        desiredYawRef.current -= dx * 0.0042
        desiredPitchRef.current = THREE.MathUtils.clamp(
          desiredPitchRef.current - dy * 0.0032,
          -0.95,
          0.95,
        )
      }
    }
    const onPointerUp = () => {
      draggingRef.current = false
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      // Walk forward/backward along current facing direction
      const step = -Math.sign(e.deltaY) * 1.15
      const fwdX = -Math.sin(desiredYawRef.current)
      const fwdZ = -Math.cos(desiredYawRef.current)
      desiredPosRef.current.x = THREE.MathUtils.clamp(
        desiredPosRef.current.x + fwdX * step,
        -1.75,
        1.75,
      )
      desiredPosRef.current.z = THREE.MathUtils.clamp(
        desiredPosRef.current.z + fwdZ * step,
        HALLWAY.endZ + 3.5,
        HALLWAY.startZ - 2.0,
      )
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

    // Q / E keyboard smooth turning (great for turning 180° to look behind)
    const turnSpeed = 1.85 * dt
    if (keys.has('KeyQ')) desiredYawRef.current += turnSpeed
    if (keys.has('KeyE')) desiredYawRef.current -= turnSpeed

    // Camera-relative WASD / Arrow walking
    const moveSpeed = 5.4 * dt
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
      const nf = moveF / len
      const nr = moveR / len
      desiredPosRef.current.x = THREE.MathUtils.clamp(
        desiredPosRef.current.x + (fwdX * nf + rightX * nr) * moveSpeed,
        -1.75,
        1.75,
      )
      desiredPosRef.current.z = THREE.MathUtils.clamp(
        desiredPosRef.current.z + (fwdZ * nf + rightZ * nr) * moveSpeed,
        HALLWAY.endZ + 3.5,
        HALLWAY.startZ - 2.0,
      )
    }

    // Gentle automatic forward Memory Walk in 'drift' mode
    if (presetId === 'drift') {
      desiredPosRef.current.z -= dt * 1.45
      if (desiredPosRef.current.z < -48.0) {
        desiredPosRef.current.z = 5.2
        posRef.current.z = 5.2
      }
      desiredPosRef.current.y = 1.85 + Math.sin(t * 2.1) * 0.045
    }

    // Critically damped smoothing (shortest-angle interpolation for yaw)
    const damp = 1 - Math.exp(-6.5 * dt)
    posRef.current.lerp(desiredPosRef.current, damp)

    let yawDiff = desiredYawRef.current - yawRef.current
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2
    yawRef.current += yawDiff * damp
    pitchRef.current = THREE.MathUtils.lerp(pitchRef.current, desiredPitchRef.current, damp)

    // Subtle nostalgic mouse parallax when not actively dragging
    const px = parallaxEnabled && !draggingRef.current ? pointerRef.current.x * 0.14 : 0
    const py = parallaxEnabled && !draggingRef.current ? -pointerRef.current.y * 0.09 : 0

    camera.position.set(
      THREE.MathUtils.clamp(posRef.current.x + px * Math.cos(yawRef.current), -2.05, 2.05),
      THREE.MathUtils.clamp(posRef.current.y + py + Math.sin(t * 0.75) * 0.014, 0.5, 4.1),
      THREE.MathUtils.clamp(
        posRef.current.z - px * Math.sin(yawRef.current),
        HALLWAY.endZ + 2.5,
        HALLWAY.startZ - 1.4,
      ),
    )

    camera.rotation.order = 'YXZ'
    camera.rotation.y = yawRef.current - (parallaxEnabled && !draggingRef.current ? pointerRef.current.x * 0.04 : 0)
    camera.rotation.x = pitchRef.current - (parallaxEnabled && !draggingRef.current ? pointerRef.current.y * 0.03 : 0)
    camera.rotation.z = 0
  })

  return null
}
