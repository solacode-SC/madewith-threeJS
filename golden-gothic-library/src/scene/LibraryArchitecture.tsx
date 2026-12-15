import { useMemo } from 'react'
import * as THREE from 'three'
import { HALL, MOOD_THEMES, type MoodPresetId } from './palette'
import { createGothicStonePBR, createMahoganyPBR } from './pbrTextures'

interface LibraryArchitectureProps {
  mood: MoodPresetId
  chandeliersOn: boolean
  onToggleChandeliers: () => void
}

export function LibraryArchitecture({
  mood,
  chandeliersOn,
  onToggleChandeliers,
}: LibraryArchitectureProps) {
  const theme = MOOD_THEMES[mood]

  const { stonePBR, woodPBR } = useMemo(
    () => ({
      stonePBR: createGothicStonePBR(3, 3),
      woodPBR: createMahoganyPBR(2, 2),
    }),
    [],
  )

  // Sculpted North wall with true pointed Gothic arch window cutout
  const northWallGeo = useMemo(() => {
    const hw = HALL.halfWidth
    const h = HALL.height
    const wallShape = new THREE.Shape()
    wallShape.moveTo(-hw, 0)
    wallShape.lineTo(hw, 0)
    wallShape.lineTo(hw, h)
    wallShape.lineTo(-hw, h)
    wallShape.closePath()

    const cx = HALL.windowCenterX
    const halfW = HALL.windowWidth * 0.5
    const baseY = HALL.windowBaseY
    const springY = 11.4
    const apexY = HALL.windowTopY

    const hole = new THREE.Path()
    hole.moveTo(cx - halfW, baseY)
    hole.lineTo(cx + halfW, baseY)
    hole.lineTo(cx + halfW, springY)
    hole.quadraticCurveTo(cx + halfW * 0.96, apexY - 0.8, cx, apexY)
    hole.quadraticCurveTo(cx - halfW * 0.96, apexY - 0.8, cx - halfW, springY)
    hole.closePath()

    wallShape.holes.push(hole)

    const geo = new THREE.ExtrudeGeometry(wallShape, {
      depth: 0.82,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 3,
    })
    geo.translate(0, 0, -0.41)
    return geo
  }, [])

  // Sculpted LatheGeometry Gothic column base + flared capital (Blender-grade silhouette!)
  const { colBaseGeo, colCapGeo, ceilingRibGeo } = useMemo(() => {
    const basePts = [
      new THREE.Vector2(0.76, 0.0),
      new THREE.Vector2(0.76, 0.24),
      new THREE.Vector2(0.68, 0.34),
      new THREE.Vector2(0.62, 0.44),
      new THREE.Vector2(0.66, 0.54),
      new THREE.Vector2(0.56, 0.66),
      new THREE.Vector2(0.51, 0.78),
    ]
    const capPts = [
      new THREE.Vector2(0.46, 0.0),
      new THREE.Vector2(0.52, 0.12),
      new THREE.Vector2(0.58, 0.28),
      new THREE.Vector2(0.74, 0.5),
      new THREE.Vector2(0.78, 0.62),
      new THREE.Vector2(0.78, 0.74),
    ]

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-HALL.halfWidth + 0.2, 13.0, 0),
      new THREE.Vector3(-HALL.halfWidth * 0.55, 16.05, 0),
      new THREE.Vector3(0, HALL.height - 0.18, 0),
      new THREE.Vector3(HALL.halfWidth * 0.55, 16.05, 0),
      new THREE.Vector3(HALL.halfWidth - 0.2, 13.0, 0),
    ])

    return {
      colBaseGeo: new THREE.LatheGeometry(basePts, 24),
      colCapGeo: new THREE.LatheGeometry(capPts, 24),
      ceilingRibGeo: new THREE.TubeGeometry(curve, 32, 0.28, 10, false),
    }
  }, [])

  const materials = useMemo(() => {
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stonePBR.map,
      bumpMap: stonePBR.bumpMap,
      bumpScale: 0.06,
      color: new THREE.Color('#ffffff').lerp(new THREE.Color(theme.shadowStone), 0.35),
      roughness: 0.78,
      metalness: 0.05,
    })
    const sunlitStoneMat = new THREE.MeshStandardMaterial({
      map: stonePBR.map,
      bumpMap: stonePBR.bumpMap,
      bumpScale: 0.05,
      color: new THREE.Color('#b6755d'),
      emissive: new THREE.Color(theme.rimGold),
      emissiveIntensity: 0.22,
      roughness: 0.56,
      metalness: 0.08,
    })
    const darkWoodMat = new THREE.MeshStandardMaterial({
      map: woodPBR.map,
      bumpMap: woodPBR.bumpMap,
      bumpScale: 0.04,
      color: new THREE.Color('#ffffff').lerp(new THREE.Color(theme.shadowWood), 0.4),
      roughness: 0.48,
      metalness: 0.08,
    })
    const traceryMat = new THREE.MeshStandardMaterial({
      map: stonePBR.map,
      color: new THREE.Color('#804c47'),
      emissive: new THREE.Color(theme.rimGold),
      emissiveIntensity: 0.24,
      roughness: 0.62,
      metalness: 0.1,
    })
    const hotRimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(theme.sunCore).multiplyScalar(1.35),
      toneMapped: false,
    })
    const brassMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e3b15b'),
      roughness: 0.26,
      metalness: 0.85,
      emissive: new THREE.Color('#6b4514'),
      emissiveIntensity: 0.2,
    })
    const ironMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#272034'),
      roughness: 0.42,
      metalness: 0.78,
    })
    const candleWaxMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#f5e5cc'),
      roughness: 0.5,
    })
    const flameMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(chandeliersOn ? '#ffe79e' : '#3d3349').multiplyScalar(
        chandeliersOn ? 1.8 : 1.0,
      ),
      toneMapped: false,
    })
    const roseGlassMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(theme.rimGold).multiplyScalar(1.2),
      transparent: true,
      opacity: 0.72,
      toneMapped: false,
    })
    const windowGlassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(theme.sunCore),
      transparent: true,
      opacity: 0.09,
      roughness: 0.08,
      metalness: 0.0,
      reflectivity: 0.9,
      depthWrite: false,
    })

    return {
      stoneMat,
      sunlitStoneMat,
      darkWoodMat,
      traceryMat,
      hotRimMat,
      brassMat,
      ironMat,
      candleWaxMat,
      flameMat,
      roseGlassMat,
      windowGlassMat,
    }
  }, [stonePBR, woodPBR, theme, chandeliersOn])

  const hw = HALL.halfWidth
  const hd = HALL.halfDepth
  const h = HALL.height
  const wx = HALL.windowCenterX

  return (
    <group>
      {/* ==================== NORTH WALL WITH SOARING GOTHIC ARCH WINDOW ==================== */}
      <mesh
        position={[0, 0, -hd]}
        geometry={northWallGeo}
        material={materials.stoneMat}
        castShadow
        receiveShadow
      />

      {/* Gothic Window Stone Tracery (casts real geometric shadows across the library!) */}
      <group position={[wx, 0, -hd]}>
        <mesh
          position={[0, HALL.windowBaseY - 0.1, 0.22]}
          material={materials.sunlitStoneMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[HALL.windowWidth + 0.65, 0.26, 1.08]} />
        </mesh>

        {/* 3 Tall Chamfered Gothic Lancet Mullions */}
        {[-1.2, 0, 1.2].map((mx, i) => (
          <mesh
            key={`mullion-${i}`}
            position={[mx, 6.65, 0]}
            material={materials.traceryMat}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.13, 10.2, 0.28]} />
          </mesh>
        ))}

        {/* Horizontal stone transom bars */}
        {[4.6, 8.2, 11.45].map((ty, i) => (
          <mesh
            key={`transom-${i}`}
            position={[0, ty, 0]}
            material={materials.traceryMat}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[HALL.windowWidth - 0.08, 0.11, 0.22]} />
          </mesh>
        ))}

        {/* 4 Pointed Lancet Sub-Arches */}
        {[-1.8, -0.6, 0.6, 1.8].map((ax, i) => (
          <mesh
            key={`subarch-${i}`}
            position={[ax, 11.55, 0]}
            material={materials.traceryMat}
            castShadow
          >
            <torusGeometry args={[0.56, 0.075, 10, 22, Math.PI]} />
          </mesh>
        ))}

        {/* Crown Quatrefoil / Rose Tracery Medallions */}
        <mesh position={[0, 13.05, 0]} material={materials.traceryMat} castShadow>
          <torusGeometry args={[0.88, 0.095, 12, 32]} />
        </mesh>
        <mesh position={[-0.95, 12.15, 0]} material={materials.traceryMat} castShadow>
          <torusGeometry args={[0.42, 0.07, 10, 20]} />
        </mesh>
        <mesh position={[0.95, 12.15, 0]} material={materials.traceryMat} castShadow>
          <torusGeometry args={[0.42, 0.07, 10, 20]} />
        </mesh>
        <mesh position={[0, 14.08, 0]} material={materials.traceryMat} castShadow>
          <torusGeometry args={[0.36, 0.065, 10, 20]} />
        </mesh>

        {/* Subtle sunlit cathedral glass glaze */}
        <mesh position={[0, 7.8, 0.04]} material={materials.windowGlassMat}>
          <planeGeometry args={[HALL.windowWidth, 12.6]} />
        </mesh>
      </group>

      {/* ==================== SCULPTED FLUTED GOTHIC COLUMNS ==================== */}
      {/* Prominent Sunlit Foreground-Right Fluted Column */}
      <group position={[4.55, 0, -5.6]}>
        <mesh geometry={colBaseGeo} material={materials.sunlitStoneMat} castShadow receiveShadow />
        <mesh
          position={[0, 3.65, 0]}
          material={materials.sunlitStoneMat}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.46, 0.51, 5.9, 16]} />
        </mesh>
        {/* Warm golden HDR edge highlight catching direct low sunset light */}
        <mesh position={[-0.47, 3.65, -0.04]} material={materials.hotRimMat}>
          <boxGeometry args={[0.07, 5.7, 0.16]} />
        </mesh>
        <mesh
          position={[0, 6.45, 0]}
          geometry={colCapGeo}
          material={materials.sunlitStoneMat}
          castShadow
          receiveShadow
        />
        <mesh position={[0, 12.2, 0]} material={materials.stoneMat} castShadow receiveShadow>
          <cylinderGeometry args={[0.41, 0.45, 10.2, 16]} />
        </mesh>
      </group>

      {/* Matching Structural Gothic Columns Around the Cathedral */}
      {[
        [-5.2, -5.6],
        [-5.2, 4.2],
        [4.55, 4.2],
      ].map(([cx, cz], i) => (
        <group key={`col-${i}`} position={[cx, 0, cz]}>
          <mesh geometry={colBaseGeo} material={materials.stoneMat} castShadow receiveShadow />
          <mesh position={[0, 8.8, 0]} material={materials.stoneMat} castShadow receiveShadow>
            <cylinderGeometry args={[0.43, 0.49, 16.4, 16]} />
          </mesh>
          <mesh
            position={[0, 6.45, 0]}
            geometry={colCapGeo}
            material={materials.stoneMat}
            castShadow
            receiveShadow
          />
        </group>
      ))}

      {/* ==================== EAST, WEST & VAULTED CEILING ==================== */}
      <mesh
        position={[-hw, h * 0.5, 0]}
        rotation={[0, Math.PI / 2, 0]}
        material={materials.stoneMat}
        receiveShadow
      >
        <planeGeometry args={[HALL.depth + 0.4, h + 0.4]} />
      </mesh>
      <mesh
        position={[hw, h * 0.5, 0]}
        rotation={[0, -Math.PI / 2, 0]}
        material={materials.stoneMat}
        receiveShadow
      >
        <planeGeometry args={[HALL.depth + 0.4, h + 0.4]} />
      </mesh>
      <mesh
        position={[0, h, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={materials.darkWoodMat}
      >
        <planeGeometry args={[HALL.width + 0.4, HALL.depth + 0.4]} />
      </mesh>

      {[-7.0, -2.5, 2.5, 7.0].map((rz, i) => (
        <mesh
          key={`rib-${i}`}
          position={[0, 0, rz]}
          geometry={ceilingRibGeo}
          material={materials.darkWoodMat}
        />
      ))}

      {/* ==================== MEZZANINE GALLERY WALKWAY & BALUSTRADES ==================== */}
      <mesh
        position={[-hw + 1.35, HALL.mezzanineY, 0]}
        material={materials.darkWoodMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[2.7, 0.36, HALL.depth]} />
      </mesh>
      <mesh
        position={[hw - 1.35, HALL.mezzanineY, 0]}
        material={materials.darkWoodMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[2.7, 0.36, HALL.depth]} />
      </mesh>
      <mesh
        position={[0, HALL.mezzanineY, hd - 1.5]}
        material={materials.darkWoodMat}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[HALL.width, 0.36, 3.0]} />
      </mesh>

      {/* Molded Mezzanine Handrails */}
      <mesh position={[-hw + 2.6, HALL.mezzanineY + 1.06, 0]} material={materials.darkWoodMat}>
        <boxGeometry args={[0.16, 0.12, HALL.depth - 3.0]} />
      </mesh>
      <mesh position={[hw - 2.6, HALL.mezzanineY + 1.06, 0]} material={materials.darkWoodMat}>
        <boxGeometry args={[0.16, 0.12, HALL.depth - 3.0]} />
      </mesh>
      <mesh position={[0, HALL.mezzanineY + 1.06, hd - 2.9]} material={materials.darkWoodMat}>
        <boxGeometry args={[HALL.width - 5.2, 0.12, 0.16]} />
      </mesh>

      {Array.from({ length: 12 }, (_, i) => {
        const bz = -7.8 + i * 1.38
        return (
          <group key={`bal-${i}`}>
            <mesh position={[-hw + 2.6, HALL.mezzanineY + 0.56, bz]} material={materials.darkWoodMat}>
              <cylinderGeometry args={[0.04, 0.05, 0.96, 8]} />
            </mesh>
            <mesh position={[hw - 2.6, HALL.mezzanineY + 0.56, bz]} material={materials.darkWoodMat}>
              <cylinderGeometry args={[0.04, 0.05, 0.96, 8]} />
            </mesh>
          </group>
        )
      })}

      {/* ==================== GRAND SOUTH ENTRANCE WALL (360° BACK VIEW) ==================== */}
      <group position={[0, 0, hd]}>
        <mesh
          position={[0, h * 0.5, 0]}
          rotation={[0, Math.PI, 0]}
          material={materials.stoneMat}
          receiveShadow
        >
          <planeGeometry args={[HALL.width + 0.4, h + 0.4]} />
        </mesh>

        {/* Grand Carved Oak Gothic Double Entrance Doors */}
        <group position={[0, 0, -0.18]}>
          <mesh position={[0, 2.75, 0]} material={materials.stoneMat} castShadow receiveShadow>
            <boxGeometry args={[4.4, 5.5, 0.52]} />
          </mesh>
          <mesh position={[-0.92, 2.55, -0.18]} material={materials.darkWoodMat} castShadow>
            <boxGeometry args={[1.76, 5.0, 0.2]} />
          </mesh>
          <mesh position={[0.92, 2.55, -0.18]} material={materials.darkWoodMat} castShadow>
            <boxGeometry args={[1.76, 5.0, 0.2]} />
          </mesh>
          {/* Brass ring pulls */}
          <mesh position={[-0.28, 2.2, -0.32]} material={materials.brassMat}>
            <torusGeometry args={[0.16, 0.032, 10, 20]} />
          </mesh>
          <mesh position={[0.28, 2.2, -0.32]} material={materials.brassMat}>
            <torusGeometry args={[0.16, 0.032, 10, 20]} />
          </mesh>
          <mesh position={[0, 5.25, -0.18]} material={materials.brassMat}>
            <boxGeometry args={[3.9, 0.14, 0.24]} />
          </mesh>
        </group>

        {/* Glowing Stained-Glass Rose Oculus Window */}
        <group position={[0, 12.2, -0.12]}>
          <mesh material={materials.stoneMat}>
            <torusGeometry args={[2.45, 0.26, 12, 32]} />
          </mesh>
          <mesh rotation={[0, Math.PI, 0]} material={materials.roseGlassMat}>
            <circleGeometry args={[2.32, 32]} />
          </mesh>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={`spoke-${k}`} rotation={[0, 0, (k * Math.PI) / 4]} material={materials.stoneMat}>
              <boxGeometry args={[4.6, 0.12, 0.16]} />
            </mesh>
          ))}
          <mesh material={materials.stoneMat}>
            <torusGeometry args={[0.85, 0.1, 10, 24]} />
          </mesh>
        </group>

        {/* Cast-Iron Spiral Mezzanine Staircase */}
        <group position={[6.8, 0, -2.4]}>
          <mesh position={[0, 3.6, 0]} material={materials.ironMat} castShadow>
            <cylinderGeometry args={[0.14, 0.14, 7.2, 12]} />
          </mesh>
          {Array.from({ length: 18 }, (_, s) => {
            const ang = s * 0.34
            return (
              <group key={`step-${s}`} position={[0, 0.35 + s * 0.37, 0]} rotation={[0, ang, 0]}>
                <mesh position={[0.72, 0, 0]} material={materials.darkWoodMat} castShadow>
                  <boxGeometry args={[1.38, 0.09, 0.44]} />
                </mesh>
                <mesh position={[1.34, 0.42, 0]} material={materials.ironMat}>
                  <cylinderGeometry args={[0.024, 0.024, 0.85, 8]} />
                </mesh>
              </group>
            )
          })}
        </group>
      </group>

      {/* ==================== ORNATE WROUGHT-IRON CHANDELIERS ==================== */}
      {[-2.2, 4.0].map((cz, ci) => (
        <group
          key={`chandelier-${ci}`}
          position={[0.2, 12.4, cz]}
          onClick={(e) => {
            e.stopPropagation()
            onToggleChandeliers()
          }}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto'
          }}
        >
          <mesh position={[0, 2.5, 0]} material={materials.ironMat}>
            <cylinderGeometry args={[0.04, 0.04, 5.0, 8]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.ironMat}>
            <torusGeometry args={[1.75, 0.075, 10, 32]} />
          </mesh>
          <mesh position={[0, 0.35, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.brassMat}>
            <torusGeometry args={[0.92, 0.04, 8, 24]} />
          </mesh>
          {Array.from({ length: 10 }, (_, k) => {
            const a = (k / 10) * Math.PI * 2
            return (
              <group key={`candle-${k}`} position={[Math.cos(a) * 1.75, 0.14, Math.sin(a) * 1.75]}>
                <mesh material={materials.brassMat}>
                  <cylinderGeometry args={[0.09, 0.06, 0.07, 10]} />
                </mesh>
                <mesh position={[0, 0.16, 0]} material={materials.candleWaxMat}>
                  <cylinderGeometry args={[0.038, 0.042, 0.26, 8]} />
                </mesh>
                <mesh position={[0, 0.34, 0]} material={materials.flameMat}>
                  <coneGeometry args={[0.035, 0.11, 8]} />
                </mesh>
              </group>
            )
          })}
          {chandeliersOn && (
            <pointLight
              position={[0, -0.5, 0]}
              color="#ffc270"
              intensity={24}
              distance={18}
              decay={1.7}
            />
          )}
        </group>
      ))}
    </group>
  )
}
