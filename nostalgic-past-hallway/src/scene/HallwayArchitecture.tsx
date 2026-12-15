import { useMemo } from 'react'
import * as THREE from 'three'
import { BAY_Z_POSITIONS, HALLWAY, MOOD_THEMES, type MoodPresetId } from './palette'
import {
  createCeilingTileTexture,
  createWainscotTexture,
  createWallPanelTexture,
} from './textures'

interface HallwayArchitectureProps {
  mood: MoodPresetId
}

export function HallwayArchitecture({ mood }: HallwayArchitectureProps) {
  const theme = MOOD_THEMES[mood]

  const { wallTex, wainscotTex, ceilingTex } = useMemo(
    () => ({
      wallTex: createWallPanelTexture(),
      wainscotTex: createWainscotTexture(),
      ceilingTex: createCeilingTileTexture(),
    }),
    [],
  )

  const length = HALLWAY.startZ - HALLWAY.endZ
  const centerZ = (HALLWAY.startZ + HALLWAY.endZ) * 0.5
  const hw = HALLWAY.halfWidth
  const h = HALLWAY.height

  const materials = useMemo(() => {
    const wallMat = new THREE.MeshLambertMaterial({
      map: wallTex,
      color: new THREE.Color('#ffffff').lerp(new THREE.Color(theme.wallColor), 0.22),
      emissive: new THREE.Color(theme.wallColor),
      emissiveIntensity: 0.22,
    })
    const wainscotMat = new THREE.MeshLambertMaterial({
      map: wainscotTex,
      color: new THREE.Color('#ffffff').lerp(new THREE.Color(theme.wallColor), 0.3),
      emissive: new THREE.Color(theme.wallColor),
      emissiveIntensity: 0.16,
    })
    const ceilingMat = new THREE.MeshLambertMaterial({
      map: ceilingTex,
      color: new THREE.Color('#ffffff').lerp(new THREE.Color(theme.wallColor), 0.2),
      emissive: new THREE.Color(theme.wallColor),
      emissiveIntensity: 0.24,
    })
    const trimMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color(theme.trimColor),
    })
    const sashWoodMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color('#4f2436'),
      emissive: new THREE.Color('#2d1220'),
      emissiveIntensity: 0.18,
    })
    const sillSunMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color('#8e4e5f'),
      emissive: new THREE.Color(theme.beamColor),
      emissiveIntensity: 0.18,
    })
    const doorWoodMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color('#7f3644'),
      emissive: new THREE.Color('#4d1e29'),
      emissiveIntensity: 0.24,
    })
    const darkInteriorMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#28111e'),
    })
    const exteriorWindowGlassMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(theme.sunColor),
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const glassGlareMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fff9e8'),
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
    const fixturePanelMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color('#74394f'),
    })
    const fixtureRingMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color('#4e2336'),
    })
    const fixtureDarkMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#361626'),
    })
    const fixtureAmberMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#e0a653'),
    })
    const brassMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color('#dfb06b'),
      emissive: new THREE.Color('#855d2c'),
      emissiveIntensity: 0.25,
    })
    const exitSignMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#73d47e'),
    })
    const fireBoxMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color('#a43542'),
      emissive: new THREE.Color('#5c1922'),
      emissiveIntensity: 0.22,
    })
    const cubbyWoodMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color('#7d4945'),
      emissive: new THREE.Color('#442426'),
      emissiveIntensity: 0.18,
    })
    const slipperMat = new THREE.MeshLambertMaterial({ color: new THREE.Color('#efe2d5') })

    return {
      wallMat,
      wainscotMat,
      ceilingMat,
      trimMat,
      sashWoodMat,
      sillSunMat,
      doorWoodMat,
      darkInteriorMat,
      exteriorWindowGlassMat,
      glassGlareMat,
      fixturePanelMat,
      fixtureRingMat,
      fixtureDarkMat,
      fixtureAmberMat,
      brassMat,
      exitSignMat,
      fireBoxMat,
      cubbyWoodMat,
      slipperMat,
    }
  }, [wallTex, wainscotTex, ceilingTex, theme])

  return (
    <group>
      {/* ==================== CEILING & BEAMS ==================== */}
      <mesh
        position={[0, h, centerZ]}
        rotation={[Math.PI / 2, 0, 0]}
        material={materials.ceilingMat}
      >
        <planeGeometry args={[HALLWAY.width + 0.1, length + 2]} />
      </mesh>

      {/* Layered dark ceiling cornice beams */}
      <mesh position={[-hw + 0.14, h - 0.14, centerZ]} material={materials.trimMat}>
        <boxGeometry args={[0.28, 0.28, length + 2]} />
      </mesh>
      <mesh position={[-hw + 0.26, h - 0.05, centerZ]} material={materials.sashWoodMat}>
        <boxGeometry args={[0.08, 0.1, length + 2]} />
      </mesh>
      <mesh position={[hw - 0.14, h - 0.14, centerZ]} material={materials.trimMat}>
        <boxGeometry args={[0.28, 0.28, length + 2]} />
      </mesh>
      <mesh position={[hw - 0.26, h - 0.05, centerZ]} material={materials.sashWoodMat}>
        <boxGeometry args={[0.08, 0.1, length + 2]} />
      </mesh>

      {/* Transverse ceiling ribs & recessed circular fixtures */}
      {BAY_Z_POSITIONS.map((z, i) => (
        <group key={`ceil-bay-${i}`} position={[0, h, z]}>
          <mesh position={[0, -0.07, 2.65]} material={materials.trimMat}>
            <boxGeometry args={[HALLWAY.width - 0.2, 0.12, 0.18]} />
          </mesh>
          <group position={[0, -0.02, 0.45]}>
            <mesh material={materials.fixturePanelMat}>
              <boxGeometry args={[1.38, 0.04, 1.9]} />
            </mesh>
            <mesh position={[0, -0.025, 0]} material={materials.fixtureRingMat}>
              <cylinderGeometry args={[0.42, 0.42, 0.03, 20]} />
            </mesh>
            <mesh
              position={[0, -0.035, 0]}
              material={i % 3 === 1 ? materials.fixtureAmberMat : materials.fixtureDarkMat}
            >
              <cylinderGeometry args={[0.34, 0.34, 0.03, 20]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* ==================== LEFT WALL (REAL OPEN DOORWAYS INTO CLASSROOMS) ==================== */}
      {/* Continuous upper lintel wall above all classroom doors (y = 2.94 to 4.6) */}
      <mesh
        position={[-hw, 3.77, centerZ]}
        rotation={[0, Math.PI / 2, 0]}
        material={materials.wallMat}
      >
        <planeGeometry args={[length + 2, 1.66]} />
      </mesh>
      <mesh position={[-hw + 0.035, 3.74, centerZ]} material={materials.trimMat}>
        <boxGeometry args={[0.07, 0.09, length + 2]} />
      </mesh>

      {/* Solid front-end left wall segment behind camera (z = +2.6 to +9.2) */}
      <group position={[-hw, 0, 5.9]}>
        <mesh position={[0, 2.12, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.wallMat}>
          <planeGeometry args={[6.6, 1.66]} />
        </mesh>
        <mesh position={[0.015, 0.65, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.wainscotMat}>
          <planeGeometry args={[6.6, 1.3]} />
        </mesh>
        <mesh position={[0.045, 0.14, 0]} material={materials.trimMat}>
          <boxGeometry args={[0.09, 0.28, 6.6]} />
        </mesh>
        <mesh position={[0.05, 1.32, 0]} material={materials.trimMat}>
          <boxGeometry args={[0.1, 0.09, 6.6]} />
        </mesh>
      </group>

      {/* Per-bay left wall piers (leaving true open 1.56-wide doorway cavities at z - 1.25) */}
      {BAY_Z_POSITIONS.map((z, i) => (
        <group key={`left-bay-${i}`} position={[-hw, 0, z]}>
          {/* Solid wall pier between adjacent classroom doors (length 5.14, centered at z + 2.1) */}
          <group position={[0, 0, 2.1]}>
            <mesh position={[0, 2.12, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.wallMat}>
              <planeGeometry args={[5.14, 1.66]} />
            </mesh>
            <mesh position={[0.015, 0.65, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.wainscotMat}>
              <planeGeometry args={[5.14, 1.3]} />
            </mesh>
            <mesh position={[0.045, 0.14, 0]} material={materials.trimMat}>
              <boxGeometry args={[0.09, 0.28, 5.14]} />
            </mesh>
            <mesh position={[0.05, 1.32, 0]} material={materials.trimMat}>
              <boxGeometry args={[0.1, 0.09, 5.14]} />
            </mesh>
          </group>

          {/* Detailed Recessed Classroom Interior Window */}
          <group position={[0.03, 2.28, 1.65]}>
            <mesh material={materials.trimMat}>
              <boxGeometry args={[0.12, 1.66, 1.82]} />
            </mesh>
            <mesh position={[0.025, 0, 0]} material={materials.darkInteriorMat}>
              <boxGeometry args={[0.08, 1.46, 1.62]} />
            </mesh>
            <mesh position={[0.055, 0, 0]} material={materials.sashWoodMat}>
              <boxGeometry args={[0.04, 1.46, 0.07]} />
            </mesh>
            <mesh position={[0.055, 0.08, 0]} material={materials.sashWoodMat}>
              <boxGeometry args={[0.04, 0.07, 1.62]} />
            </mesh>
            <mesh
              position={[0.068, 0, 0]}
              rotation={[0, Math.PI / 2, 0]}
              material={materials.glassGlareMat}
            >
              <planeGeometry args={[1.56, 1.4]} />
            </mesh>
            <mesh position={[0.09, -0.84, 0]} material={materials.sashWoodMat}>
              <boxGeometry args={[0.18, 0.09, 1.98]} />
            </mesh>
          </group>

          {/* Detailed Transom Window Above Open Classroom Door */}
          <group position={[0.03, 3.36, -1.25]}>
            <mesh material={materials.trimMat}>
              <boxGeometry args={[0.12, 0.56, 1.72]} />
            </mesh>
            <mesh position={[0.025, 0, 0]} material={materials.darkInteriorMat}>
              <boxGeometry args={[0.08, 0.4, 1.54]} />
            </mesh>
            <mesh position={[0.06, 0, -0.38]} material={materials.sashWoodMat}>
              <boxGeometry args={[0.03, 0.4, 0.05]} />
            </mesh>
            <mesh position={[0.06, 0, 0.38]} material={materials.sashWoodMat}>
              <boxGeometry args={[0.03, 0.4, 0.05]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* ==================== RIGHT WALL (TRUE OPEN SUNLIT WINDOWS) ==================== */}
      <mesh
        position={[hw, 0.78, centerZ]}
        rotation={[0, -Math.PI / 2, 0]}
        material={materials.wainscotMat}
      >
        <planeGeometry args={[length + 2, 1.56]} />
      </mesh>
      <mesh
        position={[hw, 4.18, centerZ]}
        rotation={[0, -Math.PI / 2, 0]}
        material={materials.wallMat}
      >
        <planeGeometry args={[length + 2, 0.86]} />
      </mesh>
      <mesh position={[hw - 0.045, 0.14, centerZ]} material={materials.trimMat}>
        <boxGeometry args={[0.09, 0.28, length + 2]} />
      </mesh>
      <mesh position={[hw + 0.06, 1.52, centerZ]} material={materials.sillSunMat}>
        <boxGeometry args={[0.42, 0.11, length + 2]} />
      </mesh>
      <mesh position={[hw + 0.06, 3.78, centerZ]} material={materials.trimMat}>
        <boxGeometry args={[0.42, 0.12, length + 2]} />
      </mesh>

      {BAY_Z_POSITIONS.map((z, i) => (
        <group key={`right-bay-${i}`} position={[hw, 0, z]}>
          <mesh position={[0.08, 2.65, 3.35]} material={materials.wallMat}>
            <boxGeometry args={[0.34, 2.26, 2.02]} />
          </mesh>
          <mesh position={[-0.14, h * 0.5, 2.52]} material={materials.trimMat}>
            <boxGeometry args={[0.24, h, 0.26]} />
          </mesh>
          <mesh position={[-0.14, 0.22, 2.52]} material={materials.sashWoodMat}>
            <boxGeometry args={[0.28, 0.44, 0.3]} />
          </mesh>

          <group position={[0.08, 2.65, 0.08]}>
            <mesh position={[0, 0, -2.32]} material={materials.trimMat}>
              <boxGeometry args={[0.32, 2.24, 0.12]} />
            </mesh>
            <mesh position={[0, 0, 2.32]} material={materials.trimMat}>
              <boxGeometry args={[0.32, 2.24, 0.12]} />
            </mesh>
            <mesh position={[-0.03, 0, -1.52]} material={materials.sashWoodMat}>
              <boxGeometry args={[0.08, 2.18, 0.09]} />
            </mesh>
            <mesh position={[0.04, 0, 0]} material={materials.trimMat}>
              <boxGeometry args={[0.12, 2.18, 0.13]} />
            </mesh>
            <mesh position={[-0.03, 0, 1.52]} material={materials.sashWoodMat}>
              <boxGeometry args={[0.08, 2.18, 0.09]} />
            </mesh>
            <mesh position={[0.0, 0.34, 0]} material={materials.trimMat}>
              <boxGeometry args={[0.12, 0.1, 4.58]} />
            </mesh>
            <mesh position={[0.02, -0.32, 0]} material={materials.sashWoodMat}>
              <boxGeometry args={[0.07, 0.06, 4.58]} />
            </mesh>
            <mesh position={[-0.04, 0.34, 0]} material={materials.brassMat}>
              <boxGeometry args={[0.05, 0.08, 0.07]} />
            </mesh>
            <mesh
              position={[0.03, 0, 0]}
              rotation={[0, -Math.PI / 2, 0]}
              material={materials.exteriorWindowGlassMat}
            >
              <planeGeometry args={[4.54, 2.16]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* ==================== BACK CORRIDOR WALL (VISIBLE WHEN YOU TURN 180°) ==================== */}
      <group position={[0, 0, HALLWAY.startZ]}>
        {/* Main back wall + wainscoting */}
        <mesh position={[0, 2.95, 0]} rotation={[0, Math.PI, 0]} material={materials.wallMat}>
          <planeGeometry args={[HALLWAY.width + 0.4, 3.32]} />
        </mesh>
        <mesh position={[0, 0.65, -0.02]} rotation={[0, Math.PI, 0]} material={materials.wainscotMat}>
          <planeGeometry args={[HALLWAY.width + 0.4, 1.3]} />
        </mesh>
        <mesh position={[0, 1.32, -0.04]} material={materials.trimMat}>
          <boxGeometry args={[HALLWAY.width, 0.09, 0.1]} />
        </mesh>

        {/* Double wooden stairwell exit doors */}
        <group position={[0, 1.48, -0.06]}>
          <mesh material={materials.trimMat}>
            <boxGeometry args={[2.25, 2.96, 0.14]} />
          </mesh>
          {/* Left & right door leaves */}
          <mesh position={[-0.52, -0.02, -0.04]} material={materials.doorWoodMat}>
            <boxGeometry args={[0.98, 2.82, 0.08]} />
          </mesh>
          <mesh position={[0.52, -0.02, -0.04]} material={materials.doorWoodMat}>
            <boxGeometry args={[0.98, 2.82, 0.08]} />
          </mesh>
          {/* Upper glazed stairwell windows */}
          <mesh position={[-0.52, 0.56, -0.08]} material={materials.darkInteriorMat}>
            <boxGeometry args={[0.64, 1.15, 0.04]} />
          </mesh>
          <mesh position={[0.52, 0.56, -0.08]} material={materials.darkInteriorMat}>
            <boxGeometry args={[0.64, 1.15, 0.04]} />
          </mesh>
          {/* Brass horizontal push bars */}
          <mesh position={[-0.52, -0.1, -0.11]} material={materials.brassMat}>
            <boxGeometry args={[0.72, 0.06, 0.06]} />
          </mesh>
          <mesh position={[0.52, -0.1, -0.11]} material={materials.brassMat}>
            <boxGeometry args={[0.72, 0.06, 0.06]} />
          </mesh>
        </group>

        {/* Softly glowing vintage green EXIT sign above back double doors */}
        <group position={[0, 3.35, -0.08]}>
          <mesh material={materials.trimMat}>
            <boxGeometry args={[0.76, 0.3, 0.1]} />
          </mesh>
          <mesh position={[0, 0, -0.055]} rotation={[0, Math.PI, 0]} material={materials.exitSignMat}>
            <planeGeometry args={[0.64, 0.2]} />
          </mesh>
        </group>

        {/* Japanese student shoe locker cubby (Getabako) on back-left wall */}
        <group position={[-1.95, 0.68, -0.35]}>
          <mesh material={materials.cubbyWoodMat}>
            <boxGeometry args={[1.15, 1.36, 0.42]} />
          </mesh>
          {/* Cubby shelf grid */}
          {[-0.38, 0.0, 0.38].map((sy, idx) => (
            <mesh key={`shelf-${idx}`} position={[0, sy, -0.18]} material={materials.trimMat}>
              <boxGeometry args={[1.05, 0.05, 0.12]} />
            </mesh>
          ))}
          {/* Forgotten pair of white indoor school slippers (Uwabaki) */}
          <mesh position={[-0.22, -0.28, -0.22]} material={materials.slipperMat}>
            <boxGeometry args={[0.12, 0.08, 0.24]} />
          </mesh>
          <mesh position={[-0.06, -0.28, -0.22]} material={materials.slipperMat}>
            <boxGeometry args={[0.12, 0.08, 0.24]} />
          </mesh>
        </group>

        {/* Vintage crimson fire-extinguisher cabinet on back-right wall */}
        <group position={[1.95, 1.35, -0.12]}>
          <mesh material={materials.fireBoxMat}>
            <boxGeometry args={[0.52, 0.96, 0.18]} />
          </mesh>
          <mesh position={[0, 0.12, -0.095]} rotation={[0, Math.PI, 0]} material={materials.brassMat}>
            <planeGeometry args={[0.32, 0.28]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
