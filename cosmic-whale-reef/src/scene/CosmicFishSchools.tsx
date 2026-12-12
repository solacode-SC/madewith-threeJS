import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CELESTIAL_LAYOUT, REEF_LAYOUT } from './palette'

/**
 * Builds a sleek silhouetted 3D cosmic fish with forked tail and dorsal fin.
 */
function buildFishGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  // Nose at +X, forked tail at -X
  shape.moveTo(0.42, 0.0)
  shape.bezierCurveTo(0.24, 0.14, -0.05, 0.15, -0.26, 0.05)
  shape.lineTo(-0.44, 0.16)
  shape.lineTo(-0.36, 0.0)
  shape.lineTo(-0.44, -0.16)
  shape.lineTo(-0.26, -0.05)
  shape.bezierCurveTo(-0.05, -0.14, 0.24, -0.13, 0.42, 0.0)

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 1,
    curveSegments: 8,
  })
  geo.center()
  geo.computeVertexNormals()
  return geo
}

const FISH_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 pos = position;
    // Organic tail wiggle in local fish space (tail is at negative x)
    float tailFactor = clamp((-pos.x + 0.1) * 1.8, 0.0, 1.0);
    // Use instance matrix translation as phase seed so each fish swims independently
    float seed = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][1] * 2.3 + instanceMatrix[3][2];
    pos.z += sin(uTime * 15.5 + seed * 3.0 - pos.x * 6.0) * 0.085 * tailFactor;

    vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const FISH_FRAG = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 lightDir = normalize(vec3(0.4, 0.8, 0.6));

    float ndl = dot(n, lightDir) * 0.5 + 0.5;
    float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.2);

    // Deep cosmic plum-indigo fish silhouettes with subtle violet-cyan sheen
    vec3 darkPlum = vec3(0.24, 0.12, 0.41);
    vec3 midViolet = vec3(0.38, 0.19, 0.56);
    vec3 rimGlow = vec3(0.66, 0.44, 0.88);

    vec3 col = mix(darkPlum, midViolet, ndl * 0.65);
    col += rimGlow * rim * 0.35;

    gl_FragColor = vec4(col, 1.0);
  }
`

interface FishAgent {
  streamIdx: number
  uOffset: number
  speed: number
  radialOffset: number
  radialAngle: number
  orbitSpeed: number
  scale: number
}

function seededRandom(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

interface CosmicFishSchoolsProps {
  enabled: boolean
}

export function CosmicFishSchools({ enabled }: CosmicFishSchoolsProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null)

  const fishGeo = useMemo(() => buildFishGeometry(), [])
  const fishMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
        },
        vertexShader: FISH_VERT,
        fragmentShader: FISH_FRAG,
      }),
    [],
  )

  // Three closed 3D cosmic fish highway loops strictly clearing all celestial spheres
  const streams = useMemo(() => {
    const [ox, oy, oz] = CELESTIAL_LAYOUT.oceanPlanet.center
    // Stream 0: Graceful spiral ribbon orbiting outside the ocean sphere & sweeping up toward terracotta planet
    const s0 = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(ox - 5.2, oy + 0.8, oz + 3.6),
        new THREE.Vector3(ox + 1.2, oy + 4.8, oz + 4.2),
        new THREE.Vector3(ox + 0.5, oy + 7.4, oz + 0.4),
        new THREE.Vector3(ox - 4.4, oy + 8.6, oz - 3.6),
        new THREE.Vector3(ox - 8.2, oy + 5.2, oz - 4.0),
        new THREE.Vector3(ox - 7.8, oy + 0.2, oz - 0.8),
      ],
      true,
    )

    // Stream 1: Sweeping stream curving beneath the whale's orbit & around the lower-right coral planet
    const s1 = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(ox + 2.8, oy - 1.6, oz + 5.2),
        new THREE.Vector3(2.8, -3.4, 4.2),
        new THREE.Vector3(7.2, -2.6, 1.4),
        new THREE.Vector3(10.2, 0.2, -3.4),
        new THREE.Vector3(6.8, 2.2, -6.2),
        new THREE.Vector3(1.6, 1.2, -6.8),
        new THREE.Vector3(ox - 1.5, oy + 3.6, oz - 5.2),
      ],
      true,
    )

    // Stream 2: Grand 360-degree outer cosmic shoal weaving around the entire world
    const s2 = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(11.5, -1.6, 4.8),
        new THREE.Vector3(7.8, 3.2, -5.8),
        new THREE.Vector3(-1.5, 5.2, -8.8),
        new THREE.Vector3(-11.2, 1.4, -4.5),
        new THREE.Vector3(-9.5, -2.6, 5.2),
        new THREE.Vector3(2.2, -3.6, 8.0),
      ],
      true,
    )

    return [s0, s1, s2]
  }, [])

  // Celestial avoidance spheres so NO fish ever passes through ANY planet or moon!
  const obstacles = useMemo(
    () => [
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.oceanPlanet.center),
        minDist: CELESTIAL_LAYOUT.oceanPlanet.radius + 1.15,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.terracottaPlanet.center),
        minDist: CELESTIAL_LAYOUT.terracottaPlanet.radius + 0.9,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.crescentMoon.center),
        minDist: CELESTIAL_LAYOUT.crescentMoon.radius + 1.0,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.lowerCoralPlanet.center),
        minDist: CELESTIAL_LAYOUT.lowerCoralPlanet.radius + 0.9,
      },
    ],
    [],
  )

  const totalCount = 340
  const agents = useMemo<FishAgent[]>(() => {
    const rng = seededRandom(4242)
    const list: FishAgent[] = []
    for (let i = 0; i < totalCount; i++) {
      // Distribute more fish in the two iconic foreground streams
      const streamIdx = i < 155 ? 0 : i < 275 ? 1 : 2
      list.push({
        streamIdx,
        uOffset: rng(),
        speed: (0.072 + rng() * 0.052) * (streamIdx === 2 ? 0.78 : 1.0),
        radialOffset: 0.18 + rng() * (streamIdx === 2 ? 1.1 : 0.95),
        radialAngle: rng() * Math.PI * 2,
        orbitSpeed: (rng() - 0.5) * 1.4,
        scale: 0.42 + rng() * 0.55,
      })
    }
    return list
  }, [])

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const pos = useMemo(() => new THREE.Vector3(), [])
  const tangent = useMemo(() => new THREE.Vector3(), [])
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const side = useMemo(() => new THREE.Vector3(), [])
  const binormal = useMemo(() => new THREE.Vector3(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])
  const pushVec = useMemo(() => new THREE.Vector3(), [])
  const simTimeRef = useRef(0)

  useEffect(() => {
    return () => {
      fishGeo.dispose()
      fishMat.dispose()
    }
  }, [fishGeo, fishMat])

  useFrame((_, delta) => {
    const mesh = meshRef.current
    if (!mesh) return

    const dt = Math.min(delta, 0.05)
    if (enabled) {
      simTimeRef.current += dt
    }
    const t = simTimeRef.current
    fishMat.uniforms.uTime.value = t

    for (let i = 0; i < totalCount; i++) {
      const a = agents[i]
      const curve = streams[a.streamIdx]
      const u = (a.uOffset + t * a.speed) % 1

      curve.getPointAt(u, pos)
      curve.getTangentAt(u, tangent).normalize()

      // Build stable cross-section basis around the stream curve
      side.crossVectors(tangent, up)
      if (side.lengthSq() < 0.0001) {
        side.set(1, 0, 0)
      } else {
        side.normalize()
      }
      binormal.crossVectors(side, tangent).normalize()

      const swirlAngle = a.radialAngle + t * a.orbitSpeed
      pos.addScaledVector(side, Math.cos(swirlAngle) * a.radialOffset)
      pos.addScaledVector(binormal, Math.sin(swirlAngle) * a.radialOffset)

      // Strict runtime sphere avoidance: guarantee ZERO fish ever clip any planet or moon
      for (let k = 0; k < obstacles.length; k++) {
        const obs = obstacles[k]
        pushVec.subVectors(pos, obs.center)
        const dist = pushVec.length()
        if (dist < obs.minDist) {
          if (dist < 0.001) pushVec.set(0, 1, 0)
          else pushVec.divideScalar(dist)
          pos.copy(obs.center).addScaledVector(pushVec, obs.minDist)
        }
      }

      // Never dip down into the reef band
      if (pos.y < REEF_LAYOUT.floatFloorY) pos.y = REEF_LAYOUT.floatFloorY

      dummy.position.copy(pos)
      // Orient fish nose (+X) along tangent by pointing +Z along tangent then rotating -90° Y
      lookTarget.copy(pos).add(tangent)
      dummy.lookAt(lookTarget)
      dummy.rotateY(-Math.PI / 2)
      dummy.scale.setScalar(a.scale)
      dummy.updateMatrix()

      mesh.setMatrixAt(i, dummy.matrix)
    }

    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh
      ref={meshRef}
      args={[fishGeo, fishMat, totalCount]}
      frustumCulled={false}
    />
  )
}
