import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CELESTIAL_LAYOUT, REEF_LAYOUT } from './palette'

/**
 * Deterministic sculpted seabed heightfield. It sits well below every floating
 * object (see REEF_LAYOUT) so the reef and the sky world never mix.
 */
function getGroundHeight(x: number, z: number): number {
  const [ox, , oz] = CELESTIAL_LAYOUT.oceanPlanet.center
  const distToOcean = Math.hypot(x - ox, z - oz)

  // Gentle low rolling reef floor (small amplitude keeps it flat and low)
  const rolling =
    Math.sin(x * 0.16) * Math.cos(z * 0.15) * 0.55 +
    Math.sin(x * 0.34 + z * 0.28) * 0.22 +
    Math.cos(x * 0.08 - z * 0.11) * 0.3

  // Soft glowing lagoon dip under the Deep-Ocean Sphere
  const basinDip = (1.0 - THREE.MathUtils.smoothstep(distToOcean, 2.5, 8.2)) * 1.2

  return REEF_LAYOUT.groundBaseY + rolling - basinDip
}

const GROUND_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormal;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const GROUND_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uOceanCenter;

  varying vec3 vWorldPos;
  varying vec3 vNormal;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 lightDir = normalize(vec3(0.35, 0.92, 0.45));
    float ndl = dot(n, lightDir) * 0.5 + 0.5;

    // Rich cosmic reef terrain palette: midnight plum rock, emerald moss ledges, burgundy coral crust
    vec3 deepAbyss  = vec3(0.11, 0.08, 0.24);
    vec3 reefPlum   = vec3(0.22, 0.13, 0.36);
    vec3 mossTeal   = vec3(0.11, 0.31, 0.26);
    vec3 coralCrust = vec3(0.38, 0.15, 0.28);

    float n1 = noise(vWorldPos.xz * 0.22);
    float n2 = noise(vWorldPos.xz * 0.55 + vec2(4.2, -3.1));

    // Blend emerald moss on flatter elevated ledges and plum/burgundy on ridges
    float flatMask = smoothstep(0.55, 0.92, n.y);
    float elevMask = smoothstep(-11.8, -9.2, vWorldPos.y);

    vec3 col = mix(deepAbyss, reefPlum, smoothstep(0.15, 0.78, elevMask));
    col = mix(col, mossTeal, flatMask * smoothstep(0.32, 0.72, n1) * 0.78);
    col = mix(col, coralCrust, smoothstep(0.58, 0.86, n2) * elevMask * 0.55);

    // Animated underwater cosmic caustic shimmer veins across the seabed
    float c1 = sin(vWorldPos.x * 0.95 + uTime * 1.4 + n1 * 3.0);
    float c2 = cos(vWorldPos.z * 0.85 - uTime * 1.15 + n2 * 3.0);
    float caustic = pow(clamp((c1 * c2) * 0.5 + 0.5, 0.0, 1.0), 4.0);
    col += vec3(0.24, 0.62, 0.72) * caustic * 0.36 * flatMask;

    // Soft bioluminescent teal glow inside the sunken lagoon directly beneath the Deep-Ocean Planet
    float distOcean = length(vWorldPos.xz - uOceanCenter.xz);
    float lagoonGlow = exp(-pow(distOcean / 6.2, 2.0));
    col += vec3(0.14, 0.45, 0.58) * lagoonGlow * (0.45 + 0.35 * caustic);

    // Crisp painterly lighting
    col *= 0.68 + 0.46 * smoothstep(0.15, 0.9, ndl);

    // Soft atmospheric fade into the lavender cosmic horizon so there is never a hard edge
    float radial = length(vWorldPos.xz);
    float horizonFade = smoothstep(23.0, 35.0, radial);
    vec3 mistCol = vec3(0.46, 0.29, 0.72);
    col = mix(col, mistCol, horizonFade);

    gl_FragColor = vec4(col, 1.0);
  }
`

const REEF_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uCurrentEnabled;

  varying vec3 vNormal;
  varying float vHeight;
  varying float vColorVar;

  void main() {
    vec3 pos = position;
    float h = clamp(pos.y / 2.6, 0.0, 1.0);
    vHeight = h;

    vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    float phase = instOrigin.x * 0.55 + instOrigin.z * 0.45;
    vColorVar = fract(sin(dot(instOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);

    // Lively underwater documentary kelp sway
    float swayAmp = uCurrentEnabled * h * h;
    pos.x += sin(uTime * 2.15 + phase + h * 2.4) * 0.42 * swayAmp;
    pos.z += cos(uTime * 1.75 + phase * 1.3 + h * 1.9) * 0.28 * swayAmp;

    vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const REEF_FRAG = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uMidColor;
  uniform vec3 uTipColor;

  varying vec3 vNormal;
  varying float vHeight;
  varying float vColorVar;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 lightDir = normalize(vec3(0.3, 0.9, 0.5));
    float ndl = dot(n, lightDir) * 0.5 + 0.5;

    vec3 col = mix(uBaseColor, uMidColor, smoothstep(0.1, 0.65, vHeight));
    col = mix(col, uTipColor, smoothstep(0.55, 0.98, vHeight) * (0.65 + 0.35 * vColorVar));
    col *= 0.72 + 0.42 * ndl;

    gl_FragColor = vec4(col, 1.0);
  }
`

const ANEMONE_VERT = /* glsl */ `
  uniform float uTime;
  varying float vPulse;
  varying float vColorSeed;
  varying vec3 vNormal;

  void main() {
    vec3 instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
    float seed = fract(sin(dot(instOrigin.xz, vec2(41.2, 93.7))) * 15432.1);
    vColorSeed = seed;
    vPulse = 0.65 + 0.35 * sin(uTime * (2.2 + seed * 2.0) + seed * 20.0);

    vec3 pos = position;
    float h = clamp(pos.y / 0.9, 0.0, 1.0);
    pos.x += sin(uTime * 2.0 + seed * 15.0) * 0.1 * h;
    pos.z += cos(uTime * 1.8 + seed * 12.0) * 0.1 * h;

    vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const ANEMONE_FRAG = /* glsl */ `
  varying float vPulse;
  varying float vColorSeed;
  varying vec3 vNormal;

  void main() {
    vec3 cCyan = vec3(0.52, 0.96, 1.0);
    vec3 cGold = vec3(1.0, 0.92, 0.55);
    vec3 cPink = vec3(0.98, 0.58, 0.90);

    vec3 glow = vColorSeed < 0.38 ? cCyan : (vColorSeed < 0.72 ? cGold : cPink);
    float top = smoothstep(-0.2, 0.85, vNormal.y);
    vec3 col = mix(glow * 0.55, glow * 1.18, top) * vPulse;
    gl_FragColor = vec4(col, 1.0);
  }
`

function buildGroundGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(72, 72, 96, 96)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setY(i, getGroundHeight(x, z))
  }
  geo.computeVertexNormals()
  return geo
}

function buildKelpGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-0.18, 0)
  shape.bezierCurveTo(-0.34, 0.65, -0.12, 1.35, -0.28, 2.05)
  shape.bezierCurveTo(-0.22, 2.55, -0.06, 2.88, 0.04, 2.95)
  shape.bezierCurveTo(0.24, 2.75, 0.32, 2.15, 0.16, 1.55)
  shape.bezierCurveTo(0.34, 0.92, 0.26, 0.35, 0.18, 0)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 1,
    curveSegments: 10,
  })
  geo.translate(0, 0, -0.04)
  geo.computeVertexNormals()
  return geo
}

function buildCoralGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(-0.16, 0)
  shape.lineTo(-0.2, 0.55)
  shape.lineTo(-0.68, 0.95)
  shape.lineTo(-0.78, 1.38)
  shape.lineTo(-0.6, 1.44)
  shape.lineTo(-0.48, 1.1)
  shape.lineTo(-0.22, 0.88)
  shape.lineTo(-0.52, 1.68)
  shape.lineTo(-0.38, 2.12)
  shape.lineTo(-0.2, 2.06)
  shape.lineTo(-0.26, 1.62)
  shape.lineTo(-0.08, 1.35)
  shape.lineTo(-0.06, 2.38)
  shape.lineTo(0.12, 2.42)
  shape.lineTo(0.14, 1.45)
  shape.lineTo(0.45, 1.98)
  shape.lineTo(0.62, 1.88)
  shape.lineTo(0.32, 1.28)
  shape.lineTo(0.75, 1.15)
  shape.lineTo(0.84, 0.95)
  shape.lineTo(0.36, 0.72)
  shape.lineTo(0.22, 0.45)
  shape.lineTo(0.18, 0)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 1,
  })
  geo.translate(0, 0, -0.07)
  geo.computeVertexNormals()
  return geo
}

function buildReefRockGeometry(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(1.15, 1)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    // Flatten underside & sculpt organic terraced rock silhouette
    const scaleY = y < 0 ? 0.55 : 0.78
    const bump = 1.0 + Math.sin(x * 2.5 + z * 2.1) * 0.16
    pos.setXYZ(i, x * bump, y * scaleY * bump + 0.35, z * bump)
  }
  geo.computeVertexNormals()
  return geo
}

function buildAnemoneGeometry(): THREE.BufferGeometry {
  // Sculpted glowing sea-mushroom / star-polyp bulb anchored at y = 0
  const geo = new THREE.SphereGeometry(0.38, 10, 8)
  geo.scale(1.0, 0.72, 1.0)
  geo.translate(0, 0.36, 0)
  geo.computeVertexNormals()
  return geo
}

function seededRandom(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

interface CosmicReefProps {
  currentEnabled: boolean
}

export function CosmicReef({ currentEnabled }: CosmicReefProps) {
  const kelpRef = useRef<THREE.InstancedMesh | null>(null)
  const coralRef = useRef<THREE.InstancedMesh | null>(null)
  const rockRef = useRef<THREE.InstancedMesh | null>(null)
  const anemoneRef = useRef<THREE.InstancedMesh | null>(null)

  const groundGeo = useMemo(() => buildGroundGeometry(), [])
  const kelpGeo = useMemo(() => buildKelpGeometry(), [])
  const coralGeo = useMemo(() => buildCoralGeometry(), [])
  const rockGeo = useMemo(() => buildReefRockGeometry(), [])
  const anemoneGeo = useMemo(() => buildAnemoneGeometry(), [])

  const groundMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOceanCenter: {
            value: new THREE.Vector3(...CELESTIAL_LAYOUT.oceanPlanet.center),
          },
        },
        vertexShader: GROUND_VERT,
        fragmentShader: GROUND_FRAG,
      }),
    [],
  )

  const kelpMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCurrentEnabled: { value: 1 },
          uBaseColor: { value: new THREE.Color('#133026') },
          uMidColor: { value: new THREE.Color('#21573d') },
          uTipColor: { value: new THREE.Color('#3b8457') },
        },
        vertexShader: REEF_VERT,
        fragmentShader: REEF_FRAG,
      }),
    [],
  )

  const coralMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCurrentEnabled: { value: 0.28 },
          uBaseColor: { value: new THREE.Color('#3a152a') },
          uMidColor: { value: new THREE.Color('#6a2943') },
          uTipColor: { value: new THREE.Color('#9c445d') },
        },
        vertexShader: REEF_VERT,
        fragmentShader: REEF_FRAG,
      }),
    [],
  )

  const rockMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uCurrentEnabled: { value: 0.0 },
          uBaseColor: { value: new THREE.Color('#1e1134') },
          uMidColor: { value: new THREE.Color('#342054') },
          uTipColor: { value: new THREE.Color('#235444') },
        },
        vertexShader: REEF_VERT,
        fragmentShader: REEF_FRAG,
      }),
    [],
  )

  const anemoneMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
        },
        vertexShader: ANEMONE_VERT,
        fragmentShader: ANEMONE_FRAG,
      }),
    [],
  )

  const kelpCount = 210
  const coralCount = 140
  const rockCount = 72
  const anemoneCount = 64

  useEffect(() => {
    const rng = seededRandom(7711)
    const dummy = new THREE.Object3D()
    const ceiling = REEF_LAYOUT.reefCeilingY

    // Keep-out zones: no reef directly beneath the low-hanging planets
    const keepOut = [
      {
        x: CELESTIAL_LAYOUT.oceanPlanet.center[0],
        z: CELESTIAL_LAYOUT.oceanPlanet.center[2],
        r: CELESTIAL_LAYOUT.oceanPlanet.ringOuterRadius + 1.6,
      },
      {
        x: CELESTIAL_LAYOUT.lowerCoralPlanet.center[0],
        z: CELESTIAL_LAYOUT.lowerCoralPlanet.center[2],
        r: CELESTIAL_LAYOUT.lowerCoralPlanet.ringOuterRadius + 1.4,
      },
    ]
    const isBlocked = (x: number, z: number) =>
      keepOut.some((k) => Math.hypot(x - k.x, z - k.z) < k.r)

    // Pick a grounded (x, y, z) on the seabed outside every keep-out zone
    const sampleGroundedPos = (isForeground: boolean, frac: number) => {
      let x = 0
      let z = 0
      for (let attempt = 0; attempt < 12; attempt++) {
        if (isForeground) {
          x = THREE.MathUtils.lerp(-16.5, 16.5, frac) + (rng() - 0.5) * 1.2
          z = 9.0 + (rng() - 0.5) * 5.0
        } else {
          const angle = rng() * Math.PI * 2
          const radius = 9.0 + rng() * 15.0
          x = Math.cos(angle) * radius
          z = Math.sin(angle) * radius
        }
        if (!isBlocked(x, z)) break
      }
      return { x, y: getGroundHeight(x, z), z }
    }

    // Largest vertical scale that keeps an object's tip under the reef ceiling
    const capScale = (baseY: number, height: number, desired: number) =>
      Math.max(0.25, Math.min(desired, (ceiling - baseY) / height))

    if (rockRef.current) {
      for (let i = 0; i < rockCount; i++) {
        const { x, y, z } = sampleGroundedPos(i < 24, i / 23)
        const baseY = y - 0.35
        const sx = 0.85 + rng() * 1.45
        const sz = 0.85 + rng() * 1.45
        const sy = capScale(baseY, 1.45, 0.65 + rng() * 0.95)
        dummy.position.set(x, baseY, z)
        dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25)
        dummy.scale.set(sx, sy, sz)
        dummy.updateMatrix()
        rockRef.current.setMatrixAt(i, dummy.matrix)
      }
      rockRef.current.instanceMatrix.needsUpdate = true
    }

    if (kelpRef.current) {
      for (let i = 0; i < kelpCount; i++) {
        const { x, y, z } = sampleGroundedPos(i < 64, i / 63)
        const baseY = y - 0.2
        const s = 0.75 + rng() * 0.75
        // Kelp blade is ~2.95 tall plus a little sway headroom
        const sy = capScale(baseY, 3.15, s * (0.9 + rng() * 0.4))
        dummy.position.set(x, baseY, z)
        dummy.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.14)
        dummy.scale.set(s * (0.85 + rng() * 0.35), sy, s)
        dummy.updateMatrix()
        kelpRef.current.setMatrixAt(i, dummy.matrix)
      }
      kelpRef.current.instanceMatrix.needsUpdate = true
    }

    if (coralRef.current) {
      for (let i = 0; i < coralCount; i++) {
        const { x, y, z } = sampleGroundedPos(i < 48, i / 47)
        const baseY = y - 0.18
        const s = 0.72 + rng() * 0.8
        const sy = capScale(baseY, 2.5, s * (0.85 + rng() * 0.35))
        dummy.position.set(x, baseY, z)
        dummy.rotation.set((rng() - 0.5) * 0.12, rng() * Math.PI * 2, (rng() - 0.5) * 0.16)
        dummy.scale.set(s, sy, s)
        dummy.updateMatrix()
        coralRef.current.setMatrixAt(i, dummy.matrix)
      }
      coralRef.current.instanceMatrix.needsUpdate = true
    }

    if (anemoneRef.current) {
      for (let i = 0; i < anemoneCount; i++) {
        const { x, y, z } = sampleGroundedPos(i < 20, i / 19)
        dummy.position.set(x, y - 0.05, z)
        dummy.rotation.set(0, rng() * Math.PI * 2, 0)
        dummy.scale.setScalar(0.75 + rng() * 0.95)
        dummy.updateMatrix()
        anemoneRef.current.setMatrixAt(i, dummy.matrix)
      }
      anemoneRef.current.instanceMatrix.needsUpdate = true
    }

    return () => {
      groundGeo.dispose()
      kelpGeo.dispose()
      coralGeo.dispose()
      rockGeo.dispose()
      anemoneGeo.dispose()
      groundMat.dispose()
      kelpMat.dispose()
      coralMat.dispose()
      rockMat.dispose()
      anemoneMat.dispose()
    }
  }, [
    groundGeo,
    kelpGeo,
    coralGeo,
    rockGeo,
    anemoneGeo,
    groundMat,
    kelpMat,
    coralMat,
    rockMat,
    anemoneMat,
  ])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    groundMat.uniforms.uTime.value = t
    kelpMat.uniforms.uTime.value = t
    kelpMat.uniforms.uCurrentEnabled.value = currentEnabled ? 1.0 : 0.0
    coralMat.uniforms.uTime.value = t
    coralMat.uniforms.uCurrentEnabled.value = currentEnabled ? 0.28 : 0.0
    anemoneMat.uniforms.uTime.value = t
  })

  return (
    <group>
      {/* Full 360-degree sculpted cosmic reef seabed terrain with caustic glow */}
      <mesh geometry={groundGeo} material={groundMat} />

      {/* Grounded 3D reef boulders & mossy rock ledges */}
      <instancedMesh
        ref={rockRef}
        args={[rockGeo, rockMat, rockCount]}
        frustumCulled={false}
      />

      {/* Lush swaying emerald kelp forest anchored into the seabed */}
      <instancedMesh
        ref={kelpRef}
        args={[kelpGeo, kelpMat, kelpCount]}
        frustumCulled={false}
      />

      {/* Branching burgundy & rose-mahogany corals anchored into the seabed */}
      <instancedMesh
        ref={coralRef}
        args={[coralGeo, coralMat, coralCount]}
        frustumCulled={false}
      />

      {/* Bioluminescent glowing cyan/gold/pink sea anemones dotting the reef floor */}
      <instancedMesh
        ref={anemoneRef}
        args={[anemoneGeo, anemoneMat, anemoneCount]}
        frustumCulled={false}
      />
    </group>
  )
}
