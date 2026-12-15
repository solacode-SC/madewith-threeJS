import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { HALLWAY, MOOD_THEMES, type MoodPresetId } from './palette'

const SKY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyMid;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uMountainFar;
  uniform vec3 uMountainNear;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p *= 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float h = clamp(vUv.y, 0.0, 1.0);
    vec3 col = mix(uSkyHorizon, uSkyMid, smoothstep(0.16, 0.56, h));
    col = mix(col, uSkyTop, smoothstep(0.52, 0.96, h));

    // Radiant low afternoon sun + atmospheric scattering bloom + soft crepuscular rays
    vec2 sunPos = vec2(0.45, 0.48);
    vec2 dSun = (vUv - sunPos) * vec2(2.7, 1.0);
    float sunDist = length(dSun);
    float sunDisc = 1.0 - smoothstep(0.055, 0.085, sunDist);
    float sunHalo = exp(-sunDist * 3.6) * 0.62 + exp(-sunDist * 10.5) * 0.55;
    float rayAngle = atan(dSun.y, dSun.x);
    float rays = (0.5 + 0.5 * sin(rayAngle * 14.0 + uTime * 0.12)) * exp(-sunDist * 2.4) * 0.14;
    col += uSunColor * (sunHalo + rays + sunDisc * 1.15);

    // Sculpted sunset cumulus clouds with lit golden undersides & warm rose tops
    vec2 cUv1 = vec2(vUv.x * 6.5 + uTime * 0.008, vUv.y * 3.2);
    float c1 = fbm(cUv1);
    float c1Under = fbm(cUv1 + vec2(0.0, -0.07));
    float cloudMask = smoothstep(0.47, 0.72, c1) * smoothstep(0.24, 0.44, h) * (1.0 - smoothstep(0.76, 0.96, h));
    float rimLight = clamp((c1Under - c1) * 2.8 + 0.55, 0.0, 1.0);
    vec3 cloudShadow = mix(uSkyTop * 0.95, uSkyMid, 0.55);
    vec3 cloudBright = mix(uSkyMid * 1.12, uSunColor, 0.78);
    vec3 cloudCol = mix(cloudShadow, cloudBright, rimLight);
    col = mix(col, cloudCol, cloudMask * 0.72);

    // Subtle high wispy cirrus streaks
    float cirrus = fbm(vec2(vUv.x * 14.0 + uTime * 0.015, vUv.y * 8.0));
    float cirrusMask = smoothstep(0.58, 0.82, cirrus) * smoothstep(0.62, 0.88, h);
    col = mix(col, uSunColor * 0.92, cirrusMask * 0.25);

    // Distant hazy twilight mountain ridges along the horizon
    float ridgeFar = 0.23 + 0.075 * sin(vUv.x * 11.0 + 0.4) + 0.035 * noise(vec2(vUv.x * 16.0, 1.3));
    float ridgeNear = 0.19 + 0.055 * cos(vUv.x * 16.0 - 1.1) + 0.028 * noise(vec2(vUv.x * 22.0, 4.7));
    if (h < ridgeFar) {
      float mist = smoothstep(ridgeFar - 0.08, ridgeFar, h);
      col = mix(uMountainFar, mix(uMountainFar, uSkyHorizon, 0.42), mist);
    }
    if (h < ridgeNear) {
      float mist = smoothstep(ridgeNear - 0.06, ridgeNear, h);
      col = mix(uMountainNear, mix(uMountainNear, uSkyMid, 0.28), mist);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`

const PETAL_VERT = /* glsl */ `
  uniform float uTime;
  attribute float aPhase;
  attribute float aSpeed;
  varying float vPhase;
  void main() {
    vPhase = aPhase;
    vec3 pos = position;
    float t = uTime * aSpeed + aPhase;
    // Gently drift downward & across the outside windows
    pos.y = mod(pos.y - t * 0.55 + 7.0, 8.5) - 0.5;
    pos.z += sin(t * 0.9) * 1.1 - mod(t * 0.4, 8.0) + 4.0;
    pos.x += cos(t * 1.2 + aPhase) * 0.45;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(24.0 / max(2.5, -mvPos.z), 2.0, 6.0);
  }
`

const PETAL_FRAG = /* glsl */ `
  varying float vPhase;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    if (length(p * vec2(1.0, 1.5)) > 0.48) discard;
    vec3 sakura = vec3(1.0, 0.84, 0.86);
    vec3 goldLeaf = vec3(0.98, 0.91, 0.58);
    vec3 col = mix(sakura, goldLeaf, step(0.5, fract(vPhase * 2.7)));
    gl_FragColor = vec4(col, 0.86);
  }
`

interface OutsideWorldProps {
  mood: MoodPresetId
  breezeEnabled: boolean
}

export function OutsideWorld({ mood, breezeEnabled }: OutsideWorldProps) {
  const theme = MOOD_THEMES[mood]
  const skyMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const petalMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const foliageGroupRef = useRef<THREE.Group | null>(null)
  const birdsRef = useRef<THREE.Group | null>(null)
  const flagRef = useRef<THREE.Mesh | null>(null)

  const skyUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSkyTop: { value: new THREE.Color('#7f496c') },
      uSkyMid: { value: new THREE.Color('#f0a285') },
      uSkyHorizon: { value: new THREE.Color('#fff5d4') },
      uSunColor: { value: new THREE.Color('#fffbe8') },
      uMountainFar: { value: new THREE.Color('#9d657c') },
      uMountainNear: { value: new THREE.Color('#7c4a62') },
    }),
    [],
  )

  useEffect(() => {
    if (!skyMatRef.current) return
    const u = skyMatRef.current.uniforms
    if (mood === 'sunset-rose') {
      u.uSkyTop.value.set('#7f496c')
      u.uSkyMid.value.set('#f2a586')
      u.uSkyHorizon.value.set('#fff5d6')
      u.uSunColor.value.set('#fffbe6')
      u.uMountainFar.value.set('#a3687e')
      u.uMountainNear.value.set('#7f4c64')
    } else if (mood === 'golden-hour') {
      u.uSkyTop.value.set('#965854')
      u.uSkyMid.value.set('#f8b468')
      u.uSkyHorizon.value.set('#fff8d0')
      u.uSunColor.value.set('#fff9d4')
      u.uMountainFar.value.set('#ab6e62')
      u.uMountainNear.value.set('#84504e')
    } else {
      u.uSkyTop.value.set('#4c2d54')
      u.uSkyMid.value.set('#be6f7e')
      u.uSkyHorizon.value.set('#ffe0c2')
      u.uSunColor.value.set('#ffead0')
      u.uMountainFar.value.set('#754869')
      u.uMountainNear.value.set('#563150')
    }
  }, [mood])

  // Drifting sunset sakura petals & leaves outside the windows
  const petalGeo = useMemo(() => {
    const count = 95
    const pos = new Float32Array(count * 3)
    const phase = new Float32Array(count)
    const speed = new Float32Array(count)
    let seed = 88421
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < count; i++) {
      pos[i * 3] = 4.2 + rand() * 9.5
      pos[i * 3 + 1] = rand() * 7.5
      pos[i * 3 + 2] = 6.0 - rand() * 64.0
      phase[i] = rand() * Math.PI * 2
      speed[i] = 0.55 + rand() * 0.6
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))
    return geo
  }, [])

  const petalUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])

  // Rich sculpted schoolyard trees (mix of lush sunlit green & warm sakura trees)
  const trees = useMemo(() => {
    const list: { x: number; z: number; h: number; r: number; primary: string; rim: string; sakura: boolean }[] = []
    for (let i = 0; i < 18; i++) {
      const z = 5.5 - i * 3.9 + Math.sin(i * 2.1) * 0.8
      const x = 8.8 + ((i * 29) % 8) * 0.95
      const h = 4.0 + ((i * 19) % 5) * 0.58
      const r = 1.55 + ((i * 13) % 4) * 0.34
      const sakura = i % 4 === 1
      list.push({
        x,
        z,
        h,
        r,
        sakura,
        primary: sakura ? '#e69ea8' : i % 2 === 0 ? '#79a840' : '#8ebf46',
        rim: sakura ? '#ffd2cf' : '#c5e35c',
      })
    }
    return list
  }, [])

  const poles = useMemo(() => [2, -12, -26, -40, -54], [])

  // Catenary power lines between utility poles
  const wireGeometries = useMemo(() => {
    const geos: THREE.TubeGeometry[] = []
    for (let i = 0; i < poles.length - 1; i++) {
      const z0 = poles[i]
      const z1 = poles[i + 1]
      for (const [xOff, yOff] of [
        [-0.55, 6.2],
        [0.55, 6.2],
        [0.0, 5.45],
      ]) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(17.6 + xOff, yOff, z0),
          new THREE.Vector3(17.6 + xOff, yOff - 0.58, (z0 + z1) * 0.5),
          new THREE.Vector3(17.6 + xOff, yOff, z1),
        )
        geos.push(new THREE.TubeGeometry(curve, 14, 0.022, 4, false))
      }
    }
    return geos
  }, [poles])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    if (skyMatRef.current) skyMatRef.current.uniforms.uTime.value += dt
    if (petalMatRef.current && breezeEnabled) petalMatRef.current.uniforms.uTime.value += dt
    if (foliageGroupRef.current && breezeEnabled) {
      foliageGroupRef.current.children.forEach((child, idx) => {
        child.rotation.z = Math.sin(t * 1.3 + idx * 0.85) * 0.024
      })
    }
    if (flagRef.current && breezeEnabled) {
      flagRef.current.rotation.y = Math.sin(t * 3.4) * 0.28
    }
    if (birdsRef.current) {
      birdsRef.current.children.forEach((bird, idx) => {
        const cycle = ((t * 1.9 + idx * 11) % 76) - 56
        bird.position.z = -cycle - 18
        bird.position.y = 4.9 + Math.sin(t * 1.5 + idx * 1.3) * 0.32 + (idx % 3) * 0.35
        bird.rotation.x = Math.sin(t * 7.2 + idx * 2.1) * 0.25
      })
    }
  })

  const hw = HALLWAY.halfWidth
  const centerZ = (HALLWAY.startZ + HALLWAY.endZ) * 0.5
  const length = HALLWAY.startZ - HALLWAY.endZ

  return (
    <group>
      {/* ==================== LUMINOUS SUNSET SKY & MOUNTAINS ==================== */}
      <mesh position={[38, 8.2, centerZ]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[140, 38]} />
        <shaderMaterial
          ref={skyMatRef}
          uniforms={skyUniforms}
          vertexShader={SKY_VERT}
          fragmentShader={SKY_FRAG}
          fog={false}
        />
      </mesh>

      {/* ==================== JAPANESE SCHOOLYARD COURTYARD ==================== */}
      {/* Warm sunlit athletic dirt/sand yard */}
      <mesh position={[19, -1.6, centerZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[36, 120]} />
        <meshLambertMaterial color="#b3886c" emissive="#6d483c" emissiveIntensity={0.22} />
      </mesh>
      {/* Grass lawn border along school wing */}
      <mesh position={[7.2, -1.56, centerZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8.5, 110]} />
        <meshLambertMaterial color="#7ea644" emissive="#5b782e" emissiveIntensity={0.18} />
      </mesh>
      {/* White chalk running track lanes */}
      {[12.6, 14.0, 15.4].map((tx, i) => (
        <mesh key={`track-${i}`} position={[tx, -1.55, centerZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.12, 82]} />
          <meshBasicMaterial color="#f5e3d0" transparent opacity={0.55} />
        </mesh>
      ))}
      {/* Manicured low hedge border */}
      <mesh position={[6.1, -1.05, centerZ]}>
        <boxGeometry args={[0.9, 1.05, length + 8]} />
        <meshLambertMaterial color="#587d35" />
      </mesh>

      {/* Exterior concrete balcony walkway & steel guardrail right outside windows */}
      <mesh position={[hw + 0.65, 1.32, centerZ]}>
        <boxGeometry args={[1.15, 0.16, length + 4]} />
        <meshLambertMaterial color="#b98084" />
      </mesh>
      <mesh position={[hw + 1.12, 2.02, centerZ]}>
        <boxGeometry args={[0.06, 0.06, length + 4]} />
        <meshLambertMaterial color="#572e3e" />
      </mesh>
      <mesh position={[hw + 1.12, 1.68, centerZ]}>
        <boxGeometry args={[0.04, 0.04, length + 4]} />
        <meshLambertMaterial color="#572e3e" />
      </mesh>
      {Array.from({ length: 22 }, (_, i) => (
        <mesh key={`bal-post-${i}`} position={[hw + 1.12, 1.68, 6 - i * 3.2]}>
          <boxGeometry args={[0.045, 0.72, 0.045]} />
          <meshLambertMaterial color="#572e3e" />
        </mesh>
      ))}

      {/* Schoolyard flagpole with gently fluttering pennant */}
      <group position={[13.8, -1.6, -6.5]}>
        <mesh position={[0, 4.5, 0]}>
          <cylinderGeometry args={[0.04, 0.07, 9.0, 6]} />
          <meshLambertMaterial color="#d8c0b4" />
        </mesh>
        <mesh ref={flagRef} position={[0, 8.2, -0.65]}>
          <planeGeometry args={[1.3, 0.72]} />
          <meshLambertMaterial color="#d95c63" emissive="#9e3942" emissiveIntensity={0.22} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Classic schoolyard basketball hoop */}
      <group position={[15.5, -1.6, -18.5]}>
        <mesh position={[0, 2.3, 0]}>
          <cylinderGeometry args={[0.08, 0.1, 4.6, 6]} />
          <meshLambertMaterial color="#684050" />
        </mesh>
        <mesh position={[-0.35, 4.1, 0]}>
          <boxGeometry args={[0.08, 1.15, 1.65]} />
          <meshLambertMaterial color="#f0dfd0" />
        </mesh>
        <mesh position={[-0.62, 3.82, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.26, 0.03, 6, 14]} />
          <meshBasicMaterial color="#d96548" />
        </mesh>
      </group>

      {/* ==================== SCULPTED SWAYING SCHOOLYARD TREES ==================== */}
      <group ref={foliageGroupRef}>
        {trees.map((tr, i) => (
          <group key={`tree-${i}`} position={[tr.x, -1.6, tr.z]}>
            {/* Main trunk + forked limbs */}
            <mesh position={[0, tr.h * 0.44, 0]}>
              <cylinderGeometry args={[0.15, 0.3, tr.h * 0.88, 6]} />
              <meshLambertMaterial color="#58343c" />
            </mesh>
            <mesh position={[-0.38, tr.h * 0.72, 0.2]} rotation={[0.2, 0, 0.45]}>
              <cylinderGeometry args={[0.07, 0.13, tr.h * 0.38, 5]} />
              <meshLambertMaterial color="#58343c" />
            </mesh>
            {/* Multi-tiered sunlit canopy puffs */}
            <mesh position={[0, tr.h, 0]}>
              <dodecahedronGeometry args={[tr.r, 1]} />
              <meshLambertMaterial color={tr.primary} emissive={tr.rim} emissiveIntensity={0.22} />
            </mesh>
            <mesh position={[-0.78, tr.h - 0.35, 0.55]}>
              <dodecahedronGeometry args={[tr.r * 0.72, 1]} />
              <meshLambertMaterial color={tr.rim} emissive={theme.sunColor} emissiveIntensity={0.24} />
            </mesh>
            <mesh position={[0.68, tr.h + 0.32, -0.5]}>
              <dodecahedronGeometry args={[tr.r * 0.68, 1]} />
              <meshLambertMaterial color={tr.primary} emissive={theme.beamColor} emissiveIntensity={0.18} />
            </mesh>
            <mesh position={[0.1, tr.h + 0.75, 0.25]}>
              <dodecahedronGeometry args={[tr.r * 0.58, 1]} />
              <meshLambertMaterial color={tr.rim} emissive={theme.sunColor} emissiveIntensity={0.3} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ==================== MULTI-STORY JAPANESE SCHOOL BUILDING ACROSS YARD ==================== */}
      <group position={[26.5, -1.6, -24]}>
        {/* Main 3-story stucco body */}
        <mesh position={[0, 4.6, 0]}>
          <boxGeometry args={[7.2, 9.2, 42]} />
          <meshLambertMaterial color="#cf979a" emissive="#8c5462" emissiveIntensity={0.22} />
        </mesh>
        {/* Horizontal concrete balcony floor slabs & parapet */}
        {[3.0, 6.0, 9.2].map((fy, idx) => (
          <mesh key={`slab-${idx}`} position={[-3.85, fy, 0]}>
            <boxGeometry args={[0.9, 0.26, 42.4]} />
            <meshLambertMaterial color="#a66f7a" />
          </mesh>
        ))}
        {/* Rooftop safety fence */}
        <mesh position={[-3.85, 9.85, 0]}>
          <boxGeometry args={[0.08, 0.95, 42.2]} />
          <meshBasicMaterial color="#6d3e50" wireframe />
        </mesh>
        {/* Rooftop stair penthouse & water tank */}
        <mesh position={[-0.5, 10.6, -8]}>
          <boxGeometry args={[4.4, 2.8, 7.2]} />
          <meshLambertMaterial color="#b87e86" />
        </mesh>
        <mesh position={[-1.4, 11.2, 7.5]}>
          <cylinderGeometry args={[1.05, 1.05, 2.2, 12]} />
          <meshLambertMaterial color="#ad7480" />
        </mesh>
        {/* Exterior schoolyard round clock mounted on facade */}
        <mesh position={[-3.68, 7.6, 13.5]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.95, 0.95, 0.2, 16]} />
          <meshBasicMaterial color="#fff3dc" />
        </mesh>
        {/* Warm sunlit classroom windows across 3 stories */}
        {[1.6, 4.6, 7.6].map((wy, fl) =>
          [-16, -11, -6, -1, 4, 9].map((wz, wi) => (
            <mesh
              key={`wing-win-${fl}-${wi}`}
              position={[-3.65, wy, wz]}
              rotation={[0, -Math.PI / 2, 0]}
            >
              <planeGeometry args={[3.4, 1.55]} />
              <meshBasicMaterial color={(fl + wi) % 3 === 0 ? '#fff2cc' : '#f2c49e'} />
            </mesh>
          )),
        )}
      </group>

      {/* ==================== JAPANESE UTILITY POLES, TRANSFORMERS & POWER LINES ==================== */}
      {poles.map((pz, i) => (
        <group key={`pole-${i}`} position={[17.6, 2.5, pz]}>
          <mesh>
            <cylinderGeometry args={[0.09, 0.14, 9.0, 6]} />
            <meshBasicMaterial color="#5c3345" />
          </mesh>
          {/* Upper & lower crossarms */}
          <mesh position={[0, 3.7, 0]}>
            <boxGeometry args={[1.4, 0.08, 0.08]} />
            <meshBasicMaterial color="#5c3345" />
          </mesh>
          <mesh position={[0, 2.95, 0]}>
            <boxGeometry args={[1.05, 0.07, 0.07]} />
            <meshBasicMaterial color="#5c3345" />
          </mesh>
          {/* Classic cylindrical pole transformer */}
          {i % 2 === 0 && (
            <mesh position={[-0.3, 2.35, 0]}>
              <cylinderGeometry args={[0.2, 0.2, 0.62, 8]} />
              <meshBasicMaterial color="#4a2638" />
            </mesh>
          )}
        </group>
      ))}
      {wireGeometries.map((geo, i) => (
        <mesh key={`wire-${i}`} geometry={geo}>
          <meshBasicMaterial color="#673a4d" />
        </mesh>
      ))}

      {/* ==================== DRIFTING SUNLIT PETALS & EVENING BIRDS ==================== */}
      <points geometry={petalGeo} frustumCulled={false}>
        <shaderMaterial
          ref={petalMatRef}
          uniforms={petalUniforms}
          vertexShader={PETAL_VERT}
          fragmentShader={PETAL_FRAG}
          transparent
          depthWrite={false}
        />
      </points>

      <group ref={birdsRef}>
        {[0, 1, 2, 3, 4, 5].map((b) => (
          <group key={`sky-bird-${b}`} position={[21 + (b % 3) * 1.8, 4.9, -8 - b * 7]}>
            <mesh rotation={[0, 0, 0.38]} position={[0, 0, 0.16]}>
              <boxGeometry args={[0.05, 0.03, 0.34]} />
              <meshBasicMaterial color="#54273c" />
            </mesh>
            <mesh rotation={[0, 0, -0.38]} position={[0, 0, -0.16]}>
              <boxGeometry args={[0.05, 0.03, 0.34]} />
              <meshBasicMaterial color="#54273c" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}
