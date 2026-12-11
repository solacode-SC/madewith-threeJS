import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const METEOR_COUNT = 3
const TRAIL_SEGMENTS = 9

// Giant Full 3D Blood-Red Moon world position (also used by dragon aim & lake reflection)
export const MOON_POS = new THREE.Vector3(-16.5, 21.5, -36.0)

interface MeteorSpec {
  period: number
  offset: number
  start: [number, number, number]
  dir: [number, number, number]
  speed: number
  duration: number
}

const METEORS: MeteorSpec[] = [
  {
    period: 8.5,
    offset: 1.8,
    start: [7.8, 7.6, -15.0],
    dir: [-0.88, -0.44, 0.08],
    speed: 14.5,
    duration: 0.95,
  },
  {
    period: 12.2,
    offset: 6.4,
    start: [-8.2, 8.1, -16.5],
    dir: [0.85, -0.46, 0.06],
    speed: 13.8,
    duration: 1.0,
  },
  {
    period: 15.6,
    offset: 10.9,
    start: [3.4, 9.2, -18.0],
    dir: [-0.76, -0.62, 0.1],
    speed: 15.2,
    duration: 0.85,
  },
]

// 3D sculpted lunar crater centers on unit sphere
const CRATERS: { dir: THREE.Vector3; radius: number; depth: number }[] = [
  { dir: new THREE.Vector3(-0.32, 0.28, 0.9).normalize(), radius: 0.34, depth: 0.34 },
  { dir: new THREE.Vector3(0.42, -0.22, 0.88).normalize(), radius: 0.28, depth: 0.3 },
  { dir: new THREE.Vector3(0.12, 0.56, 0.82).normalize(), radius: 0.24, depth: 0.26 },
  { dir: new THREE.Vector3(-0.58, -0.35, 0.73).normalize(), radius: 0.26, depth: 0.28 },
  { dir: new THREE.Vector3(0.68, 0.38, 0.62).normalize(), radius: 0.22, depth: 0.24 },
  { dir: new THREE.Vector3(-0.18, -0.62, 0.76).normalize(), radius: 0.2, depth: 0.22 },
  { dir: new THREE.Vector3(0.85, -0.1, -0.52).normalize(), radius: 0.32, depth: 0.3 },
  { dir: new THREE.Vector3(-0.72, 0.42, -0.55).normalize(), radius: 0.3, depth: 0.28 },
  { dir: new THREE.Vector3(0.15, -0.35, -0.92).normalize(), radius: 0.36, depth: 0.32 },
]

function create3DCrateredMoonGeometry(radius: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, 44, 32)
  const pos = geo.attributes.position
  const v = new THREE.Vector3()
  const unit = new THREE.Vector3()

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    unit.copy(v).normalize()

    // Subtle organic lunar highland/maria relief
    let disp =
      0.12 * Math.sin(unit.x * 5.2 + unit.y * 4.1) * Math.cos(unit.z * 4.8) +
      0.06 * Math.sin(unit.y * 9.5 - unit.x * 7.2)

    // Real 3D sculpted craters: sunken bowl + raised rim ridge!
    for (let c = 0; c < CRATERS.length; c++) {
      const crater = CRATERS[c]
      const dist = unit.distanceTo(crater.dir)
      if (dist < crater.radius * 1.35) {
        const u = dist / crater.radius
        if (u < 1.0) {
          // Smooth bowl depression
          disp -= (1.0 - u * u) * crater.depth
        } else {
          // Raised outer ejecta rim
          const rimU = (u - 1.0) / 0.35
          disp += Math.sin((1.0 - rimU) * Math.PI) * crater.depth * 0.28
        }
      }
    }

    v.copy(unit).multiplyScalar(radius + disp)
    pos.setXYZ(i, v.x, v.y, v.z)
  }

  geo.computeVertexNormals()
  return geo
}

const MOON_3D_VERT = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vLocalPos = position;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const MOON_3D_FRAG = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n000 = hash31(i);
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);
    return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(vec3(0.42, 0.38, 0.82));

    // Soft wrapped 3D lunar lighting so the full blood moon stays vividly legible from any orbit angle
    float ndl = clamp((dot(N, L) + 0.55) / 1.55, 0.0, 1.0);

    // 3D lunar seas (dark crimson maria) vs bright highlands
    vec3 unitP = normalize(vLocalPos);
    float maria = noise3D(unitP * 3.1 + vec3(1.8, 0.9, 2.2)) * 0.34 + noise3D(unitP * 6.8) * 0.14;

    // Crater depth shading (depressions darker, raised crater rims brighter)
    float radiusDelta = length(vLocalPos) - 8.8;
    float topoBoost = clamp(radiusDelta * 0.95, -0.22, 0.24);

    // Bright crimson rim Fresnel glow around the 3D lunar horizon
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

    float lum = 0.48 + ndl * 0.44 - maria * 0.44 + topoBoost + fresnel * 0.22;
    lum = clamp(lum, 0.22, 1.0);

    // G = 0.5 renders through the Bayer-dithered RED channel (deep crimson + blazing scarlet!)
    gl_FragColor = vec4(lum, 0.5, 1.0, 1.0);
  }
`

const CORONA_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const CORONA_FRAG = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    // Delicate sparse Bayer-dithered crimson atmospheric halo hugging the 3D moon
    float rim = pow(max(0.0, 1.0 - abs(dot(normalize(vNormal), normalize(vViewDir)))), 2.6);
    float lum = rim * 0.34;
    if (lum < 0.06) discard;
    gl_FragColor = vec4(lum, 0.5, 0.0, 1.0);
  }
`

export function SkyPhenomena() {
  const trailRef = useRef<THREE.InstancedMesh>(null)
  const moonRef = useRef<THREE.Mesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const { dotGeo, meteorMat, moonGeo, moonMat, coronaMat } = useMemo(() => {
    const geo = new THREE.BoxGeometry(1, 1, 1)
    const mat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        void main() {
          gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0);
        }
      `,
    })

    const mGeo = create3DCrateredMoonGeometry(8.8)

    const mMat = new THREE.ShaderMaterial({
      vertexShader: MOON_3D_VERT,
      fragmentShader: MOON_3D_FRAG,
    })

    const cMat = new THREE.ShaderMaterial({
      vertexShader: CORONA_VERT,
      fragmentShader: CORONA_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
    })

    return {
      dotGeo: geo,
      meteorMat: mat,
      moonGeo: mGeo,
      moonMat: mMat,
      coronaMat: cMat,
    }
  }, [])

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime()

    // Slow majestic 3D axial rotation of the cratered blood moon
    if (moonRef.current) {
      moonRef.current.rotation.y += Math.min(delta, 0.05) * 0.04
    }

    const mesh = trailRef.current
    if (!mesh) return

    let idx = 0
    for (let m = 0; m < METEOR_COUNT; m++) {
      const spec = METEORS[m]
      const cycleT = (t + spec.offset) % spec.period
      const active = cycleT < spec.duration
      const progress = cycleT / spec.duration

      for (let s = 0; s < TRAIL_SEGMENTS; s++) {
        if (!active) {
          dummy.position.set(0, -100, 0)
          dummy.scale.setScalar(0.0001)
          dummy.updateMatrix()
          mesh.setMatrixAt(idx++, dummy.matrix)
          continue
        }

        const lag = s * 0.028
        const segT = Math.max(0, cycleT - lag)
        const dist = segT * spec.speed

        const x = spec.start[0] + spec.dir[0] * dist
        const y = spec.start[1] + spec.dir[1] * dist
        const z = spec.start[2] + spec.dir[2] * dist

        const headFade = Math.sin(progress * Math.PI)
        const tailTaper = 1.0 - s / TRAIL_SEGMENTS
        const size = (0.09 + 0.08 * tailTaper) * headFade

        dummy.position.set(x, y, z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.setScalar(Math.max(0.0001, size))
        dummy.updateMatrix()
        mesh.setMatrixAt(idx++, dummy.matrix)
      }
    }

    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group name="sky-phenomena">
      {/* Shooting star meteor trails */}
      <instancedMesh
        ref={trailRef}
        args={[dotGeo, meteorMat, METEOR_COUNT * TRAIL_SEGMENTS]}
        frustumCulled={false}
      />

      {/* True 3D Sculpted Cratered Blood-Red Moon + Atmospheric Crimson Corona */}
      <group position={[MOON_POS.x, MOON_POS.y, MOON_POS.z]} name="blood-moon-3d">
        <mesh ref={moonRef} geometry={moonGeo} material={moonMat} />
        <mesh material={coronaMat}>
          <sphereGeometry args={[10.4, 28, 22]} />
        </mesh>
      </group>
    </group>
  )
}
