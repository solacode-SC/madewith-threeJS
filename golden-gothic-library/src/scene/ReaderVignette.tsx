import { useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { MOOD_THEMES, type MoodPresetId } from './palette'
import { createMahoganyPBR, createPersianRugTexture } from './pbrTextures'

interface ReaderVignetteProps {
  mood: MoodPresetId
  lampOn: boolean
  onToggleLamp: () => void
  onReaderClick: () => void
}

export function ReaderVignette({
  mood,
  lampOn,
  onToggleLamp,
  onReaderClick,
}: ReaderVignetteProps) {
  const theme = MOOD_THEMES[mood]
  const armRef = useRef<THREE.Group | null>(null)
  const headRef = useRef<THREE.Group | null>(null)
  const pageRef = useRef<THREE.Mesh | null>(null)
  const globeRef = useRef<THREE.Group | null>(null)

  const { woodPBR, rugTex } = useMemo(
    () => ({
      woodPBR: createMahoganyPBR(2, 2),
      rugTex: createPersianRugTexture(),
    }),
    [],
  )

  // Sculpted LatheGeometry & TubeGeometry assets for smooth anime/Blender-grade forms
  const geos = useMemo(() => {
    // Turned wooden chair / desk leg
    const turnedLegPts = [
      new THREE.Vector2(0.032, 0.0),
      new THREE.Vector2(0.044, 0.08),
      new THREE.Vector2(0.028, 0.22),
      new THREE.Vector2(0.048, 0.38),
      new THREE.Vector2(0.034, 0.52),
      new THREE.Vector2(0.042, 0.62),
    ]
    const turnedLegGeo = new THREE.LatheGeometry(turnedLegPts, 14)

    // Pleated anime midi skirt (graceful flared bell silhouette)
    const skirtPts = [
      new THREE.Vector2(0.16, 0.58),
      new THREE.Vector2(0.22, 0.44),
      new THREE.Vector2(0.32, 0.24),
      new THREE.Vector2(0.42, 0.04),
      new THREE.Vector2(0.45, 0.0),
    ]
    const skirtGeo = new THREE.LatheGeometry(skirtPts, 24)

    // Flowing curved chestnut hair strands (TubeGeometry)
    const hairStrands = [-0.14, -0.07, 0, 0.07, 0.14].map((zOff, idx) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.04, 0.12, zOff * 0.7),
        new THREE.Vector3(-0.17, -0.05, zOff * 1.05),
        new THREE.Vector3(-0.22 - (idx % 2) * 0.03, -0.32, zOff * 1.15),
        new THREE.Vector3(-0.16, -0.56, zOff * 0.95),
      ])
      return new THREE.TubeGeometry(curve, 14, 0.052, 8, false)
    })

    // Sculpted banker's lamp base & stem
    const lampBasePts = [
      new THREE.Vector2(0.17, 0.0),
      new THREE.Vector2(0.16, 0.04),
      new THREE.Vector2(0.11, 0.08),
      new THREE.Vector2(0.04, 0.14),
      new THREE.Vector2(0.026, 0.56),
    ]
    const lampBaseGeo = new THREE.LatheGeometry(lampBasePts, 18)

    // Curved arched chair backrest crest rail
    const crestCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.34),
      new THREE.Vector3(0, 0.11, -0.16),
      new THREE.Vector3(0, 0.15, 0),
      new THREE.Vector3(0, 0.11, 0.16),
      new THREE.Vector3(0, 0, 0.34),
    ])
    const crestGeo = new THREE.TubeGeometry(crestCurve, 18, 0.048, 8, false)

    return { turnedLegGeo, skirtGeo, hairStrands, lampBaseGeo, crestGeo }
  }, [])

  const mats = useMemo(() => {
    return {
      velvetMat: new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#42202f'),
        roughness: 0.85,
        metalness: 0.0,
        sheen: 0.85,
        sheenRoughness: 0.45,
        sheenColor: new THREE.Color('#a85b6a'),
      }),
      deskWoodMat: new THREE.MeshStandardMaterial({
        map: woodPBR.map,
        bumpMap: woodPBR.bumpMap,
        bumpScale: 0.035,
        color: new THREE.Color('#804c4e'),
        roughness: 0.38,
        metalness: 0.08,
      }),
      foregroundWoodMat: new THREE.MeshStandardMaterial({
        map: woodPBR.map,
        color: new THREE.Color('#3a2b4a'),
        roughness: 0.52,
        metalness: 0.06,
      }),
      sunlitChairMat: new THREE.MeshStandardMaterial({
        map: woodPBR.map,
        color: new THREE.Color('#d68945'),
        emissive: new THREE.Color(theme.rimGold),
        emissiveIntensity: 0.42,
        roughness: 0.34,
        metalness: 0.1,
      }),
      hotChairRimMat: new THREE.MeshBasicMaterial({
        color: new THREE.Color(theme.sunCore).multiplyScalar(1.35),
        toneMapped: false,
      }),
      hairMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#6b3430'),
        emissive: new THREE.Color('#4d1f18'),
        emissiveIntensity: 0.25,
        roughness: 0.36,
        metalness: 0.05,
      }),
      skinMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#f7d0bc'),
        emissive: new THREE.Color('#995b45'),
        emissiveIntensity: 0.14,
        roughness: 0.58,
      }),
      blouseMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#f5ead8'),
        roughness: 0.65,
      }),
      bodiceMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#3f3259'),
        roughness: 0.72,
      }),
      skirtMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#4a3a66'),
        roughness: 0.74,
      }),
      stockingMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#e8e4f0'),
        roughness: 0.65,
      }),
      shoeMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#301c28'),
        roughness: 0.35,
      }),
      paperMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#fff7e2'),
        emissive: new THREE.Color('#e6c27a'),
        emissiveIntensity: 0.28,
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
      brassMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#e8b861'),
        roughness: 0.24,
        metalness: 0.88,
      }),
      lampShadeMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color(lampOn ? '#ffefb0' : '#6e5847'),
        emissive: new THREE.Color(lampOn ? '#ffcf6b' : '#000000'),
        emissiveIntensity: lampOn ? 1.85 : 0,
        roughness: 0.25,
        toneMapped: false,
      }),
      porcelainMat: new THREE.MeshStandardMaterial({
        color: new THREE.Color('#fff5eb'),
        roughness: 0.18,
      }),
      rugMat: new THREE.MeshStandardMaterial({
        map: rugTex,
        roughness: 0.92,
      }),
      bookRedMat: new THREE.MeshStandardMaterial({ color: new THREE.Color('#7d2d3f'), roughness: 0.6 }),
      bookBlueMat: new THREE.MeshStandardMaterial({ color: new THREE.Color('#32416b'), roughness: 0.6 }),
      bookGreenMat: new THREE.MeshStandardMaterial({ color: new THREE.Color('#2f5243'), roughness: 0.6 }),
    }
  }, [woodPBR, rugTex, theme, lampOn])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (armRef.current) {
      armRef.current.rotation.z = 0.52 + Math.sin(t * 1.15) * 0.12
    }
    if (headRef.current) {
      headRef.current.rotation.z = -0.07 + Math.sin(t * 0.72) * 0.035
      headRef.current.rotation.y = Math.sin(t * 0.48) * 0.06
    }
    if (pageRef.current) {
      // Gently turning book page catching the sunlight!
      pageRef.current.rotation.x = -0.25 - Math.abs(Math.sin(t * 0.75)) * 0.95
    }
    if (globeRef.current) {
      globeRef.current.rotation.y = t * 0.18
    }
  })

  const handleLampClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    onToggleLamp()
  }

  return (
    <group>
      {/* ==================== CENTERPIECE READING VIGNETTE ==================== */}
      <group position={[-0.65, 0, -5.65]}>
        {/* Ornate Woven Persian Library Rug underneath the reading desk */}
        <mesh position={[0.1, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.rugMat} receiveShadow>
          <planeGeometry args={[5.8, 4.1]} />
        </mesh>

        {/* ---- Sculpted Winged Burgundy Velvet Armchair (Left) ---- */}
        <group position={[-1.78, 0, 0]}>
          {/* Plush contoured seat cushion */}
          <mesh position={[0.04, 0.58, 0]} material={mats.velvetMat} castShadow receiveShadow>
            <boxGeometry args={[1.08, 0.28, 1.06]} />
          </mesh>
          <mesh position={[0.52, 0.58, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.velvetMat}>
            <cylinderGeometry args={[0.14, 0.14, 1.06, 12]} />
          </mesh>
          {/* High sculpted curved wingback */}
          <mesh position={[-0.44, 1.46, 0]} rotation={[0, 0, 0.1]} material={mats.velvetMat} castShadow receiveShadow>
            <boxGeometry args={[0.34, 1.78, 1.18]} />
          </mesh>
          {/* Curved crown crest on chair top */}
          <mesh position={[-0.52, 2.34, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.velvetMat} castShadow>
            <cylinderGeometry args={[0.17, 0.17, 1.16, 14]} />
          </mesh>
          {/* Rounded wingback ears */}
          <mesh position={[-0.22, 1.94, 0.54]} material={mats.velvetMat} castShadow>
            <boxGeometry args={[0.52, 0.76, 0.18]} />
          </mesh>
          <mesh position={[-0.22, 1.94, -0.54]} material={mats.velvetMat} castShadow>
            <boxGeometry args={[0.52, 0.76, 0.18]} />
          </mesh>
          {/* Plush rolled velvet armrests */}
          <mesh position={[0.04, 0.98, 0.55]} rotation={[0, 0, Math.PI / 2]} material={mats.velvetMat} castShadow>
            <cylinderGeometry args={[0.15, 0.15, 1.04, 14]} />
          </mesh>
          <mesh position={[0.04, 0.98, -0.55]} rotation={[0, 0, Math.PI / 2]} material={mats.velvetMat} castShadow>
            <cylinderGeometry args={[0.15, 0.15, 1.04, 14]} />
          </mesh>
          <mesh position={[0.04, 0.78, 0.55]} material={mats.velvetMat}>
            <boxGeometry args={[1.0, 0.34, 0.24]} />
          </mesh>
          <mesh position={[0.04, 0.78, -0.55]} material={mats.velvetMat}>
            <boxGeometry args={[1.0, 0.34, 0.24]} />
          </mesh>
          {/* Turned mahogany legs */}
          {[-0.42, 0.42].map((lx) =>
            [-0.44, 0.44].map((lz) => (
              <mesh
                key={`aleg-${lx}-${lz}`}
                position={[lx, 0, lz]}
                scale={[1.1, 0.75, 1.1]}
                geometry={geos.turnedLegGeo}
                material={mats.deskWoodMat}
                castShadow
              />
            )),
          )}
        </group>

        {/* ---- Sculpted Anime Reader (Graceful Layered Proportions) ---- */}
        <group
          position={[-1.34, 0.72, 0]}
          onClick={(e) => {
            e.stopPropagation()
            onReaderClick()
          }}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto'
          }}
        >
          {/* Draped pleated midi skirt */}
          <mesh
            position={[0.24, -0.14, 0]}
            rotation={[0, 0, -0.22]}
            geometry={geos.skirtGeo}
            material={mats.skirtMat}
            castShadow
          />
          {/* Slender seated legs in white stockings & dark shoes */}
          <mesh position={[0.56, -0.24, 0.1]} rotation={[0, 0, 0.42]} material={mats.stockingMat} castShadow>
            <capsuleGeometry args={[0.062, 0.52, 8, 12]} />
          </mesh>
          <mesh position={[0.73, -0.57, 0.1]} material={mats.shoeMat} castShadow>
            <capsuleGeometry args={[0.055, 0.14, 6, 10]} />
          </mesh>
          <mesh position={[0.44, -0.26, -0.1]} rotation={[0, 0, 0.18]} material={mats.stockingMat} castShadow>
            <capsuleGeometry args={[0.06, 0.5, 8, 12]} />
          </mesh>
          <mesh position={[0.52, -0.58, -0.1]} material={mats.shoeMat} castShadow>
            <capsuleGeometry args={[0.055, 0.14, 6, 10]} />
          </mesh>

          {/* Fitted academy bodice & ruffled Victorian cream blouse */}
          <mesh position={[0.04, 0.56, 0]} rotation={[0, 0, -0.05]} material={mats.bodiceMat} castShadow>
            <capsuleGeometry args={[0.16, 0.28, 8, 14]} />
          </mesh>
          <mesh position={[0.05, 0.82, 0]} material={mats.blouseMat} castShadow>
            <capsuleGeometry args={[0.15, 0.16, 8, 14]} />
          </mesh>
          {/* Puffed blouse shoulders */}
          <mesh position={[0.06, 0.86, 0.19]} material={mats.blouseMat}>
            <sphereGeometry args={[0.095, 12, 12]} />
          </mesh>
          <mesh position={[0.06, 0.86, -0.19]} material={mats.blouseMat}>
            <sphereGeometry args={[0.095, 12, 12]} />
          </mesh>

          {/* Animated raised reading arm with cuff & delicate hand */}
          <group ref={armRef} position={[0.1, 0.85, 0.19]}>
            <mesh position={[0.2, -0.02, 0]} rotation={[0, 0, Math.PI / 2 + 0.18]} material={mats.blouseMat} castShadow>
              <capsuleGeometry args={[0.05, 0.34, 8, 10]} />
            </mesh>
            <mesh position={[0.42, 0.04, 0]} material={mats.skinMat}>
              <sphereGeometry args={[0.055, 10, 10]} />
            </mesh>
          </group>

          {/* Slender neck & sculpted anime head with flowing layered chestnut hair */}
          <mesh position={[0.06, 0.99, 0]} material={mats.skinMat}>
            <cylinderGeometry args={[0.052, 0.06, 0.14, 10]} />
          </mesh>
          <group ref={headRef} position={[0.07, 1.18, 0]}>
            <mesh scale={[0.96, 1.06, 0.92]} material={mats.skinMat} castShadow>
              <sphereGeometry args={[0.175, 18, 18]} />
            </mesh>
            {/* Hair crown */}
            <mesh position={[-0.04, 0.04, 0]} scale={[1.05, 1.06, 1.04]} material={mats.hairMat} castShadow>
              <sphereGeometry args={[0.185, 18, 18]} />
            </mesh>
            {/* Sweeping side hair locks */}
            <mesh position={[0.02, -0.1, 0.14]} rotation={[0.1, 0, 0.15]} material={mats.hairMat}>
              <capsuleGeometry args={[0.045, 0.22, 6, 10]} />
            </mesh>
            <mesh position={[0.02, -0.1, -0.14]} rotation={[-0.1, 0, 0.15]} material={mats.hairMat}>
              <capsuleGeometry args={[0.045, 0.22, 6, 10]} />
            </mesh>
            {/* Flowing curved chestnut hair strands down her back */}
            {geos.hairStrands.map((sg, idx) => (
              <mesh key={`strand-${idx}`} geometry={sg} material={mats.hairMat} castShadow />
            ))}
          </group>
        </group>

        {/* ---- Carved Mahogany Reading Desk + Glowing Brass Banker's Lamp + Open Book ---- */}
        <group position={[0.18, 0, 0]}>
          {/* Molded tabletop */}
          <mesh position={[0, 1.06, 0]} material={mats.deskWoodMat} castShadow receiveShadow>
            <boxGeometry args={[2.22, 0.09, 1.32]} />
          </mesh>
          <mesh position={[0, 0.95, 0]} material={mats.deskWoodMat} castShadow>
            <boxGeometry args={[1.98, 0.16, 1.12]} />
          </mesh>
          {/* Brass drawer handles */}
          <mesh position={[-0.45, 0.95, 0.58]} material={mats.brassMat}>
            <boxGeometry args={[0.18, 0.03, 0.04]} />
          </mesh>
          <mesh position={[0.45, 0.95, 0.58]} material={mats.brassMat}>
            <boxGeometry args={[0.18, 0.03, 0.04]} />
          </mesh>
          {/* Turned wooden desk legs */}
          {[-0.92, 0.92].map((dx) =>
            [-0.48, 0.48].map((dz) => (
              <mesh
                key={`dleg-${dx}-${dz}`}
                position={[dx, 0, dz]}
                scale={[1.15, 1.56, 1.15]}
                geometry={geos.turnedLegGeo}
                material={mats.deskWoodMat}
                castShadow
              />
            )),
          )}

          {/* Open Sunlit Book with Animated Turning Page */}
          <group position={[-0.44, 1.12, 0.06]} rotation={[0, 0.14, 0]}>
            <mesh position={[0, 0, -0.14]} rotation={[0.1, 0, 0]} material={mats.paperMat} castShadow>
              <boxGeometry args={[0.4, 0.035, 0.28]} />
            </mesh>
            <mesh position={[0, 0, 0.14]} rotation={[-0.1, 0, 0]} material={mats.paperMat} castShadow>
              <boxGeometry args={[0.4, 0.035, 0.28]} />
            </mesh>
            <mesh ref={pageRef} position={[0, 0.025, 0]} material={mats.paperMat}>
              <planeGeometry args={[0.38, 0.26]} />
            </mesh>
          </group>

          {/* Porcelain teacup & saucer */}
          <group position={[-0.12, 1.11, -0.34]}>
            <mesh material={mats.porcelainMat}>
              <cylinderGeometry args={[0.11, 0.07, 0.02, 14]} />
            </mesh>
            <mesh position={[0, 0.06, 0]} material={mats.porcelainMat}>
              <cylinderGeometry args={[0.065, 0.045, 0.09, 14]} />
            </mesh>
          </group>

          {/* Stacked antique leather tomes */}
          <mesh position={[0.64, 1.14, -0.24]} rotation={[0, 0.25, 0]} material={mats.bookRedMat} castShadow>
            <boxGeometry args={[0.38, 0.08, 0.28]} />
          </mesh>
          <mesh position={[0.62, 1.22, -0.22]} rotation={[0, -0.12, 0]} material={mats.bookBlueMat} castShadow>
            <boxGeometry args={[0.34, 0.07, 0.25]} />
          </mesh>
          <mesh position={[0.65, 1.29, -0.23]} rotation={[0, 0.08, 0]} material={mats.bookGreenMat} castShadow>
            <boxGeometry args={[0.3, 0.06, 0.22]} />
          </mesh>

          {/* Interactive Sculpted Brass Banker's Desk Lamp */}
          <group
            position={[0.26, 1.105, -0.04]}
            onClick={handleLampClick}
            onPointerOver={() => {
              document.body.style.cursor = 'pointer'
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto'
            }}
          >
            <mesh geometry={geos.lampBaseGeo} material={mats.brassMat} castShadow />
            <mesh position={[0, 0.58, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.lampShadeMat}>
              <cylinderGeometry args={[0.11, 0.11, 0.44, 16, 1, false, 0, Math.PI]} />
            </mesh>
            {lampOn && (
              <pointLight
                position={[0, 0.46, 0.12]}
                color="#ffd27a"
                intensity={11}
                distance={9}
                decay={1.9}
              />
            )}
          </group>
        </group>

        {/* ---- Iconic Sculpted Sunlit Wooden Library Chair (Right of Desk) ---- */}
        <group position={[1.82, 0, 0.05]} rotation={[0, -0.2, 0]}>
          <mesh position={[0, 0.62, 0]} material={mats.sunlitChairMat} castShadow receiveShadow>
            <boxGeometry args={[0.78, 0.08, 0.78]} />
          </mesh>
          {[-0.32, 0.32].map((cx) =>
            [-0.32, 0.32].map((cz) => (
              <mesh
                key={`cleg-${cx}-${cz}`}
                position={[cx, 0, cz]}
                geometry={geos.turnedLegGeo}
                material={mats.sunlitChairMat}
                castShadow
              />
            )),
          )}
          {/* Tall carved-back arched backrest glowing with golden sunset rim light */}
          <group position={[0.34, 1.24, 0]} rotation={[0, 0, -0.1]}>
            <mesh position={[0, 0, -0.34]} material={mats.sunlitChairMat} castShadow>
              <cylinderGeometry args={[0.042, 0.048, 1.26, 10]} />
            </mesh>
            <mesh position={[0, 0, 0.34]} material={mats.sunlitChairMat} castShadow>
              <cylinderGeometry args={[0.042, 0.048, 1.26, 10]} />
            </mesh>
            <mesh position={[0, 0.6, 0]} geometry={geos.crestGeo} material={mats.hotChairRimMat} />
            {[-0.18, -0.06, 0.06, 0.18].map((sz, si) => (
              <mesh key={`spindle-${si}`} position={[0, 0.04, sz]} material={mats.hotChairRimMat}>
                <cylinderGeometry args={[0.022, 0.022, 1.1, 8]} />
              </mesh>
            ))}
          </group>
        </group>
      </group>

      {/* ==================== FOREGROUND SILHOUETTED READING TABLES & BOOK STACKS ==================== */}
      <group position={[-3.35, 0, 2.05]}>
        <mesh position={[0, 1.02, 0]} material={mats.foregroundWoodMat} castShadow receiveShadow>
          <boxGeometry args={[2.65, 0.1, 1.38]} />
        </mesh>
        {[-1.12, 1.12].map((tx) =>
          [-0.54, 0.54].map((tz) => (
            <mesh
              key={`fleg-${tx}-${tz}`}
              position={[tx, 0, tz]}
              scale={[1.15, 1.56, 1.15]}
              geometry={geos.turnedLegGeo}
              material={mats.foregroundWoodMat}
              castShadow
            />
          )),
        )}
        {[0, 1, 2, 3, 4].map((k) => (
          <mesh
            key={`fstack1-${k}`}
            position={[0.62, 1.11 + k * 0.09, -0.14]}
            rotation={[0, k * 0.15, 0]}
            material={k % 2 === 0 ? mats.bookRedMat : mats.bookBlueMat}
            castShadow
          >
            <boxGeometry args={[0.48 - k * 0.02, 0.085, 0.34]} />
          </mesh>
        ))}
        {[0, 1, 2].map((k) => (
          <mesh
            key={`fstack2-${k}`}
            position={[-0.58, 1.11 + k * 0.09, 0.18]}
            rotation={[0, -k * 0.2, 0]}
            material={mats.bookGreenMat}
            castShadow
          >
            <boxGeometry args={[0.42, 0.085, 0.3]} />
          </mesh>
        ))}
      </group>

      {/* Foreground floor book stack */}
      <group position={[-0.85, 0, 3.85]}>
        {[0, 1, 2, 3].map((k) => (
          <mesh
            key={`flrstack-${k}`}
            position={[0, 0.05 + k * 0.095, 0]}
            rotation={[0, k * 0.18, 0]}
            material={k % 2 === 0 ? mats.foregroundWoodMat : mats.bookRedMat}
            castShadow
          >
            <boxGeometry args={[0.55 - k * 0.03, 0.09, 0.42]} />
          </mesh>
        ))}
      </group>

      {/* Antique Brass Celestial Armillary Globe */}
      <group position={[5.6, 0, 2.2]}>
        <mesh position={[0, 0.55, 0]} material={mats.deskWoodMat} castShadow>
          <cylinderGeometry args={[0.14, 0.38, 1.1, 14]} />
        </mesh>
        <group ref={globeRef} position={[0, 1.55, 0]}>
          <mesh material={mats.brassMat}>
            <torusGeometry args={[0.52, 0.032, 10, 28]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0.4, 0]} material={mats.brassMat}>
            <torusGeometry args={[0.46, 0.026, 10, 28]} />
          </mesh>
          <mesh rotation={[0.6, 0.8, 0.3]} material={mats.brassMat}>
            <torusGeometry args={[0.42, 0.022, 10, 28]} />
          </mesh>
          <mesh material={mats.brassMat}>
            <sphereGeometry args={[0.17, 16, 16]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}
