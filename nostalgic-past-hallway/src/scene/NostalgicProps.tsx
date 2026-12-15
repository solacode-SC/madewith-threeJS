import { useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { HALLWAY } from './palette'
import {
  createBulletinBoardTexture,
  createChildDrawingTexture,
  createNotebookPageTexture,
  createToyBlockFaceTexture,
  createWallClockTexture,
  createWallDoodleTexture,
} from './textures'

interface NostalgicPropsProps {
  breezeEnabled: boolean
  onStoryInteract: (label: string) => void
}

export function NostalgicProps({ breezeEnabled, onStoryInteract }: NostalgicPropsProps) {
  const crowRef = useRef<THREE.Group | null>(null)
  const wingRef = useRef<THREE.Mesh | null>(null)
  const drawing1Ref = useRef<THREE.Mesh | null>(null)
  const drawing2Ref = useRef<THREE.Mesh | null>(null)
  const [crowHopTimer, setCrowHopTimer] = useState(0)
  const crowHopRef = useRef(0)

  const textures = useMemo(
    () => ({
      drawing0: createChildDrawingTexture(0),
      drawing1: createChildDrawingTexture(1),
      doodle: createWallDoodleTexture(),
      notebook: createNotebookPageTexture(),
      clock: createWallClockTexture(),
      bulletin: createBulletinBoardTexture(),
      blockA: createToyBlockFaceTexture('#c84d57', 'A'),
      blockB: createToyBlockFaceTexture('#7ea95b', 'B'),
      blockC: createToyBlockFaceTexture('#e9d2b5', 'C'),
    }),
    [],
  )

  const blockMaterials = useMemo(
    () => [
      new THREE.MeshLambertMaterial({ map: textures.blockA }),
      new THREE.MeshLambertMaterial({ map: textures.blockB }),
      new THREE.MeshLambertMaterial({ map: textures.blockC }),
      new THREE.MeshLambertMaterial({ map: textures.blockC }),
      new THREE.MeshLambertMaterial({ map: textures.blockA }),
      new THREE.MeshLambertMaterial({ map: textures.blockB }),
    ],
    [textures],
  )

  const crowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#2b1320' }), [])
  const crowEyeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#f7d894' }), [])
  const twigMat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#614132' }), [])
  const leafMat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#9bc738' }), [])

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    const dt = Math.min(delta, 0.05)

    // Subtle crow breathing + interactive click hop/wing flutter
    if (crowRef.current) {
      if (crowHopRef.current > 0) {
        crowHopRef.current = Math.max(0, crowHopRef.current - dt * 1.8)
        const hop = Math.sin(crowHopRef.current * Math.PI * 2) * 0.12
        crowRef.current.position.y = 2.04 + Math.abs(hop)
        crowRef.current.rotation.z = Math.sin(crowHopRef.current * Math.PI * 4) * 0.14
        if (wingRef.current) {
          wingRef.current.rotation.x = Math.sin(crowHopRef.current * Math.PI * 6) * 0.55
        }
      } else {
        crowRef.current.position.y = 2.04 + Math.sin(t * 2.1) * 0.015
        crowRef.current.rotation.z = Math.sin(t * 1.1) * 0.03
        if (wingRef.current) wingRef.current.rotation.x = 0
      }
    }

    // Gentle paper drawing flutter on right wall
    const breeze = breezeEnabled ? 1 : 0.1
    if (drawing1Ref.current) {
      drawing1Ref.current.rotation.x = Math.sin(t * 2.3) * 0.035 * breeze
    }
    if (drawing2Ref.current) {
      drawing2Ref.current.rotation.x = Math.cos(t * 1.9 + 1.2) * 0.03 * breeze
    }
  })

  const handleCrowClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    crowHopRef.current = 1.0
    setCrowHopTimer((n) => n + 1)
    onStoryInteract('crow')
  }

  const handlePropClick = (name: string) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    onStoryInteract(name)
  }

  const hw = HALLWAY.halfWidth

  return (
    <group data-hop={crowHopTimer}>
      {/* ==================== PERCHED CROW NEAR LEFT DOOR ==================== */}
      <group
        ref={crowRef}
        position={[-hw + 0.12, 2.04, -3.55]}
        rotation={[0, Math.PI / 2, 0]}
        onClick={handleCrowClick}
      >
        {/* Small wooden perch ledge */}
        <mesh position={[0, -0.24, -0.05]} material={twigMat}>
          <boxGeometry args={[0.38, 0.04, 0.14]} />
        </mesh>
        {/* Crow body */}
        <mesh position={[0, 0, 0]} rotation={[0, 0, -0.35]} material={crowMat}>
          <boxGeometry args={[0.36, 0.22, 0.16]} />
        </mesh>
        {/* Wing */}
        <mesh ref={wingRef} position={[-0.03, 0.02, 0.08]} rotation={[0, 0, -0.25]} material={crowMat}>
          <boxGeometry args={[0.3, 0.14, 0.05]} />
        </mesh>
        {/* Head */}
        <mesh position={[0.19, 0.15, 0]} material={crowMat}>
          <boxGeometry args={[0.16, 0.15, 0.14]} />
        </mesh>
        {/* Beak */}
        <mesh position={[0.3, 0.15, 0]} rotation={[0, 0, -0.15]} material={crowMat}>
          <coneGeometry args={[0.045, 0.12, 4]} />
        </mesh>
        {/* Bright little pixel eye */}
        <mesh position={[0.22, 0.17, 0.072]} material={crowEyeMat}>
          <boxGeometry args={[0.025, 0.025, 0.01]} />
        </mesh>
        {/* Tail */}
        <mesh position={[-0.24, -0.1, 0]} rotation={[0, 0, -0.5]} material={crowMat}>
          <boxGeometry args={[0.22, 0.08, 0.12]} />
        </mesh>
        {/* Legs */}
        <mesh position={[-0.02, -0.16, 0.03]} material={crowMat}>
          <boxGeometry args={[0.025, 0.16, 0.025]} />
        </mesh>
        <mesh position={[0.05, -0.16, -0.03]} material={crowMat}>
          <boxGeometry args={[0.025, 0.16, 0.025]} />
        </mesh>
      </group>

      {/* ==================== UPPER-LEFT WALL CHALK DOODLES ==================== */}
      <mesh position={[-hw + 0.02, 3.3, 2.05]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.55, 1.35]} />
        <meshBasicMaterial map={textures.doodle} transparent opacity={0.75} depthWrite={false} />
      </mesh>

      {/* ==================== CHILDREN'S DRAWINGS ON RIGHT WALL ==================== */}
      <mesh
        ref={drawing1Ref}
        position={[hw - 0.03, 0.96, 1.85]}
        rotation={[0, -Math.PI / 2, 0.05]}
        onClick={handlePropClick('drawing')}
      >
        <planeGeometry args={[0.72, 0.9]} />
        <meshLambertMaterial map={textures.drawing0} side={THREE.DoubleSide} />
      </mesh>

      <mesh
        ref={drawing2Ref}
        position={[hw - 0.03, 0.98, -4.7]}
        rotation={[0, -Math.PI / 2, -0.04]}
        onClick={handlePropClick('drawing')}
      >
        <planeGeometry args={[0.62, 0.78]} />
        <meshLambertMaterial map={textures.drawing1} side={THREE.DoubleSide} />
      </mesh>

      {/* ==================== FLOOR TOY BLOCK & CRUMPLED NOTEBOOK PAGE ==================== */}
      <group position={[1.18, 0, 0.18]} onClick={handlePropClick('toy')}>
        {/* Wooden alphabet block */}
        <mesh position={[0, 0.145, 0]} rotation={[0, 0.42, 0]} material={blockMaterials}>
          <boxGeometry args={[0.29, 0.29, 0.29]} />
        </mesh>

        {/* Notebook sheet resting beside the block */}
        <mesh position={[0.42, 0.015, 0.12]} rotation={[-Math.PI / 2, 0, -0.48]}>
          <planeGeometry args={[0.46, 0.6]} />
          <meshLambertMaterial map={textures.notebook} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* ==================== SPROUTING VINE / SAPLING BY RIGHT PILLAR ==================== */}
      <group position={[hw - 0.26, 0, -3.9]}>
        <mesh position={[0, 0.72, 0]} rotation={[0, 0, 0.08]} material={twigMat}>
          <cylinderGeometry args={[0.028, 0.055, 1.48, 6]} />
        </mesh>
        <mesh position={[-0.14, 1.15, 0.05]} rotation={[0, 0, 0.55]} material={twigMat}>
          <cylinderGeometry args={[0.016, 0.026, 0.52, 5]} />
        </mesh>
        <mesh position={[0.1, 1.28, -0.08]} rotation={[0.2, 0, -0.45]} material={twigMat}>
          <cylinderGeometry args={[0.014, 0.022, 0.44, 5]} />
        </mesh>
        {/* Tiny sprouting lime leaves */}
        <mesh position={[-0.28, 1.38, 0.06]} rotation={[0.2, 0.3, 0.4]} material={leafMat}>
          <boxGeometry args={[0.14, 0.09, 0.02]} />
        </mesh>
        <mesh position={[0.22, 1.48, -0.1]} rotation={[-0.2, -0.4, -0.3]} material={leafMat}>
          <boxGeometry args={[0.12, 0.08, 0.02]} />
        </mesh>
        <mesh position={[-0.08, 1.54, 0.02]} rotation={[0.1, 0.1, 0.2]} material={leafMat}>
          <boxGeometry args={[0.13, 0.08, 0.02]} />
        </mesh>
      </group>

      {/* ==================== VINTAGE SCHOOL WALL CLOCK (FROZEN AT 4:45) ==================== */}
      <group
        position={[-hw + 0.06, 3.62, -4.65]}
        rotation={[0, Math.PI / 2, 0]}
        onClick={handlePropClick('clock')}
      >
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.32, 0.32, 0.08, 20]} />
          <meshLambertMaterial color="#3d1c2d" />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <circleGeometry args={[0.3, 20]} />
          <meshBasicMaterial map={textures.clock} transparent />
        </mesh>
      </group>

      {/* ==================== SCHOOL HALLWAY CORK BULLETIN BOARD ==================== */}
      <group
        position={[-hw + 0.06, 2.02, -7.8]}
        rotation={[0, Math.PI / 2, 0]}
        onClick={handlePropClick('bulletin')}
      >
        {/* Wooden outer frame */}
        <mesh>
          <boxGeometry args={[1.65, 1.12, 0.06]} />
          <meshLambertMaterial color="#462032" />
        </mesh>
        {/* Pinned notices cork face */}
        <mesh position={[0, 0, 0.036]}>
          <planeGeometry args={[1.52, 0.98]} />
          <meshLambertMaterial map={textures.bulletin} />
        </mesh>
      </group>

      {/* ==================== FOLDED PAPER AIRPLANE ON SUNLIT WINDOW SILL ==================== */}
      <group
        position={[hw - 0.05, 1.6, 0.85]}
        rotation={[0.04, -0.52, 0.03]}
        onClick={handlePropClick('airplane')}
      >
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.13, 0.36, 3]} />
          <meshLambertMaterial color="#f6e7d4" emissive="#ffe5b8" emissiveIntensity={0.2} />
        </mesh>
      </group>
    </group>
  )
}
