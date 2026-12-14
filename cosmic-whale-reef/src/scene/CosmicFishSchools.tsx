import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CELESTIAL_LAYOUT, REEF_LAYOUT, type WhaleFeedingState } from './palette'

/**
 * Builds a sleek realistic 3D pelagic schooling fish (fusiform body, dorsal fin, forked tail).
 */
function buildFishGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  // Nose at +X, forked tail at -X
  shape.moveTo(0.46, 0.0)
  shape.bezierCurveTo(0.28, 0.14, 0.04, 0.16, -0.08, 0.12)
  // Subtle dorsal fin crest
  shape.lineTo(-0.15, 0.21)
  shape.lineTo(-0.22, 0.08)
  shape.lineTo(-0.30, 0.05)
  // Forked tail fin
  shape.lineTo(-0.48, 0.18)
  shape.lineTo(-0.38, 0.0)
  shape.lineTo(-0.48, -0.18)
  shape.lineTo(-0.30, -0.05)
  shape.bezierCurveTo(-0.06, -0.14, 0.24, -0.13, 0.46, 0.0)

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 10,
  })
  geo.center()
  geo.computeVertexNormals()
  return geo
}

const FISH_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vSeed;
  varying float vLocalY;

  void main() {
    vec3 pos = position;
    vLocalY = position.y;
    float tailFactor = clamp((-pos.x + 0.12) * 1.9, 0.0, 1.0);
    float seed = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][1] * 2.3 + instanceMatrix[3][2];
    vSeed = fract(sin(seed * 12.9898) * 43758.5453);
    pos.z += sin(uTime * 17.0 + seed * 3.2 - pos.x * 6.5) * 0.095 * tailFactor;

    vec4 wp = modelMatrix * instanceMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const FISH_FRAG = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vSeed;
  varying float vLocalY;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 lightDir = normalize(vec3(0.4, 0.88, 0.52));
    vec3 halfDir = normalize(lightDir + viewDir);

    float ndl = dot(n, lightDir) * 0.5 + 0.5;
    float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.4);
    float spec = pow(max(dot(n, halfDir), 0.0), 26.0);

    // Realistic silvery-iridescent reef/pelagic fish (deep sapphire back -> silver-aqua belly -> warm gold/cyan sheen)
    vec3 dorsalBlue = mix(vec3(0.08, 0.24, 0.46), vec3(0.14, 0.36, 0.54), vSeed);
    vec3 flankSilver = mix(vec3(0.58, 0.82, 0.90), vec3(0.76, 0.88, 0.96), vSeed);
    vec3 accentFlash = vSeed > 0.65 ? vec3(0.95, 0.82, 0.48) : vec3(0.48, 0.94, 0.98);

    float bellyMask = smoothstep(0.08, -0.09, vLocalY);
    vec3 col = mix(dorsalBlue, flankSilver, bellyMask);
    col *= 0.58 + 0.55 * ndl;
    col += accentFlash * (rim * 0.42 + spec * 0.58);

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
  suctionOffset: THREE.Vector3
  eatenTimer: number // > 0 while recently eaten (invisible until respawning in distant shoal)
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
  feedingStateRef: React.RefObject<WhaleFeedingState>
  onFishEaten?: (totalEaten: number, eatPos: THREE.Vector3) => void
}

export function CosmicFishSchools({
  enabled,
  feedingStateRef,
  onFishEaten,
}: CosmicFishSchoolsProps) {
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

  // Three expansive 3D ocean schooling currents weaving through BOTH the foreground seagrass reef
  // AND far out around the distant planets & crescent moon so the whale feeds along its entire voyage!
  const streams = useMemo(() => {
    // Stream 0: Foreground reef & mid-ocean shimmering bait-ball highway
    const s0 = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-12.5, -0.8, 5.5),
        new THREE.Vector3(-2.0, 1.4, 7.6),
        new THREE.Vector3(10.5, 2.2, 4.5),
        new THREE.Vector3(16.0, 1.2, -8.5),
        new THREE.Vector3(3.5, 0.2, -13.5),
        new THREE.Vector3(-14.5, 0.4, -7.5),
      ],
      true,
    )

    // Stream 1: Deep-space planetary river weaving around the Warm Coral Planet, Crescent Moon & Ocean Planet!
    const s1 = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(16.5, 2.6, -12.0),
        new THREE.Vector3(28.5, 3.4, -24.5),
        new THREE.Vector3(31.5, 6.2, -38.0),
        new THREE.Vector3(21.5, 12.2, -41.5),
        new THREE.Vector3(10.0, 13.8, -26.5),
        new THREE.Vector3(-4.5, 8.8, -22.5),
        new THREE.Vector3(-15.5, 9.2, -40.5),
        new THREE.Vector3(-26.5, 5.2, -31.0),
        new THREE.Vector3(-21.5, 0.8, -14.0),
      ],
      true,
    )

    // Stream 2: Low pelagic shoal gliding right above the swaying seagrass meadow
    const s2 = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(14.5, -2.2, 6.8),
        new THREE.Vector3(11.5, 1.4, -10.5),
        new THREE.Vector3(-2.5, -1.8, -16.5),
        new THREE.Vector3(-18.5, -1.6, -6.5),
        new THREE.Vector3(-14.5, -2.8, 7.2),
        new THREE.Vector3(2.2, -3.2, 10.5),
      ],
      true,
    )

    return [s0, s1, s2]
  }, [])

  const obstacles = useMemo(
    () => [
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.oceanPlanet.center),
        minDist: CELESTIAL_LAYOUT.oceanPlanet.radius + 1.5,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.terracottaPlanet.center),
        minDist: CELESTIAL_LAYOUT.terracottaPlanet.radius + 1.2,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.crescentMoon.center),
        minDist: CELESTIAL_LAYOUT.crescentMoon.radius + 1.2,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.lowerCoralPlanet.center),
        minDist: CELESTIAL_LAYOUT.lowerCoralPlanet.radius + 1.2,
      },
    ],
    [],
  )

  const totalCount = 520
  const agents = useMemo<FishAgent[]>(() => {
    const rng = seededRandom(4242)
    const list: FishAgent[] = []
    for (let i = 0; i < totalCount; i++) {
      const streamIdx = i < 180 ? 0 : i < 380 ? 1 : 2
      list.push({
        streamIdx,
        uOffset: rng(),
        speed: (0.042 + rng() * 0.036) * (streamIdx === 1 ? 0.62 : 1.0),
        radialOffset: 0.2 + rng() * (streamIdx === 1 ? 1.85 : 1.35),
        radialAngle: rng() * Math.PI * 2,
        orbitSpeed: (rng() - 0.5) * 1.35,
        scale: 0.44 + rng() * 0.54,
        suctionOffset: new THREE.Vector3(),
        eatenTimer: 0,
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
  const toFish = useMemo(() => new THREE.Vector3(), [])
  const bestPreySum = useMemo(() => new THREE.Vector3(), [])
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

    const feed = feedingStateRef.current
    const mouthPos = feed.mouthPos
    const mouthFwd = feed.mouthForward
    const mouthOpen = feed.mouthOpen

    bestPreySum.set(0, 0, 0)
    let preyCandidates = 0
    let nearMouthCount = 0
    let newlyEaten = 0

    for (let i = 0; i < totalCount; i++) {
      const a = agents[i]

      // Handle recently eaten fish cooldown -> seamlessly respawn far along stream
      if (a.eatenTimer > 0) {
        a.eatenTimer = Math.max(0, a.eatenTimer - dt)
        if (a.eatenTimer <= 0) {
          a.uOffset = (a.uOffset + 0.42 + (i % 7) * 0.05) % 1
          a.suctionOffset.set(0, 0, 0)
        } else {
          dummy.position.set(0, -999, 0)
          dummy.scale.setScalar(0.0001)
          dummy.updateMatrix()
          mesh.setMatrixAt(i, dummy.matrix)
          continue
        }
      }

      const curve = streams[a.streamIdx]
      const u = (a.uOffset + t * a.speed) % 1

      curve.getPointAt(u, pos)
      curve.getTangentAt(u, tangent).normalize()

      side.crossVectors(tangent, up)
      if (side.lengthSq() < 0.0001) side.set(1, 0, 0)
      else side.normalize()
      binormal.crossVectors(side, tangent).normalize()

      const swirlAngle = a.radialAngle + t * a.orbitSpeed
      pos.addScaledVector(side, Math.cos(swirlAngle) * a.radialOffset)
      pos.addScaledVector(binormal, Math.sin(swirlAngle) * a.radialOffset)
      pos.add(a.suctionOffset)

      // Compute relative vector from whale's mouth to this fish
      toFish.subVectors(pos, mouthPos)
      const distToMouth = toFish.length()

      if (distToMouth < 13.5 && distToMouth > 0.01) {
        const aheadDot = toFish.dot(mouthFwd) / distToMouth

        // Track appetizing fish clusters ahead of the whale so the whale steers to hunt them
        if (aheadDot > 0.22 && distToMouth < 12.0) {
          bestPreySum.add(pos)
          preyCandidates++
          if (distToMouth < 5.5) {
            nearMouthCount++
          }
        }

        // 1. SUCTION & GULP: Fish right in front of the whale's open mouth get pulled in & eaten!
        if (mouthOpen > 0.2 && distToMouth < 4.8 && aheadDot > 0.15) {
          const pull = (1.0 - distToMouth / 4.8) * (6.5 + mouthOpen * 8.5) * dt
          a.suctionOffset.addScaledVector(toFish, -pull / Math.max(0.25, distToMouth))
          pos.addScaledVector(toFish, -pull / Math.max(0.25, distToMouth))

          // Fish swallowed inside the whale's mouth!
          if (distToMouth < 1.85 && mouthOpen > 0.28) {
            a.eatenTimer = 4.5 + (i % 9) * 0.45
            a.suctionOffset.set(0, 0, 0)
            newlyEaten++
            dummy.position.set(0, -999, 0)
            dummy.scale.setScalar(0.0001)
            dummy.updateMatrix()
            mesh.setMatrixAt(i, dummy.matrix)
            continue
          }
        } else if (distToMouth < 3.6 && aheadDot <= 0.15) {
          // 2. PREDATOR EVASION: Fish near the sides of the whale's head/wings dart outward
          const flee = (3.6 - distToMouth) * 1.4 * dt
          a.suctionOffset.addScaledVector(toFish, flee / Math.max(0.4, distToMouth))
        }
      }

      // Gently decay suction/evasion offset back toward the shoal current
      a.suctionOffset.multiplyScalar(Math.exp(-1.6 * dt))

      // Avoid distant planets & keep cleanly above the seagrass seabed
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

      if (pos.y < REEF_LAYOUT.floatFloorY) pos.y = REEF_LAYOUT.floatFloorY

      dummy.position.copy(pos)
      lookTarget.copy(pos).add(tangent)
      dummy.lookAt(lookTarget)
      dummy.rotateY(-Math.PI / 2)
      // Shrink slightly right as fish enters the whale's gulping jaws
      const gulpShrink =
        mouthOpen > 0.25 && distToMouth < 2.5 ? THREE.MathUtils.clamp(distToMouth / 2.5, 0.35, 1.0) : 1.0
      dummy.scale.setScalar(a.scale * gulpShrink)
      dummy.updateMatrix()

      mesh.setMatrixAt(i, dummy.matrix)
    }

    // Export hunting prey centroid & eaten events back to CosmicWhale & CosmicStarfield
    if (preyCandidates > 0) {
      feed.hasPreyTarget = true
      feed.preyTargetPos.copy(bestPreySum).divideScalar(preyCandidates)
      feed.preyDensity = nearMouthCount
    } else {
      feed.hasPreyTarget = false
      feed.preyDensity = 0
    }

    if (newlyEaten > 0) {
      feed.eatenCount += newlyEaten
      feed.lastEatAge = 0
      feed.lastEatPos.copy(mouthPos)
      onFishEaten?.(feed.eatenCount, mouthPos)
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
