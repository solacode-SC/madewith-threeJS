import { useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { BAY_Z_POSITIONS, HALLWAY, MOOD_THEMES, type MoodPresetId } from './palette'
import { createClassPlaqueTexture } from './textures'

const CLASS_LABELS = ['3-B', '3-A', '2-C', '2-B', '2-A', 'ART', '1-C', '1-B', '1-A', 'LIB']

interface ClassroomDoorsProps {
  mood: MoodPresetId
  breezeEnabled: boolean
  onDoorInteract?: (label: string, isOpen: boolean) => void
}

export function ClassroomDoors({ mood, breezeEnabled, onDoorInteract }: ClassroomDoorsProps) {
  const theme = MOOD_THEMES[mood]

  // Initial door states: some ajar/open so the corridor feels alive immediately!
  const [doorTargets, setDoorTargets] = useState<number[]>(() =>
    BAY_Z_POSITIONS.map((_, i) => {
      if (i === 0) return 0.52 // First door (3-B) invitingly ajar
      if (i === 2) return 0.85 // 2-C open
      if (i === 5) return 0.65 // ART room ajar
      return 0.0
    }),
  )

  const doorGroupRefs = useRef<(THREE.Group | null)[]>([])
  const doorCurrentRef = useRef<number[]>(doorTargets.slice())

  const plaqueTextures = useMemo(
    () => CLASS_LABELS.map((lbl) => createClassPlaqueTexture(lbl)),
    [],
  )

  const materials = useMemo(() => {
    return {
      trimMat: new THREE.MeshLambertMaterial({ color: new THREE.Color(theme.trimColor) }),
      sashWoodMat: new THREE.MeshLambertMaterial({
        color: new THREE.Color('#532538'),
        emissive: new THREE.Color('#2d1220'),
        emissiveIntensity: 0.2,
      }),
      doorWoodMat: new THREE.MeshLambertMaterial({
        color: new THREE.Color('#863a49'),
        emissive: new THREE.Color('#52202c'),
        emissiveIntensity: 0.26,
      }),
      doorBevelMat: new THREE.MeshLambertMaterial({
        color: new THREE.Color('#662837'),
        emissive: new THREE.Color('#381420'),
        emissiveIntensity: 0.2,
      }),
      frostedGlassMat: new THREE.MeshLambertMaterial({
        color: new THREE.Color('#693b52'),
        emissive: new THREE.Color('#4a2439'),
        emissiveIntensity: 0.3,
        transparent: true,
        opacity: 0.56,
      }),
      glassGlareMat: new THREE.MeshBasicMaterial({
        color: new THREE.Color('#fff5e0'),
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      brassMat: new THREE.MeshLambertMaterial({
        color: new THREE.Color('#e6b873'),
        emissive: new THREE.Color('#8f632e'),
        emissiveIntensity: 0.28,
      }),
      trackMat: new THREE.MeshLambertMaterial({ color: new THREE.Color('#5b3344') }),
      // Classroom interior materials
      roomWallMat: new THREE.MeshLambertMaterial({
        color: new THREE.Color('#5f3045'),
        emissive: new THREE.Color('#3a1b2b'),
        emissiveIntensity: 0.35,
      }),
      roomFloorMat: new THREE.MeshLambertMaterial({
        color: new THREE.Color('#52293a'),
        emissive: new THREE.Color('#321725'),
        emissiveIntensity: 0.28,
      }),
      chalkboardMat: new THREE.MeshLambertMaterial({
        color: new THREE.Color('#27473a'),
        emissive: new THREE.Color('#172d24'),
        emissiveIntensity: 0.35,
      }),
      deskWoodMat: new THREE.MeshLambertMaterial({
        color: new THREE.Color('#8d584e'),
        emissive: new THREE.Color('#4a2926'),
        emissiveIntensity: 0.25,
      }),
      deskLegMat: new THREE.MeshLambertMaterial({ color: new THREE.Color('#341926') }),
      chalkLineMat: new THREE.MeshBasicMaterial({
        color: new THREE.Color('#f3e3d3'),
        transparent: true,
        opacity: 0.55,
      }),
    }
  }, [theme])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const damp = 1 - Math.exp(-5.8 * dt)

    BAY_Z_POSITIONS.forEach((_, i) => {
      const grp = doorGroupRefs.current[i]
      if (!grp) return

      // Subtle living breeze drift on door index 3 (2-B) when closed, slowly opening/closing on its own
      let target = doorTargets[i]
      if (i === 3 && breezeEnabled && target < 0.05) {
        target = 0.28 + 0.28 * Math.sin(t * 0.48)
      } else if (i === 1 && breezeEnabled && target < 0.05) {
        target = Math.max(0, Math.sin(t * 0.32 - 1.2) * 0.42)
      }

      doorCurrentRef.current[i] = THREE.MathUtils.lerp(doorCurrentRef.current[i], target, damp)
      // Slide smoothly along +Z track (up to 1.26 units open)
      grp.position.z = -1.25 + doorCurrentRef.current[i] * 1.26
    })
  })

  const toggleDoor = (idx: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    setDoorTargets((prev) => {
      const next = prev.slice()
      const opening = prev[idx] < 0.35
      next[idx] = opening ? 0.92 : 0.0
      onDoorInteract?.(CLASS_LABELS[idx % CLASS_LABELS.length], opening)
      return next
    })
  }

  const hw = HALLWAY.halfWidth

  return (
    <group>
      {BAY_Z_POSITIONS.map((z, i) => (
        <group key={`classroom-bay-${i}`} position={[-hw, 0, z]}>
          {/* ==================== 3D CLASSROOM INTERIOR BEHIND OPEN DOOR ==================== */}
          <group position={[-2.1, 0, -0.2]}>
            {/* Interior classroom floor & ceiling */}
            <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} material={materials.roomFloorMat}>
              <planeGeometry args={[4.4, 5.4]} />
            </mesh>
            <mesh position={[0, 3.6, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.roomWallMat}>
              <planeGeometry args={[4.4, 5.4]} />
            </mesh>
            {/* Far back wall of classroom */}
            <mesh position={[-2.1, 1.8, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.roomWallMat}>
              <planeGeometry args={[5.4, 3.6]} />
            </mesh>
            {/* Side classroom partition walls */}
            <mesh position={[0, 1.8, -2.65]} material={materials.roomWallMat}>
              <planeGeometry args={[4.4, 3.6]} />
            </mesh>
            <mesh position={[0, 1.8, 2.65]} rotation={[0, Math.PI, 0]} material={materials.roomWallMat}>
              <planeGeometry args={[4.4, 3.6]} />
            </mesh>

            {/* Classic dark-green school chalkboard on far classroom wall */}
            <group position={[-2.02, 1.85, -0.4]}>
              <mesh material={materials.trimMat}>
                <boxGeometry args={[0.06, 1.48, 3.15]} />
              </mesh>
              <mesh position={[0.035, 0, 0]} material={materials.chalkboardMat}>
                <boxGeometry args={[0.04, 1.32, 2.98]} />
              </mesh>
              {/* Chalk tray */}
              <mesh position={[0.09, -0.72, 0]} material={materials.sashWoodMat}>
                <boxGeometry args={[0.14, 0.06, 3.1]} />
              </mesh>
              {/* Faint chalk writing lines */}
              <mesh position={[0.06, 0.22, -0.5]} rotation={[0, Math.PI / 2, 0]} material={materials.chalkLineMat}>
                <planeGeometry args={[1.1, 0.04]} />
              </mesh>
              <mesh position={[0.06, 0.02, -0.35]} rotation={[0, Math.PI / 2, 0]} material={materials.chalkLineMat}>
                <planeGeometry args={[0.85, 0.035]} />
              </mesh>
            </group>

            {/* Two nostalgic wooden student desks & chairs inside the room */}
            {[
              [-0.4, -0.9],
              [-0.4, 0.45],
              [-1.3, -0.9],
            ].map(([dx, dz], di) => (
              <group key={`desk-${di}`} position={[dx, 0, dz]}>
                {/* Desk top */}
                <mesh position={[0, 0.72, 0]} material={materials.deskWoodMat}>
                  <boxGeometry args={[0.52, 0.06, 0.74]} />
                </mesh>
                {/* Desk cubby box */}
                <mesh position={[0, 0.63, 0]} material={materials.sashWoodMat}>
                  <boxGeometry args={[0.44, 0.12, 0.64]} />
                </mesh>
                {/* Desk legs */}
                <mesh position={[-0.2, 0.35, -0.3]} material={materials.deskLegMat}>
                  <boxGeometry args={[0.04, 0.7, 0.04]} />
                </mesh>
                <mesh position={[0.2, 0.35, -0.3]} material={materials.deskLegMat}>
                  <boxGeometry args={[0.04, 0.7, 0.04]} />
                </mesh>
                <mesh position={[-0.2, 0.35, 0.3]} material={materials.deskLegMat}>
                  <boxGeometry args={[0.04, 0.7, 0.04]} />
                </mesh>
                <mesh position={[0.2, 0.35, 0.3]} material={materials.deskLegMat}>
                  <boxGeometry args={[0.04, 0.7, 0.04]} />
                </mesh>
                {/* Chair */}
                <mesh position={[0.38, 0.44, 0]} material={materials.deskWoodMat}>
                  <boxGeometry args={[0.38, 0.05, 0.4]} />
                </mesh>
                <mesh position={[0.55, 0.68, 0]} material={materials.deskWoodMat}>
                  <boxGeometry args={[0.05, 0.45, 0.4]} />
                </mesh>
              </group>
            ))}
          </group>

          {/* ==================== DOORWAY OUTER FRAME & SLIDING TRACKS ==================== */}
          <group position={[0.04, 0, -1.25]}>
            {/* Left & right vertical door jambs */}
            <mesh position={[0, 1.48, -0.82]} material={materials.trimMat}>
              <boxGeometry args={[0.24, 2.96, 0.14]} />
            </mesh>
            <mesh position={[0, 1.48, 0.82]} material={materials.trimMat}>
              <boxGeometry args={[0.24, 2.96, 0.14]} />
            </mesh>
            {/* Top door header & extended sliding rail hood */}
            <mesh position={[0.04, 2.94, 0.56]} material={materials.trimMat}>
              <boxGeometry args={[0.22, 0.14, 3.05]} />
            </mesh>
            {/* Visible metallic top sliding rail */}
            <mesh position={[0.1, 2.86, 0.56]} material={materials.trackMat}>
              <boxGeometry args={[0.05, 0.05, 2.95]} />
            </mesh>
            {/* Bottom metal floor sliding runner */}
            <mesh position={[0.08, 0.02, 0.56]} material={materials.trackMat}>
              <boxGeometry args={[0.1, 0.04, 2.95]} />
            </mesh>

            {/* Hanging Classroom Nameplate Plaque ("3-B", "3-A", etc.) */}
            <group position={[0.16, 2.66, 1.02]}>
              <mesh material={materials.trimMat}>
                <boxGeometry args={[0.26, 0.17, 0.045]} />
              </mesh>
              <mesh position={[0, 0, 0.026]}>
                <planeGeometry args={[0.23, 0.13]} />
                <meshBasicMaterial map={plaqueTextures[i % plaqueTextures.length]} />
              </mesh>
              <mesh position={[0, 0, -0.026]} rotation={[0, Math.PI, 0]}>
                <planeGeometry args={[0.23, 0.13]} />
                <meshBasicMaterial map={plaqueTextures[i % plaqueTextures.length]} />
              </mesh>
            </group>
          </group>

          {/* ==================== ANIMATED SLIDING CLASSROOM DOOR LEAF ==================== */}
          <group
            ref={(el) => {
              doorGroupRefs.current[i] = el
            }}
            position={[0.11, 1.45, -1.25]}
            onClick={toggleDoor(i)}
            onPointerOver={() => {
              document.body.style.cursor = 'pointer'
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto'
            }}
          >
            {/* Outer wooden stiles (left & right vertical door edges) */}
            <mesh position={[0, 0, -0.68]} material={materials.doorWoodMat}>
              <boxGeometry args={[0.09, 2.82, 0.18]} />
            </mesh>
            <mesh position={[0, 0, 0.68]} material={materials.doorWoodMat}>
              <boxGeometry args={[0.09, 2.82, 0.18]} />
            </mesh>
            {/* Top rail, middle lock rail, bottom rail */}
            <mesh position={[0, 1.31, 0]} material={materials.doorWoodMat}>
              <boxGeometry args={[0.09, 0.2, 1.54]} />
            </mesh>
            <mesh position={[0, -0.06, 0]} material={materials.doorWoodMat}>
              <boxGeometry args={[0.09, 0.22, 1.54]} />
            </mesh>
            <mesh position={[0, -1.31, 0]} material={materials.doorWoodMat}>
              <boxGeometry args={[0.09, 0.2, 1.54]} />
            </mesh>

            {/* Upper 6-pane translucent frosted glass window */}
            <mesh position={[0, 0.62, 0]} material={materials.frostedGlassMat}>
              <boxGeometry args={[0.03, 1.18, 1.18]} />
            </mesh>
            {/* Delicate wooden lattice muntins */}
            <mesh position={[0.015, 0.62, -0.38]} material={materials.sashWoodMat}>
              <boxGeometry args={[0.05, 1.18, 0.05]} />
            </mesh>
            <mesh position={[0.015, 0.62, 0.38]} material={materials.sashWoodMat}>
              <boxGeometry args={[0.05, 1.18, 0.05]} />
            </mesh>
            <mesh position={[0.015, 0.62, 0]} material={materials.sashWoodMat}>
              <boxGeometry args={[0.05, 0.05, 1.18]} />
            </mesh>
            <mesh position={[0.048, 0.62, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.glassGlareMat}>
              <planeGeometry args={[1.14, 1.14]} />
            </mesh>

            {/* Lower twin beveled wood wainscot panels */}
            <mesh position={[0, -0.68, 0]} material={materials.doorWoodMat}>
              <boxGeometry args={[0.07, 1.06, 1.2]} />
            </mesh>
            <mesh position={[0.025, -0.68, -0.29]} material={materials.doorBevelMat}>
              <boxGeometry args={[0.04, 0.88, 0.46]} />
            </mesh>
            <mesh position={[0.025, -0.68, 0.29]} material={materials.doorBevelMat}>
              <boxGeometry args={[0.04, 0.88, 0.46]} />
            </mesh>

            {/* Bottom brass kickplate */}
            <mesh position={[0.04, -1.3, 0]} material={materials.brassMat}>
              <boxGeometry args={[0.025, 0.14, 1.48]} />
            </mesh>

            {/* Recessed finger pull & warm brass handle */}
            <mesh position={[0.04, -0.06, -0.66]} material={materials.trimMat}>
              <boxGeometry args={[0.035, 0.3, 0.08]} />
            </mesh>
            <mesh position={[0.065, -0.06, -0.66]} material={materials.brassMat}>
              <boxGeometry args={[0.03, 0.22, 0.04]} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  )
}
