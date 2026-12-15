import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { HALL, MOOD_THEMES, type MoodPresetId } from './palette'
import { createMahoganyPBR } from './pbrTextures'

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface ShelfBay {
  cx: number
  cz: number
  rotY: number
  width: number
  tiers: number
  startY: number
  sunProximity: number // 0..1 how strongly sunset hits this bay
}

interface BookshelvesAndBooksProps {
  mood: MoodPresetId
}

export function BookshelvesAndBooks({ mood }: BookshelvesAndBooksProps) {
  const theme = MOOD_THEMES[mood]
  const booksRef = useRef<THREE.InstancedMesh | null>(null)
  const leavesRef = useRef<THREE.InstancedMesh | null>(null)

  // Define towering bookcase bays wrapping all 4 walls of the grand cathedral library
  const bays = useMemo<ShelfBay[]>(() => {
    const hw = HALL.halfWidth
    const hd = HALL.halfDepth
    return [
      // North wall flanking the soaring Gothic window (left & right!)
      { cx: -6.9, cz: -hd + 0.52, rotY: 0, width: 4.8, tiers: 14, startY: 0.45, sunProximity: 0.85 },
      { cx: 3.1, cz: -hd + 0.52, rotY: 0, width: 3.6, tiers: 14, startY: 0.45, sunProximity: 1.0 },
      { cx: 7.2, cz: -hd + 0.52, rotY: 0, width: 3.8, tiers: 14, startY: 0.45, sunProximity: 0.7 },

      // West wall (lower + upper mezzanine tiers)
      { cx: -hw + 0.52, cz: -6.2, rotY: Math.PI / 2, width: 5.2, tiers: 6, startY: 0.45, sunProximity: 0.55 },
      { cx: -hw + 0.52, cz: 0.0, rotY: Math.PI / 2, width: 5.8, tiers: 6, startY: 0.45, sunProximity: 0.3 },
      { cx: -hw + 0.52, cz: 6.0, rotY: Math.PI / 2, width: 5.0, tiers: 6, startY: 0.45, sunProximity: 0.12 },
      { cx: -hw + 0.52, cz: -6.2, rotY: Math.PI / 2, width: 5.2, tiers: 7, startY: 7.2, sunProximity: 0.6 },
      { cx: -hw + 0.52, cz: 0.0, rotY: Math.PI / 2, width: 5.8, tiers: 7, startY: 7.2, sunProximity: 0.32 },
      { cx: -hw + 0.52, cz: 6.0, rotY: Math.PI / 2, width: 5.0, tiers: 7, startY: 7.2, sunProximity: 0.14 },

      // East wall (catches direct golden sunset light from the window!)
      { cx: hw - 0.52, cz: -6.2, rotY: -Math.PI / 2, width: 5.2, tiers: 6, startY: 0.45, sunProximity: 0.85 },
      { cx: hw - 0.52, cz: 0.0, rotY: -Math.PI / 2, width: 5.8, tiers: 6, startY: 0.45, sunProximity: 0.62 },
      { cx: hw - 0.52, cz: 6.0, rotY: -Math.PI / 2, width: 5.0, tiers: 6, startY: 0.45, sunProximity: 0.28 },
      { cx: hw - 0.52, cz: -6.2, rotY: -Math.PI / 2, width: 5.2, tiers: 7, startY: 7.2, sunProximity: 0.78 },
      { cx: hw - 0.52, cz: 0.0, rotY: -Math.PI / 2, width: 5.8, tiers: 7, startY: 7.2, sunProximity: 0.52 },
      { cx: hw - 0.52, cz: 6.0, rotY: -Math.PI / 2, width: 5.0, tiers: 7, startY: 7.2, sunProximity: 0.25 },

      // South wall flanking the grand arched entrance doors
      { cx: -5.6, cz: hd - 0.52, rotY: Math.PI, width: 4.8, tiers: 6, startY: 0.45, sunProximity: 0.16 },
      { cx: 5.6, cz: hd - 0.52, rotY: Math.PI, width: 4.8, tiers: 6, startY: 0.45, sunProximity: 0.2 },
    ]
  }, [])

  // Precompute 3,000+ instanced books across all shelf bays
  const bookInstances = useMemo(() => {
    const rand = mulberry32(20261215)
    const list: {
      x: number
      y: number
      z: number
      rotY: number
      tilt: number
      w: number
      h: number
      d: number
      colIdx: number
      sunBoost: number
    }[] = []

    const tierSpacing = 0.96
    for (const bay of bays) {
      const cosR = Math.cos(bay.rotY)
      const sinR = Math.sin(bay.rotY)

      for (let t = 0; t < bay.tiers; t++) {
        const shelfY = bay.startY + t * tierSpacing
        let cursor = -bay.width * 0.46
        const maxCursor = bay.width * 0.46

        while (cursor < maxCursor - 0.14) {
          // Occasional organic gap on shelves
          if (rand() < 0.08) {
            cursor += 0.18 + rand() * 0.26
            continue
          }
          const bw = 0.09 + rand() * 0.11
          const bh = 0.44 + rand() * 0.34
          const bd = 0.32 + rand() * 0.16
          const localX = cursor + bw * 0.5
          const localZ = 0.08 + (rand() - 0.5) * 0.06
          const tilt = rand() < 0.12 ? (rand() - 0.5) * 0.28 : 0

          const wx = bay.cx + localX * cosR + localZ * sinR
          const wz = bay.cz - localX * sinR + localZ * cosR

          list.push({
            x: wx,
            y: shelfY + bh * 0.5 + 0.04,
            z: wz,
            rotY: bay.rotY,
            tilt,
            w: bw,
            h: bh,
            d: bd,
            colIdx: Math.floor(rand() * 7),
            sunBoost: bay.sunProximity * (0.55 + rand() * 0.45),
          })

          cursor += bw + 0.018
        }
      }
    }
    return list
  }, [bays])

  // Creeping sunlit ivy leaf clusters cascading across the upper bookshelves flanking the window
  const ivyClusters = useMemo(() => {
    const rand = mulberry32(99113)
    const list: { x: number; y: number; z: number; s: number; warm: number }[] = []
    const hd = HALL.halfDepth
    // Dense trailing vine clusters along right-of-window shelves & left-of-window cornice
    const anchors: [number, number, number, number][] = [
      [1.7, 9.6, -hd + 0.85, 1.8],
      [2.8, 8.2, -hd + 0.88, 2.2],
      [4.2, 6.9, -hd + 0.9, 1.7],
      [1.3, 12.2, -hd + 0.86, 1.5],
      [-4.3, 10.6, -hd + 0.86, 1.7],
      [-5.6, 8.4, -hd + 0.88, 1.9],
      [7.8, 9.2, -hd + 0.88, 2.0],
      [8.6, 8.8, -5.8, 2.2],
    ]
    for (const [ax, ay, az, spread] of anchors) {
      for (let i = 0; i < 65; i++) {
        list.push({
          x: ax + (rand() - 0.5) * spread * 1.9,
          y: ay + (rand() - 0.5) * spread * 1.4,
          z: az + (rand() - 0.5) * 0.35,
          s: 0.14 + rand() * 0.22,
          warm: rand(),
        })
      }
    }
    return list
  }, [])

  const bookGeo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const leafGeo = useMemo(() => new THREE.DodecahedronGeometry(0.65, 0), [])

  const woodPBR = useMemo(() => createMahoganyPBR(2, 2), [])

  const shelfWoodMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: woodPBR.map,
        bumpMap: woodPBR.bumpMap,
        bumpScale: 0.035,
        color: new THREE.Color('#ffffff').lerp(new THREE.Color(theme.shadowWood), 0.35),
        roughness: 0.52,
        metalness: 0.08,
      }),
    [woodPBR, theme],
  )
  const bookMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.62,
        metalness: 0.08,
      }),
    [],
  )
  const leafMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: new THREE.Color(theme.rimGold),
        emissiveIntensity: 0.28,
        roughness: 0.65,
      }),
    [theme],
  )

  useEffect(() => {
    const dummy = new THREE.Object3D()
    const col = new THREE.Color()
    const rimCol = new THREE.Color(theme.rimGold)

    const bookPalette = [
      new THREE.Color('#6b3346'), // antique crimson-plum
      new THREE.Color('#3e466e'), // deep twilight indigo
      new THREE.Color('#4a5c49'), // faded emerald green
      new THREE.Color('#8c5a3c'), // warm leather sienna
      new THREE.Color('#5a3d5c'), // muted violet
      new THREE.Color('#a67b4b'), // ochre gold spine
      new THREE.Color('#c2a582'), // parchment cream
    ]

    if (booksRef.current) {
      bookInstances.forEach((b, i) => {
        dummy.position.set(b.x, b.y, b.z)
        dummy.rotation.set(0, b.rotY, b.tilt)
        dummy.scale.set(b.w, b.h, b.d)
        dummy.updateMatrix()
        booksRef.current!.setMatrixAt(i, dummy.matrix)

        col.copy(bookPalette[b.colIdx])
        // Books near the sunlit window catch warm molten amber rim light!
        if (b.sunBoost > 0.35) {
          col.lerp(rimCol, (b.sunBoost - 0.35) * 0.58)
        }
        booksRef.current!.setColorAt(i, col)
      })
      booksRef.current.instanceMatrix.needsUpdate = true
      if (booksRef.current.instanceColor) booksRef.current.instanceColor.needsUpdate = true
    }

    if (leavesRef.current) {
      const darkLeaf = new THREE.Color('#4d3e3f')
      const litLeaf = new THREE.Color(theme.foliageLit)
      ivyClusters.forEach((lf, i) => {
        dummy.position.set(lf.x, lf.y, lf.z)
        dummy.rotation.set(lf.warm * 3.1, lf.warm * 2.2, 0)
        dummy.scale.set(lf.s, lf.s * 0.85, lf.s * 0.7)
        dummy.updateMatrix()
        leavesRef.current!.setMatrixAt(i, dummy.matrix)

        col.copy(darkLeaf).lerp(litLeaf, lf.warm * 0.78)
        leavesRef.current!.setColorAt(i, col)
      })
      leavesRef.current.instanceMatrix.needsUpdate = true
      if (leavesRef.current.instanceColor) leavesRef.current.instanceColor.needsUpdate = true
    }
  }, [bookInstances, ivyClusters, theme])

  const tierSpacing = 0.96

  return (
    <group>
      {/* Towering wooden bookcase frames & horizontal shelves */}
      {bays.map((bay, bi) => {
        const totalH = bay.tiers * tierSpacing + 0.35
        return (
          <group
            key={`shelf-bay-${bi}`}
            position={[bay.cx, bay.startY, bay.cz]}
            rotation={[0, bay.rotY, 0]}
          >
            {/* Left & right vertical bookcase cheeks */}
            <mesh position={[-bay.width * 0.5, totalH * 0.5, 0]} material={shelfWoodMat}>
              <boxGeometry args={[0.18, totalH, 0.76]} />
            </mesh>
            <mesh position={[bay.width * 0.5, totalH * 0.5, 0]} material={shelfWoodMat}>
              <boxGeometry args={[0.18, totalH, 0.76]} />
            </mesh>
            {/* Center divider */}
            <mesh position={[0, totalH * 0.5, -0.04]} material={shelfWoodMat}>
              <boxGeometry args={[0.12, totalH, 0.68]} />
            </mesh>
            {/* Molded crown cornice at top */}
            <mesh position={[0, totalH + 0.1, 0.08]} material={shelfWoodMat}>
              <boxGeometry args={[bay.width + 0.32, 0.24, 0.96]} />
            </mesh>
            {/* Horizontal shelf planks */}
            {Array.from({ length: bay.tiers }, (_, t) => (
              <mesh key={`plank-${t}`} position={[0, t * tierSpacing, 0]} material={shelfWoodMat}>
                <boxGeometry args={[bay.width, 0.08, 0.72]} />
              </mesh>
            ))}
          </group>
        )
      })}

      {/* Rolling wooden library ladders leaning against North & East shelves */}
      {[
        { pos: [2.35, 0, -HALL.halfDepth + 1.25] as [number, number, number], rotY: 0 },
        { pos: [HALL.halfWidth - 1.25, 0, -1.8] as [number, number, number], rotY: -Math.PI / 2 },
      ].map((lad, li) => (
        <group key={`ladder-${li}`} position={lad.pos} rotation={[0, lad.rotY, 0]}>
          <group rotation={[-0.14, 0, 0]}>
            <mesh position={[-0.28, 3.2, 0]} material={shelfWoodMat}>
              <boxGeometry args={[0.07, 6.4, 0.09]} />
            </mesh>
            <mesh position={[0.28, 3.2, 0]} material={shelfWoodMat}>
              <boxGeometry args={[0.07, 6.4, 0.09]} />
            </mesh>
            {Array.from({ length: 14 }, (_, r) => (
              <mesh key={`rung-${r}`} position={[0, 0.45 + r * 0.43, 0]} material={shelfWoodMat}>
                <boxGeometry args={[0.56, 0.05, 0.07]} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* 3,000+ Instanced Books */}
      <instancedMesh
        ref={booksRef}
        args={[bookGeo, bookMat, bookInstances.length]}
        frustumCulled={false}
      />

      {/* Sunlit Creeping Ivy Foliage Clusters on Upper Shelves */}
      <instancedMesh
        ref={leavesRef}
        args={[leafGeo, leafMat, ivyClusters.length]}
        frustumCulled={false}
      />
    </group>
  )
}
