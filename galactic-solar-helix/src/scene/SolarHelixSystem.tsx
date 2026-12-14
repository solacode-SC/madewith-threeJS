import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import {
  GALACTIC_ANGULAR_SPEED,
  PLANETS,
  getPlanetWorldPosition,
  getSunGalacticPosition,
  getSunGalacticTangent,
} from './galacticMath'
import { buildAllPlanetTextures, buildMoonTexture } from './planetTextures'

interface SolarHelixSystemProps {
  timeScale: number
  showHeliosphere: boolean
  showTrails: boolean
  showLabels: boolean
  selectedBodyId: string | null
  onSelectBody: (id: string) => void
  sunPosRef: React.RefObject<THREE.Vector3>
  sunTangentRef: React.RefObject<THREE.Vector3>
  sunThetaRef: React.RefObject<number>
  planetPositionsRef: React.RefObject<Record<string, THREE.Vector3>>
}

const TRAIL_SAMPLES = 220
const TRAIL_HISTORY_SECONDS = 18.5

const SUN_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  varying vec3 vViewDir;
  void main() {
    vPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const SUN_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vPos;
  varying vec3 vViewDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.08;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 p = normalize(vPos) * 4.8;
    float n = fbm(p + vec3(uTime * 0.42, -uTime * 0.3, uTime * 0.24));
    float n2 = fbm(p * 2.2 - vec3(uTime * 0.55, uTime * 0.38, -uTime * 0.28));
    float plasma = n * 0.62 + n2 * 0.38;

    float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.3);

    vec3 deepOrange = vec3(1.18, 0.38, 0.04);
    vec3 gold = vec3(1.52, 1.04, 0.20);
    vec3 whiteHot = vec3(1.88, 1.74, 1.24);

    vec3 col = mix(deepOrange, gold, smoothstep(0.22, 0.66, plasma));
    col = mix(col, whiteHot, smoothstep(0.62, 0.92, plasma) + fresnel * 0.45);

    gl_FragColor = vec4(col, 1.0);
  }
`

const CORONA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mvCenter.xy += position.xy;
    gl_Position = projectionMatrix * mvCenter;
  }
`

const CORONA_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float rays = 0.88 + 0.12 * sin(a * 14.0 + uTime * 1.4) * cos(a * 7.0 - uTime * 0.9);
    float glow = exp(-r * 3.5) * 1.28 + exp(-r * 1.65) * 0.34;
    float alpha = glow * rays * smoothstep(1.0, 0.22, r);
    vec3 col = mix(vec3(1.5, 1.25, 0.65), vec3(1.0, 0.52, 0.12), clamp(r * 1.2, 0.0, 1.0));
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 1.0));
  }
`

const ATMOS_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const ATMOS_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float rim = pow(1.0 - ndotv, 3.1) * uStrength;
    gl_FragColor = vec4(uColor * (1.2 + rim * 0.6), clamp(rim, 0.0, 0.85));
  }
`

const HELIOSPHERE_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const HELIOSPHERE_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float fresnel = pow(1.0 - ndotv, 2.45);

    float noseFactor = smoothstep(-0.7, 0.95, vLocalPos.z / 11.0);
    float tailFade = smoothstep(-14.5, -3.5, vLocalPos.z);
    float windWave = sin(vLocalPos.z * 1.35 + uTime * 2.6) * 0.5 + 0.5;

    vec3 emerald = vec3(0.12, 0.56, 0.32);
    vec3 bowGold = vec3(0.52, 0.84, 0.50);
    vec3 col = mix(emerald, bowGold, noseFactor * 0.62 + windWave * 0.22);

    float intensity = (0.12 + fresnel * 0.92) * (0.65 + 0.35 * noseFactor) * tailFade;
    float alpha = clamp(intensity * (0.26 + 0.11 * windWave), 0.0, 0.42);

    gl_FragColor = vec4(col * (1.0 + fresnel * 0.35), alpha);
  }
`

// Smooth 3D ribbon trail shader (crisp FHD anti-aliased glowing plasma core + soft edges)
const RIBBON_TRAIL_VERT = /* glsl */ `
  attribute vec3 aColor;
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    vUv = uv;
    vColor = aColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RIBBON_TRAIL_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    // vUv.y goes 0..1 across ribbon width -> bright core at 0.5, silky fade at edges
    float edge = 1.0 - abs(vUv.y - 0.5) * 2.0;
    float core = pow(max(0.0, edge), 1.65);
    float lengthFade = pow(1.0 - vUv.x, 1.35);
    float alpha = core * lengthFade * 0.95;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor * (1.0 + core * 0.55), alpha);
  }
`

function createPlanetaryRingGeometry(innerR: number, outerR: number): THREE.RingGeometry {
  const geo = new THREE.RingGeometry(innerR, outerR, 128, 2)
  // Remap UVs radially (u = 0 at inner edge -> 1 at outer edge) for realistic Cassini ring banding
  const pos = geo.attributes.position as THREE.BufferAttribute
  const uv = geo.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const r = Math.sqrt(x * x + y * y)
    const t = Math.max(0, Math.min(1, (r - innerR) / (outerR - innerR)))
    uv.setXY(i, t, 0.5)
  }
  uv.needsUpdate = true
  return geo
}

function createHeliosphereGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 56, 36)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const zScaled = z > 0 ? z * 10.6 : z * 14.8
    const radialScale = z > 0 ? 9.8 : 9.8 * (1.0 - Math.abs(z) * 0.22)
    pos.setXYZ(i, x * radialScale, y * radialScale, zScaled)
  }
  geo.computeVertexNormals()
  return geo
}

function buildRibbonMesh(colorHex: string, width: number): {
  mesh: THREE.Mesh
  positions: Float32Array
  width: number
} {
  const positions = new Float32Array(TRAIL_SAMPLES * 2 * 3)
  const uvs = new Float32Array(TRAIL_SAMPLES * 2 * 2)
  const colors = new Float32Array(TRAIL_SAMPLES * 2 * 3)
  const indices: number[] = []

  const headCol = new THREE.Color('#fff6d6')
  const midCol = new THREE.Color(colorHex)
  const tailCol = new THREE.Color('#8c4510')
  const tmp = new THREE.Color()

  for (let i = 0; i < TRAIL_SAMPLES; i++) {
    const frac = i / (TRAIL_SAMPLES - 1)
    if (frac < 0.22) {
      tmp.copy(headCol).lerp(midCol, frac / 0.22)
    } else {
      tmp.copy(midCol).lerp(tailCol, (frac - 0.22) / 0.78)
    }

    for (let side = 0; side < 2; side++) {
      const vIdx = i * 2 + side
      uvs[vIdx * 2] = frac
      uvs[vIdx * 2 + 1] = side
      colors[vIdx * 3] = tmp.r
      colors[vIdx * 3 + 1] = tmp.g
      colors[vIdx * 3 + 2] = tmp.b
    }

    if (i < TRAIL_SAMPLES - 1) {
      const a = i * 2
      const b = a + 1
      const c = a + 2
      const d = a + 3
      indices.push(a, b, c, b, d, c)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
  geo.setIndex(indices)

  const mat = new THREE.ShaderMaterial({
    vertexShader: RIBBON_TRAIL_VERT,
    fragmentShader: RIBBON_TRAIL_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  return { mesh, positions, width }
}

export function SolarHelixSystem({
  timeScale,
  showHeliosphere,
  showTrails,
  showLabels,
  selectedBodyId,
  onSelectBody,
  sunPosRef,
  sunTangentRef,
  sunThetaRef,
  planetPositionsRef,
}: SolarHelixSystemProps) {
  const simTimeRef = useRef(24.0)
  const sunGroupRef = useRef<THREE.Group>(null)
  const heliosphereRef = useRef<THREE.Mesh>(null)
  const planetGroupRefs = useRef<(THREE.Group | null)[]>([])
  const planetMeshRefs = useRef<(THREE.Mesh | null)[]>([])
  const earthCloudsRef = useRef<THREE.Mesh>(null)
  const moonMeshRef = useRef<THREE.Mesh>(null)

  const sunUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const coronaUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const heliosphereUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])

  const heliosphereGeo = useMemo(() => createHeliosphereGeometry(), [])
  const planetTextures = useMemo(() => buildAllPlanetTextures(), [])
  const moonTexture = useMemo(() => buildMoonTexture(), [])

  const ringGeometries = useMemo(() => {
    const map: Record<string, THREE.RingGeometry> = {}
    for (const p of PLANETS) {
      if (p.hasRings && p.ringInner && p.ringOuter) {
        map[p.id] = createPlanetaryRingGeometry(p.ringInner, p.ringOuter)
      }
    }
    return map
  }, [])

  const atmosUniforms = useMemo(
    () =>
      PLANETS.map((p) => ({
        uColor: { value: new THREE.Color(p.atmosphereColor ?? p.color) },
        uStrength: { value: p.id === 'earth' ? 1.35 : p.id === 'venus' ? 1.15 : 0.85 },
      })),
    []
  )

  // Smooth 3D ribbon trails for all 8 planets + Sun core wake
  const planetRibbons = useMemo(
    () =>
      PLANETS.map((planet, idx) =>
        buildRibbonMesh(planet.trailColor, idx < 4 ? 0.085 : 0.115)
      ),
    []
  )
  const sunRibbon = useMemo(() => buildRibbonMesh('#ffdf88', 0.14), [])

  // Pre-allocated point arrays for computing smooth ribbon tangents (zero GC)
  const sunCenterPts = useMemo(
    () => Array.from({ length: TRAIL_SAMPLES }, () => new THREE.Vector3()),
    []
  )
  const planetCenterPts = useMemo(
    () =>
      PLANETS.map(() =>
        Array.from({ length: TRAIL_SAMPLES }, () => new THREE.Vector3())
      ),
    []
  )

  const tmpSunPos = useMemo(() => new THREE.Vector3(), [])
  const tmpTangent = useMemo(() => new THREE.Vector3(), [])
  const tmpLookTarget = useMemo(() => new THREE.Vector3(), [])
  const tmpSegDir = useMemo(() => new THREE.Vector3(), [])
  const tmpCamDir = useMemo(() => new THREE.Vector3(), [])
  const tmpSideVec = useMemo(() => new THREE.Vector3(), [])

  const writeRibbonFromPoints = (
    ribbon: { mesh: THREE.Mesh; positions: Float32Array; width: number },
    pts: THREE.Vector3[],
    camPos: THREE.Vector3
  ) => {
    const arr = ribbon.positions
    for (let i = 0; i < TRAIL_SAMPLES; i++) {
      const p = pts[i]
      const prev = pts[Math.max(0, i - 1)]
      const next = pts[Math.min(TRAIL_SAMPLES - 1, i + 1)]
      tmpSegDir.subVectors(next, prev).normalize()
      tmpCamDir.subVectors(camPos, p).normalize()
      tmpSideVec.crossVectors(tmpSegDir, tmpCamDir).normalize()

      const frac = i / (TRAIL_SAMPLES - 1)
      const halfW = ribbon.width * (1.0 - frac * 0.72)

      const vA = i * 2 * 3
      const vB = (i * 2 + 1) * 3
      arr[vA] = p.x + tmpSideVec.x * halfW
      arr[vA + 1] = p.y + tmpSideVec.y * halfW
      arr[vA + 2] = p.z + tmpSideVec.z * halfW

      arr[vB] = p.x - tmpSideVec.x * halfW
      arr[vB + 1] = p.y - tmpSideVec.y * halfW
      arr[vB + 2] = p.z - tmpSideVec.z * halfW
    }
    ;(ribbon.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true
  }

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05) * timeScale
    simTimeRef.current += dt

    const simTime = simTimeRef.current
    const theta = simTime * GALACTIC_ANGULAR_SPEED

    sunUniforms.uTime.value = simTime
    coronaUniforms.uTime.value = simTime
    heliosphereUniforms.uTime.value = simTime

    // 1. Update Sun world position & galactic tangent
    getSunGalacticPosition(theta, tmpSunPos)
    getSunGalacticTangent(theta, tmpTangent)

    sunPosRef.current.copy(tmpSunPos)
    sunTangentRef.current.copy(tmpTangent)
    sunThetaRef.current = theta

    if (sunGroupRef.current) {
      sunGroupRef.current.position.copy(tmpSunPos)
    }

    if (heliosphereRef.current) {
      heliosphereRef.current.position.copy(tmpSunPos)
      tmpLookTarget.copy(tmpSunPos).add(tmpTangent)
      heliosphereRef.current.lookAt(tmpLookTarget)
    }

    // 2. Update all 8 realistic planets
    for (let pIdx = 0; pIdx < PLANETS.length; pIdx++) {
      const planet = PLANETS[pIdx]
      const targetPos = planetPositionsRef.current[planet.id] ?? new THREE.Vector3()
      getPlanetWorldPosition(planet, simTime, theta, tmpSunPos, targetPos)
      planetPositionsRef.current[planet.id] = targetPos

      const grp = planetGroupRefs.current[pIdx]
      if (grp) {
        grp.position.copy(targetPos)
      }

      const mesh = planetMeshRefs.current[pIdx]
      if (mesh) {
        mesh.rotation.y += dt * (0.65 + (PLANETS.length - pIdx) * 0.12)
      }

      if (planet.id === 'earth' && earthCloudsRef.current) {
        earthCloudsRef.current.rotation.y += dt * 1.15
      }

      if (planet.hasMoon && moonMeshRef.current) {
        const mAngle = simTime * 5.2
        moonMeshRef.current.position.set(
          Math.cos(mAngle) * 0.56,
          Math.sin(mAngle * 0.7) * 0.14,
          Math.sin(mAngle) * 0.56
        )
        moonMeshRef.current.rotation.y = -mAngle
      }
    }

    // 3. Update smooth camera-aligned 3D helical plasma ribbons
    if (showTrails) {
      for (let i = 0; i < TRAIL_SAMPLES; i++) {
        const frac = i / (TRAIL_SAMPLES - 1)
        const histT = simTime - frac * TRAIL_HISTORY_SECONDS
        const histTheta = histT * GALACTIC_ANGULAR_SPEED
        getSunGalacticPosition(histTheta, sunCenterPts[i])

        for (let pIdx = 0; pIdx < PLANETS.length; pIdx++) {
          getPlanetWorldPosition(
            PLANETS[pIdx],
            histT,
            histTheta,
            sunCenterPts[i],
            planetCenterPts[pIdx][i]
          )
        }
      }

      writeRibbonFromPoints(sunRibbon, sunCenterPts, camera.position)
      for (let pIdx = 0; pIdx < PLANETS.length; pIdx++) {
        writeRibbonFromPoints(planetRibbons[pIdx], planetCenterPts[pIdx], camera.position)
      }
    }
  })

  return (
    <group name="solar-helix-system">
      {/* The Sun (Helios) + Corona + Crisp Solar Lighting */}
      <group ref={sunGroupRef}>
        <pointLight color="#fff0d4" intensity={115} distance={34} decay={1.45} />

        <mesh
          onClick={(e) => {
            e.stopPropagation()
            onSelectBody('sun')
          }}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto'
          }}
        >
          <sphereGeometry args={[0.96, 64, 64]} />
          <shaderMaterial
            vertexShader={SUN_VERT}
            fragmentShader={SUN_FRAG}
            uniforms={sunUniforms}
          />
        </mesh>

        {/* Camera-facing Solar Corona Halo */}
        <mesh renderOrder={5}>
          <planeGeometry args={[5.6, 5.6]} />
          <shaderMaterial
            vertexShader={CORONA_VERT}
            fragmentShader={CORONA_FRAG}
            uniforms={coronaUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>

        {showLabels && (
          <Html position={[0, 1.45, 0]} center distanceFactor={34} zIndexRange={[10, 0]}>
            <div className={`planet-tag ${selectedBodyId === 'sun' ? 'selected' : ''}`}>
              SUN
            </div>
          </Html>
        )}
      </group>

      {/* Emerald / Teal Heliosphere Bow-Shock Bubble */}
      <mesh
        ref={heliosphereRef}
        geometry={heliosphereGeo}
        visible={showHeliosphere}
        renderOrder={6}
      >
        <shaderMaterial
          vertexShader={HELIOSPHERE_VERT}
          fragmentShader={HELIOSPHERE_FRAG}
          uniforms={heliosphereUniforms}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* 8 High-Detail Realistic PBR Planets */}
      {PLANETS.map((planet, idx) => {
        const isSelected = selectedBodyId === planet.id
        const texSet = planetTextures[planet.id]
        const axialTilt =
          planet.id === 'uranus'
            ? 1.71
            : planet.id === 'saturn'
              ? 0.46
              : planet.id === 'earth'
                ? 0.41
                : 0.12

        return (
          <group
            key={planet.id}
            ref={(el) => {
              planetGroupRefs.current[idx] = el
            }}
          >
            <group rotation={[0, 0, axialTilt]}>
              <mesh
                ref={(el) => {
                  planetMeshRefs.current[idx] = el
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectBody(planet.id)
                }}
                onPointerOver={() => {
                  document.body.style.cursor = 'pointer'
                }}
                onPointerOut={() => {
                  document.body.style.cursor = 'auto'
                }}
              >
                <sphereGeometry args={[planet.radius, 64, 64]} />
                <meshStandardMaterial
                  map={texSet.map}
                  bumpMap={texSet.bumpMap}
                  bumpScale={planet.id === 'mercury' || planet.id === 'mars' ? 0.032 : 0.015}
                  roughnessMap={texSet.roughnessMap}
                  roughness={planet.id === 'earth' ? 0.85 : 0.72}
                  metalness={planet.id === 'earth' ? 0.12 : 0.04}
                  emissive={planet.color}
                  emissiveIntensity={isSelected ? 0.35 : 0.07}
                />
              </mesh>

              {/* Earth Separate Rotating Volumetric Cloud Sphere */}
              {texSet.cloudsMap && (
                <mesh ref={earthCloudsRef}>
                  <sphereGeometry args={[planet.radius * 1.022, 48, 48]} />
                  <meshStandardMaterial
                    map={texSet.cloudsMap}
                    transparent
                    opacity={0.86}
                    roughness={0.9}
                    depthWrite={false}
                  />
                </mesh>
              )}

              {/* Realistic Rayleigh Fresnel Atmosphere Limb Glow */}
              {planet.atmosphereColor && (
                <mesh renderOrder={5}>
                  <sphereGeometry args={[planet.radius * 1.085, 40, 40]} />
                  <shaderMaterial
                    vertexShader={ATMOS_VERT}
                    fragmentShader={ATMOS_FRAG}
                    uniforms={atmosUniforms[idx]}
                    transparent
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                  />
                </mesh>
              )}

              {/* High-Resolution Cassini-Divided Planetary Rings */}
              {planet.hasRings && ringGeometries[planet.id] && (
                <mesh geometry={ringGeometries[planet.id]} rotation={[-Math.PI / 2, 0, 0]}>
                  <meshStandardMaterial
                    map={texSet.ringMap}
                    transparent
                    opacity={planet.id === 'saturn' ? 0.94 : 0.6}
                    side={THREE.DoubleSide}
                    roughness={0.68}
                    emissive={planet.ringColor ?? '#e8cfa0'}
                    emissiveIntensity={0.14}
                    depthWrite={false}
                  />
                </mesh>
              )}
            </group>

            {/* Earth's Cratered Moon */}
            {planet.hasMoon && (
              <mesh ref={moonMeshRef}>
                <sphereGeometry args={[0.082, 24, 24]} />
                <meshStandardMaterial
                  map={moonTexture}
                  roughness={0.92}
                  metalness={0.02}
                />
              </mesh>
            )}

            {/* Selection Reticle Ring */}
            {isSelected && (
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <ringGeometry args={[planet.radius * 1.65, planet.radius * 1.88, 64]} />
                <meshBasicMaterial
                  color="#ffe496"
                  transparent
                  opacity={0.95}
                  side={THREE.DoubleSide}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
            )}

            {showLabels && (
              <Html
                position={[0, planet.radius + 0.48, 0]}
                center
                distanceFactor={34}
                zIndexRange={[10, 0]}
              >
                <div className={`planet-tag ${isSelected ? 'selected' : ''}`}>
                  {planet.name}
                </div>
              </Html>
            )}
          </group>
        )
      })}

      {/* Smooth 3D Helical Plasma Ribbons */}
      {showTrails && (
        <group name="helical-trails">
          <primitive object={sunRibbon.mesh} renderOrder={3} />
          {planetRibbons.map((ribbon, i) => (
            <primitive key={PLANETS[i].id} object={ribbon.mesh} renderOrder={4} />
          ))}
        </group>
      )}
    </group>
  )
}
