import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createDitherSurfaceMaterial } from './ditherMaterial'
import { DRAGON_PERCH_POS } from './StarlitMountain'
import { MOON_POS } from './SkyPhenomena'

const TAIL_SEGMENTS = 8
const BREATH_PARTICLES = 18
const FIRE_PARTICLES = 76

// Exact 3-round loop timing (seconds)
const ROUND_DURATION = 9.5
const THREE_ROUNDS_END = ROUND_DURATION * 3 // 28.5s (3 complete rounds)
const LAND_DURATION = 4.2 // 28.5 -> 32.7s (ascend & settle onto mountain crag)
const ROAR_DURATION = 6.8 // 32.7 -> 39.5s (sit up, look to sky, breathe red fire!)
const TAKEOFF_DURATION = 3.5 // 39.5 -> 43.0s (leap off mountain back into Round 1)
const TOTAL_LOOP = THREE_ROUNDS_END + LAND_DURATION + ROAR_DURATION + TAKEOFF_DURATION

const FIRE_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying float vHeat;
  attribute float aHeat;

  void main() {
    vHeat = aHeat;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`

const FIRE_FRAG = /* glsl */ `
  varying vec3 vNormal;
  varying float vHeat;

  void main() {
    // Hot inner flame core fades to Bayer-dithered crimson outer tongues
    float rim = 0.65 + 0.35 * abs(vNormal.z);
    float lum = clamp(vHeat * rim, 0.0, 1.0);
    // G = 0.5 signals DitherRenderer & LakeReflection to render blazing RED fire!
    gl_FragColor = vec4(lum, 0.5, 1.0, 1.0);
  }
`

function createWingMembraneGeometry(side: 1 | -1): {
  innerGeo: THREE.BufferGeometry
  outerGeo: THREE.BufferGeometry
} {
  const s = side
  const innerVerts = new Float32Array([
    0.0, 0.0, 0.22,
    s * 1.15, 0.06, 0.35,
    s * 0.58, -0.02, -0.58,
    0.0, -0.05, -0.68,
    s * 1.12, -0.04, -0.82,
  ])
  const innerIdx =
    side === 1
      ? [0, 1, 2, 0, 2, 3, 1, 4, 2]
      : [0, 2, 1, 0, 3, 2, 1, 2, 4]
  const innerGeo = new THREE.BufferGeometry()
  innerGeo.setAttribute('position', new THREE.BufferAttribute(innerVerts, 3))
  innerGeo.setIndex(innerIdx)
  innerGeo.computeVertexNormals()

  const outerVerts = new Float32Array([
    0.0, 0.0, 0.0,
    s * 1.65, 0.14, 0.18,
    s * 1.38, 0.02, -0.58,
    s * 0.85, -0.04, -0.92,
    s * 0.18, -0.06, -1.05,
  ])
  const outerIdx =
    side === 1
      ? [0, 1, 2, 0, 2, 3, 0, 3, 4]
      : [0, 2, 1, 0, 3, 2, 0, 4, 3]
  const outerGeo = new THREE.BufferGeometry()
  outerGeo.setAttribute('position', new THREE.BufferAttribute(outerVerts, 3))
  outerGeo.setIndex(outerIdx)
  outerGeo.computeVertexNormals()

  return { innerGeo, outerGeo }
}

// One exact 2*PI round around the 4 lake islands (u = 0..1 per round)
function sampleFlightRound(roundTime: number, out: THREE.Vector3) {
  const a = (roundTime / ROUND_DURATION) * Math.PI * 2
  const x = Math.sin(a) * 8.4 + Math.sin(a * 2.0) * 1.3
  const z = -2.2 + Math.cos(a) * 6.8 + Math.sin(a * 2.0) * 1.0
  const y = 4.45 + Math.sin(a * 2.0 - 0.6) * 1.7 + Math.cos(a * 3.0) * 0.35
  out.set(x, y, z)
}

function smoothstep01(x: number) {
  const c = THREE.MathUtils.clamp(x, 0, 1)
  return c * c * (3 - 2 * c)
}

interface StarlitDragonProps {
  enabled: boolean
  dragonPosRef: React.RefObject<THREE.Vector3>
  roarProgressRef: React.RefObject<number>
  roarTrigger: number
}

export function StarlitDragon({
  enabled,
  dragonPosRef,
  roarProgressRef,
  roarTrigger,
}: StarlitDragonProps) {
  const rootRef = useRef<THREE.Group>(null)
  const neckRef = useRef<THREE.Group>(null)
  const headRef = useRef<THREE.Group>(null)
  const jawRef = useRef<THREE.Mesh>(null)
  const throatGlowRef = useRef<THREE.Mesh>(null)
  const leftInnerWingRef = useRef<THREE.Group>(null)
  const leftOuterWingRef = useRef<THREE.Group>(null)
  const rightInnerWingRef = useRef<THREE.Group>(null)
  const rightOuterWingRef = useRef<THREE.Group>(null)
  const tailSegRefs = useRef<(THREE.Group | null)[]>([])
  const breathRef = useRef<THREE.InstancedMesh>(null)
  const fireRef = useRef<THREE.InstancedMesh>(null)
  const loopOffsetRef = useRef(0)
  const lastClockRef = useRef(0)

  // Allow user to click "Dragon Roar" in HUD to jump straight to the mountain perch & fire!
  useEffect(() => {
    if (roarTrigger === 0) return
    const targetPhase = THREE_ROUNDS_END + LAND_DURATION * 0.65
    loopOffsetRef.current = targetPhase - lastClockRef.current
  }, [roarTrigger])

  const posNow = useMemo(() => new THREE.Vector3(), [])
  const posNext = useMemo(() => new THREE.Vector3(), [])
  const posPrev = useMemo(() => new THREE.Vector3(), [])
  const startFlightPos = useMemo(() => new THREE.Vector3(), [])
  const mouthWorldPos = useMemo(() => new THREE.Vector3(), [])
  const fireDir = useMemo(() => new THREE.Vector3(), [])
  const fireRight = useMemo(() => new THREE.Vector3(), [])
  const fireUp = useMemo(() => new THREE.Vector3(), [])
  const worldUp = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const {
    bodyMat,
    wingMat,
    accentMat,
    redGlowMat,
    leftWing,
    rightWing,
    breathGeo,
    fireGeo,
    fireMat,
    fireHeats,
  } = useMemo(() => {
    const bMat = createDitherSurfaceMaterial({
      baseLuminance: 0.98,
      shadowFloor: 0.14,
      rimBoost: 0.35,
      windStrength: 0.0,
      aoBottom: 0.5,
      aoTop: 22.0,
    })

    const wMat = createDitherSurfaceMaterial({
      baseLuminance: 0.84,
      shadowFloor: 0.12,
      rimBoost: 0.32,
      windStrength: 0.0,
      aoBottom: 0.5,
      aoTop: 22.0,
    })
    wMat.side = THREE.DoubleSide

    const aMat = createDitherSurfaceMaterial({
      baseLuminance: 1.0,
      sharpMode: true,
      windStrength: 0.0,
    })

    // Blazing crimson/scarlet glow for dragon eyes & inner throat fire core (G = 0.5)
    const rGlowMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        void main() {
          gl_FragColor = vec4(1.0, 0.5, 1.0, 1.0);
        }
      `,
    })

    const lWing = createWingMembraneGeometry(1)
    const rWing = createWingMembraneGeometry(-1)
    const bGeo = new THREE.OctahedronGeometry(0.06, 0)

    const fGeo = new THREE.IcosahedronGeometry(0.38, 1)
    const heats = new Float32Array(FIRE_PARTICLES)
    fGeo.setAttribute('aHeat', new THREE.InstancedBufferAttribute(heats, 1))

    const fMat = new THREE.ShaderMaterial({
      vertexShader: FIRE_VERT,
      fragmentShader: FIRE_FRAG,
    })

    return {
      bodyMat: bMat,
      wingMat: wMat,
      accentMat: aMat,
      redGlowMat: rGlowMat,
      leftWing: lWing,
      rightWing: rWing,
      breathGeo: bGeo,
      fireGeo: fGeo,
      fireMat: fMat,
      fireHeats: heats,
    }
  }, [])

  useFrame(({ clock }) => {
    if (!enabled) {
      dragonPosRef.current.set(0, 99, 0)
      roarProgressRef.current = 0
      return
    }

    const rawT = clock.getElapsedTime()
    lastClockRef.current = rawT
    const loopT = (((rawT + loopOffsetRef.current) % TOTAL_LOOP) + TOTAL_LOOP) % TOTAL_LOOP

    const perchPos = DRAGON_PERCH_POS
    sampleFlightRound(0, startFlightPos)

    // Exact yaw angle from mountain perch toward the giant Red Moon
    const yawToMoon = Math.atan2(MOON_POS.x - perchPos.x, MOON_POS.z - perchPos.z)

    let isRoaring = false
    let fireIntensity = 0
    let shoulderAngle = 0
    let elbowAngle = 0
    let neckPitch = 0
    let neckYaw = 0
    let headPitch = 0
    let jawOpen = 0
    let showTrail = true
    roarProgressRef.current = 0

    if (rootRef.current) {
      if (loopT < THREE_ROUNDS_END) {
        // ─── PHASE 1: 3 Full Soaring Rounds Around the Lake Islands ───
        sampleFlightRound(loopT, posNow)
        sampleFlightRound(loopT + 0.08, posNext)
        sampleFlightRound(loopT - 0.08, posPrev)

        rootRef.current.position.copy(posNow)
        rootRef.current.lookAt(posNext)

        const vx1 = posNow.x - posPrev.x
        const vz1 = posNow.z - posPrev.z
        const vx2 = posNext.x - posNow.x
        const vz2 = posNext.z - posNow.z
        const crossY = vx1 * vz2 - vz1 * vx2
        rootRef.current.rotateZ(THREE.MathUtils.clamp(crossY * 6.0, -0.58, 0.58))

        const glideFactor = Math.sin(rawT * 0.55) > -0.35 ? 1.0 : 0.18
        const flapPhase = rawT * 3.85
        rootRef.current.position.y -= Math.sin(flapPhase) * 0.14 * glideFactor

        shoulderAngle = Math.sin(flapPhase) * 0.68 * glideFactor + 0.08
        elbowAngle = Math.sin(flapPhase - 0.85) * 0.56 * glideFactor - 0.12
        neckYaw = Math.sin(rawT * 1.9) * 0.14
        neckPitch = Math.sin(flapPhase - 0.4) * 0.08
      } else if (loopT < THREE_ROUNDS_END + LAND_DURATION) {
        // ─── PHASE 2: Ascend & Land on the Mountain Summit Perch ───
        const u = (loopT - THREE_ROUNDS_END) / LAND_DURATION
        const s = smoothstep01(u)
        const sNext = smoothstep01(Math.min(1, u + 0.02))

        // Arc smoothly up above the mountain and flare down onto the perch crag
        const evalAscent = (p: number, out: THREE.Vector3) => {
          out.lerpVectors(startFlightPos, perchPos, p)
          out.y += Math.sin(p * Math.PI) * 5.2 + 0.72 * p
          out.x += Math.sin(p * Math.PI) * 3.8
        }

        evalAscent(s, posNow)
        evalAscent(sNext, posNext)
        rootRef.current.position.copy(posNow)

        if (u < 0.78) {
          rootRef.current.lookAt(posNext)
        } else {
          // Smoothly rotate on landing to face the giant Red Moon across the sky!
          const settle = smoothstep01((u - 0.78) / 0.22)
          rootRef.current.lookAt(posNext)
          const targetQuat = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(-0.34, yawToMoon, 0, 'YXZ'),
          )
          rootRef.current.quaternion.slerp(targetQuat, settle)
        }

        // Powerful wingbeats on ascent, then flaring wide to brake on landing
        const flapFreq = THREE.MathUtils.lerp(5.2, 2.2, s)
        const flapAmp = THREE.MathUtils.lerp(0.75, 0.2, s)
        shoulderAngle = Math.sin(rawT * flapFreq) * flapAmp + 0.35 * s
        elbowAngle = Math.sin(rawT * flapFreq - 0.7) * flapAmp * 0.8 - 0.18
        neckPitch = -0.1 * s
      } else if (loopT < THREE_ROUNDS_END + LAND_DURATION + ROAR_DURATION) {
        // ─── PHASE 3: Sit Up on Mountain & Roar RED FIRE Directly Toward the Moon! ───
        const u = (loopT - THREE_ROUNDS_END - LAND_DURATION) / ROAR_DURATION
        isRoaring = true
        showTrail = false
        roarProgressRef.current = u

        rootRef.current.position.set(
          perchPos.x,
          perchPos.y + 0.74 + Math.sin(rawT * 3.0) * 0.04,
          perchPos.z,
        )
        const rearUp = smoothstep01(Math.min(1, u * 5.5)) * (1 - smoothstep01(Math.max(0, (u - 0.85) / 0.15)))
        // Seated proudly facing directly toward the Red Moon!
        rootRef.current.rotation.set(-0.34 - rearUp * 0.18, yawToMoon, 0, 'YXZ')

        // Wings spread dramatically open while roaring at the moon!
        shoulderAngle = 0.42 + rearUp * 0.34 + Math.sin(rawT * 4.5) * 0.07
        elbowAngle = -0.15 - rearUp * 0.12

        // Neck stretches forward toward the moon, head levels straight at the moon, jaw opens wide!
        neckPitch = 0.12 + rearUp * 0.16
        headPitch = 0.08 + rearUp * 0.1
        jawOpen = rearUp * 0.62

        // Fire plume ramps up smoothly from u=0.10 to u=0.86
        const rampIn = smoothstep01((u - 0.1) / 0.12)
        const rampOut = 1.0 - smoothstep01((u - 0.8) / 0.14)
        fireIntensity = rampIn * rampOut
      } else {
        // ─── PHASE 4: Leap Off the Mountain Back Into Round 1 ───
        const u = (loopT - THREE_ROUNDS_END - LAND_DURATION - ROAR_DURATION) / TAKEOFF_DURATION
        const s = smoothstep01(u)
        const sNext = smoothstep01(Math.min(1, u + 0.02))

        const evalTakeoff = (p: number, out: THREE.Vector3) => {
          const from = new THREE.Vector3(perchPos.x, perchPos.y + 0.74, perchPos.z)
          out.lerpVectors(from, startFlightPos, p)
          out.y += Math.sin(p * Math.PI) * 3.6
          out.x -= Math.sin(p * Math.PI) * 3.4
        }

        evalTakeoff(s, posNow)
        evalTakeoff(sNext, posNext)
        rootRef.current.position.copy(posNow)
        rootRef.current.lookAt(posNext)

        const flapPhase = rawT * 5.0
        shoulderAngle = Math.sin(flapPhase) * 0.76 + 0.12
        elbowAngle = Math.sin(flapPhase - 0.8) * 0.58 - 0.1
      }

      dragonPosRef.current.copy(rootRef.current.position)

      // Apply wing, neck, head, jaw, and tail articulation
      if (leftInnerWingRef.current && rightInnerWingRef.current) {
        leftInnerWingRef.current.rotation.z = shoulderAngle
        rightInnerWingRef.current.rotation.z = -shoulderAngle
      }
      if (leftOuterWingRef.current && rightOuterWingRef.current) {
        leftOuterWingRef.current.rotation.z = elbowAngle
        rightOuterWingRef.current.rotation.z = -elbowAngle
      }
      if (neckRef.current) {
        neckRef.current.rotation.y = neckYaw
        neckRef.current.rotation.x = neckPitch
      }
      if (headRef.current) {
        headRef.current.rotation.x = headPitch
        headRef.current.rotation.y = neckYaw * 0.8
      }
      if (jawRef.current) {
        jawRef.current.rotation.x = 0.12 + jawOpen
      }
      if (throatGlowRef.current) {
        throatGlowRef.current.visible = fireIntensity > 0.03
        throatGlowRef.current.scale.setScalar(0.14 + fireIntensity * 0.22)
      }

      for (let i = 0; i < TAIL_SEGMENTS; i++) {
        const seg = tailSegRefs.current[i]
        if (!seg) continue
        const lag = i * 0.48
        const swayAmp = isRoaring ? 0.08 + i * 0.015 : 0.14 + i * 0.025
        seg.rotation.y = Math.sin(rawT * 2.6 - lag) * swayAmp
        seg.rotation.x = isRoaring ? 0.14 : Math.cos(rawT * 3.85 - lag * 0.7) * 0.075
      }
    }

    // ─── Starlight Flight Trail (during flight phases) ───
    if (breathRef.current) {
      if (!showTrail) {
        for (let i = 0; i < BREATH_PARTICLES; i++) {
          dummy.position.set(0, -100, 0)
          dummy.scale.setScalar(0.0001)
          dummy.updateMatrix()
          breathRef.current.setMatrixAt(i, dummy.matrix)
        }
        breathRef.current.instanceMatrix.needsUpdate = true
      } else {
        for (let i = 0; i < BREATH_PARTICLES; i++) {
          const phase = (rawT * 1.15 + i / BREATH_PARTICLES) % 1.0
          const lagTime = Math.max(0, loopT - phase * 0.85)
          sampleFlightRound(lagTime, posPrev)
          const spread = phase * 0.6
          const ox = Math.sin(i * 4.7 + rawT * 2.0) * spread
          const oy = Math.cos(i * 3.1 + rawT * 1.7) * spread * 0.55 + phase * 0.22
          const oz = Math.sin(i * 6.3 - rawT * 1.9) * spread

          dummy.position.set(posPrev.x + ox, posPrev.y + oy, posPrev.z + oz)
          const s = (1.0 - phase) * (0.7 + 0.5 * Math.sin(rawT * 9.0 + i))
          dummy.scale.setScalar(Math.max(0.001, s))
          dummy.rotation.set(rawT + i, rawT * 0.7, 0)
          dummy.updateMatrix()
          breathRef.current.setMatrixAt(i, dummy.matrix)
        }
        breathRef.current.instanceMatrix.needsUpdate = true
      }
    }

    // ─── Massive Blazing RED Fire Plume Shooting Up Into the Sky! ───
    if (fireRef.current && headRef.current) {
      const heatAttr = fireGeo.getAttribute('aHeat') as THREE.InstancedBufferAttribute

      if (fireIntensity <= 0.01) {
        for (let i = 0; i < FIRE_PARTICLES; i++) {
          dummy.position.set(0, -100, 0)
          dummy.scale.setScalar(0.0001)
          dummy.updateMatrix()
          fireRef.current.setMatrixAt(i, dummy.matrix)
          fireHeats[i] = 0
        }
      } else {
        headRef.current.updateWorldMatrix(true, false)
        headRef.current.getWorldPosition(mouthWorldPos)

        // Aim fire directly across the night sky toward the giant Full Red Moon!
        fireDir.subVectors(MOON_POS, mouthWorldPos).normalize()
        fireRight.crossVectors(fireDir, worldUp).normalize()
        fireUp.crossVectors(fireRight, fireDir).normalize()

        // Shift origin to front of open snout
        mouthWorldPos.addScaledVector(fireDir, 0.72)

        for (let i = 0; i < FIRE_PARTICLES; i++) {
          const p = (rawT * 1.55 + i / FIRE_PARTICLES) % 1.0
          // Long dramatic roaring fire jet stretching 20 units across the sky toward the moon
          const dist = p * 20.5 * fireIntensity
          const swirlAngle = i * 2.399 + rawT * 7.2 - p * 4.5
          const coneRadius = (0.16 + Math.pow(p, 1.15) * 2.45) * fireIntensity

          const rCos = Math.cos(swirlAngle) * coneRadius
          const rSin = Math.sin(swirlAngle) * coneRadius

          dummy.position.set(
            mouthWorldPos.x + fireDir.x * dist + fireRight.x * rCos + fireUp.x * rSin,
            mouthWorldPos.y + fireDir.y * dist + fireRight.y * rCos + fireUp.y * rSin + p * 0.85,
            mouthWorldPos.z + fireDir.z * dist + fireRight.z * rCos + fireUp.z * rSin,
          )

          const puffScale =
            (0.5 + Math.sin(p * Math.PI) * 2.15) *
            fireIntensity *
            (0.8 + 0.35 * Math.sin(rawT * 14.0 + i * 3.1))

          dummy.scale.set(puffScale * 1.35, puffScale, puffScale)
          dummy.rotation.set(rawT * 3.0 + i, rawT * 2.2 - i, rawT * 1.7)
          dummy.updateMatrix()
          fireRef.current.setMatrixAt(i, dummy.matrix)

          // Blazing hot scarlet core near mouth, tapering to crimson Bayer-dithered flame tongues
          fireHeats[i] = THREE.MathUtils.clamp((1.0 - p * 0.78) * fireIntensity * 1.18, 0.14, 1.0)
        }
      }

      fireRef.current.instanceMatrix.needsUpdate = true
      heatAttr.needsUpdate = true
    }
  })

  if (!enabled) return null

  return (
    <group name="starlit-dragon-system">
      <group ref={rootRef} scale={0.82} name="starlit-dragon">
        {/* ─── Muscular Chest & Torso ─── */}
        <mesh position={[0, 0.0, 0.12]} material={bodyMat} scale={[0.42, 0.38, 0.92]}>
          <sphereGeometry args={[0.7, 12, 10]} />
        </mesh>
        <mesh position={[0, -0.02, -0.52]} material={bodyMat} scale={[0.3, 0.28, 0.72]}>
          <sphereGeometry args={[0.68, 10, 8]} />
        </mesh>

        {/* Dorsal crest spines along torso */}
        {[0.38, 0.14, -0.1, -0.34, -0.58].map((z, idx) => (
          <mesh
            key={`spine-${idx}`}
            position={[0, 0.27 - idx * 0.015, z]}
            rotation={[-0.38, 0, 0]}
            material={accentMat}
          >
            <coneGeometry args={[0.055, 0.22 - idx * 0.015, 4]} />
          </mesh>
        ))}

        {/* Tucked front & hind limbs */}
        {[-1, 1].map((side) => (
          <group key={`limbs-${side}`}>
            <mesh
              position={[side * 0.26, -0.22, 0.22]}
              rotation={[0.65, 0, side * 0.22]}
              material={bodyMat}
            >
              <capsuleGeometry args={[0.075, 0.34, 4, 6]} />
            </mesh>
            <mesh
              position={[side * 0.22, -0.2, -0.52]}
              rotation={[0.82, 0, side * 0.18]}
              material={bodyMat}
            >
              <capsuleGeometry args={[0.08, 0.38, 4, 6]} />
            </mesh>
          </group>
        ))}

        {/* ─── Articulated Sinuous Neck & Sculpted Head ─── */}
        <group ref={neckRef} position={[0, 0.06, 0.68]}>
          <mesh position={[0, 0.08, 0.32]} rotation={[1.38, 0, 0]} material={bodyMat}>
            <cylinderGeometry args={[0.14, 0.22, 0.78, 8]} />
          </mesh>
          {[0.12, 0.36, 0.56].map((z, idx) => (
            <mesh
              key={`nspine-${idx}`}
              position={[0, 0.24 + idx * 0.04, z]}
              rotation={[-0.45, 0, 0]}
              material={accentMat}
            >
              <coneGeometry args={[0.045, 0.17, 4]} />
            </mesh>
          ))}

          {/* Dragon Head */}
          <group ref={headRef} position={[0, 0.18, 0.72]}>
            <mesh material={bodyMat} scale={[0.24, 0.2, 0.34]}>
              <dodecahedronGeometry args={[1, 0]} />
            </mesh>
            <mesh position={[0, 0.02, 0.34]} material={bodyMat}>
              <boxGeometry args={[0.24, 0.14, 0.44]} />
            </mesh>
            {/* Hinged Lower Jaw (opens wide when breathing red fire!) */}
            <mesh ref={jawRef} position={[0, -0.09, 0.28]} rotation={[0.12, 0, 0]} material={bodyMat}>
              <boxGeometry args={[0.19, 0.08, 0.38]} />
            </mesh>
            {/* Glowing red fire-charge ember core inside open mouth */}
            <mesh ref={throatGlowRef} position={[0, -0.04, 0.36]} material={redGlowMat} visible={false}>
              <octahedronGeometry args={[1, 0]} />
            </mesh>
            {[-1, 1].map((side) => (
              <group key={`horn-${side}`} position={[side * 0.14, 0.14, -0.04]}>
                <mesh rotation={[-0.95, side * 0.28, -side * 0.22]} material={accentMat}>
                  <coneGeometry args={[0.05, 0.56, 5]} />
                </mesh>
                <mesh
                  position={[side * 0.04, -0.1, -0.06]}
                  rotation={[-1.15, side * 0.45, 0]}
                  material={accentMat}
                >
                  <coneGeometry args={[0.032, 0.26, 4]} />
                </mesh>
                <mesh position={[side * 0.01, -0.06, 0.24]} material={redGlowMat}>
                  <boxGeometry args={[0.06, 0.048, 0.075]} />
                </mesh>
              </group>
            ))}
          </group>
        </group>

        {/* ─── Articulated Left Dragon Wing ─── */}
        <group ref={leftInnerWingRef} position={[0.26, 0.12, 0.28]}>
          <mesh position={[0.58, 0.03, 0.06]} rotation={[0, -0.12, -1.52]} material={bodyMat}>
            <cylinderGeometry args={[0.045, 0.068, 1.2, 6]} />
          </mesh>
          <mesh geometry={leftWing.innerGeo} material={wingMat} />
          <mesh position={[1.15, 0.08, 0.4]} rotation={[0.4, 0, -0.35]} material={accentMat}>
            <coneGeometry args={[0.04, 0.22, 4]} />
          </mesh>

          <group ref={leftOuterWingRef} position={[1.15, 0.06, 0.35]}>
            <mesh geometry={leftWing.outerGeo} material={wingMat} />
            <mesh position={[0.82, 0.07, 0.09]} rotation={[0, -0.11, -1.48]} material={accentMat}>
              <cylinderGeometry args={[0.022, 0.042, 1.68, 5]} />
            </mesh>
            <mesh position={[0.68, 0.01, -0.29]} rotation={[0, 0.4, -1.55]} material={bodyMat}>
              <cylinderGeometry args={[0.016, 0.028, 1.5, 5]} />
            </mesh>
            <mesh position={[0.42, -0.02, -0.46]} rotation={[0, 0.82, -1.57]} material={bodyMat}>
              <cylinderGeometry args={[0.014, 0.025, 1.25, 5]} />
            </mesh>
          </group>
        </group>

        {/* ─── Articulated Right Dragon Wing ─── */}
        <group ref={rightInnerWingRef} position={[-0.26, 0.12, 0.28]}>
          <mesh position={[-0.58, 0.03, 0.06]} rotation={[0, 0.12, 1.52]} material={bodyMat}>
            <cylinderGeometry args={[0.045, 0.068, 1.2, 6]} />
          </mesh>
          <mesh geometry={rightWing.innerGeo} material={wingMat} />
          <mesh position={[-1.15, 0.08, 0.4]} rotation={[0.4, 0, 0.35]} material={accentMat}>
            <coneGeometry args={[0.04, 0.22, 4]} />
          </mesh>

          <group ref={rightOuterWingRef} position={[-1.15, 0.06, 0.35]}>
            <mesh geometry={rightWing.outerGeo} material={wingMat} />
            <mesh position={[-0.82, 0.07, 0.09]} rotation={[0, 0.11, 1.48]} material={accentMat}>
              <cylinderGeometry args={[0.022, 0.042, 1.68, 5]} />
            </mesh>
            <mesh position={[-0.68, 0.01, -0.29]} rotation={[0, -0.4, 1.55]} material={bodyMat}>
              <cylinderGeometry args={[0.016, 0.028, 1.5, 5]} />
            </mesh>
            <mesh position={[-0.42, -0.02, -0.46]} rotation={[0, -0.82, 1.57]} material={bodyMat}>
              <cylinderGeometry args={[0.014, 0.025, 1.25, 5]} />
            </mesh>
          </group>
        </group>

        {/* ─── 8-Segment Articulated Serpentine Whip Tail ─── */}
        <TailChain
          index={0}
          max={TAIL_SEGMENTS}
          segRefs={tailSegRefs}
          bodyMat={bodyMat}
          accentMat={accentMat}
        />
      </group>

      {/* Starlight flight trail */}
      <instancedMesh
        ref={breathRef}
        args={[breathGeo, accentMat, BREATH_PARTICLES]}
        frustumCulled={false}
      />

      {/* Blazing RED skyward dragon fire breath plume */}
      <instancedMesh
        ref={fireRef}
        args={[fireGeo, fireMat, FIRE_PARTICLES]}
        frustumCulled={false}
      />
    </group>
  )
}

function TailChain({
  index,
  max,
  segRefs,
  bodyMat,
  accentMat,
}: {
  index: number
  max: number
  segRefs: React.RefObject<(THREE.Group | null)[]>
  bodyMat: THREE.ShaderMaterial
  accentMat: THREE.ShaderMaterial
}) {
  if (index >= max) return null

  const t = index / max
  const segLen = 0.44 - t * 0.12
  const rTop = 0.18 * (1 - t * 0.72)
  const rBot = 0.18 * (1 - (t + 1 / max) * 0.72)
  const isLast = index === max - 1

  return (
    <group
      ref={(el) => {
        segRefs.current[index] = el
      }}
      position={[0, 0, index === 0 ? -0.92 : -segLen]}
    >
      <mesh position={[0, 0, -segLen * 0.5]} rotation={[Math.PI / 2, 0, 0]} material={bodyMat}>
        <cylinderGeometry args={[rBot, rTop, segLen * 1.12, 7]} />
      </mesh>
      {index < max - 1 && (
        <mesh
          position={[0, rTop + 0.05, -segLen * 0.5]}
          rotation={[-0.48, 0, 0]}
          material={accentMat}
        >
          <coneGeometry args={[0.032 * (1 - t * 0.5), 0.14 * (1 - t * 0.55), 4]} />
        </mesh>
      )}
      {isLast && (
        <mesh
          position={[0, 0, -segLen - 0.18]}
          scale={[0.24, 0.045, 0.42]}
          material={accentMat}
        >
          <octahedronGeometry args={[1, 0]} />
        </mesh>
      )}
      <TailChain
        index={index + 1}
        max={max}
        segRefs={segRefs}
        bodyMat={bodyMat}
        accentMat={accentMat}
      />
    </group>
  )
}
