import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldDir;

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
      mix(
        mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec3(13.1, 7.4, 5.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = dir.y;

    // Deep realistic oceanic abyssal navy below -> twilight pelagic teal-indigo -> luminous astral nebula sky above
    vec3 deepAbyss    = vec3(0.03, 0.07, 0.15);
    vec3 oceanHorizon = vec3(0.08, 0.14, 0.28);
    vec3 cosmicIndigo = vec3(0.14, 0.14, 0.36);
    vec3 upperNebula  = vec3(0.24, 0.15, 0.44);

    vec3 col = mix(deepAbyss, oceanHorizon, smoothstep(-0.55, -0.05, y));
    col = mix(col, cosmicIndigo, smoothstep(-0.08, 0.32, y));
    col = mix(col, upperNebula, smoothstep(0.28, 0.88, y));

    vec3 drift1 = vec3(uTime * 0.012, uTime * 0.006, -uTime * 0.009);
    vec3 drift2 = vec3(-uTime * 0.010, uTime * 0.008, uTime * 0.011);

    float n1 = fbm(dir * 2.8 + drift1);
    float n2 = fbm(dir * 5.4 + drift2 + vec3(n1 * 1.2));
    float swirl = fbm(dir * 2.2 + vec3(dir.y * 1.3, -dir.x * 1.0, dir.z) + drift1 * 0.5);

    // Rich deep-space aurora & emission nebula veils in upper hemisphere
    float upperMask = smoothstep(-0.12, 0.35, y);
    vec3 nebulaTeal   = vec3(0.14, 0.48, 0.62);
    vec3 nebulaRose   = vec3(0.58, 0.24, 0.56);
    vec3 nebulaViolet = vec3(0.36, 0.32, 0.74);

    float roseMask = smoothstep(0.46, 0.78, n1 * 0.62 + n2 * 0.38) * upperMask;
    float tealMask = smoothstep(0.50, 0.82, swirl) * smoothstep(-0.25, 0.55, y);
    float vioMask  = smoothstep(0.42, 0.74, n2) * upperMask;

    col = mix(col, nebulaRose, roseMask * 0.44);
    col = mix(col, nebulaTeal, tealMask * 0.34);
    col = mix(col, nebulaViolet, vioMask * 0.28);

    // Luminous diagonal Milky Way astral dust band across the upper sky
    float band = exp(-pow((dir.y + dir.x * 0.42 - 0.16) * 3.4, 2.0)) * upperMask;
    col += vec3(0.18, 0.24, 0.36) * band * (0.45 + 0.55 * n2);

    // Soft sunlit oceanic surface glow overhead (source of underwater light shafts!)
    float zenith = smoothstep(0.52, 0.98, y);
    col += vec3(0.14, 0.36, 0.48) * zenith * (0.55 + 0.45 * n1);

    // Rich procedural background tapestry of crisp twinkling sky stars across upper hemisphere
    float skyStarMask = smoothstep(-0.18, 0.16, y);
    if (skyStarMask > 0.01) {
      vec3 cellA = floor(dir * 165.0);
      vec3 fracA = fract(dir * 165.0) - 0.5;
      float rA = hash(cellA);
      if (rA > 0.968) {
        float dA = length(fracA);
        float twA = 0.65 + 0.35 * sin(uTime * (2.2 + rA * 4.0) + rA * 80.0);
        float sA = smoothstep(0.28, 0.04, dA) * twA * skyStarMask;
        vec3 stColA = rA > 0.988 ? vec3(1.0, 0.95, 0.76) : (rA > 0.978 ? vec3(0.76, 0.92, 1.0) : vec3(1.0));
        col += stColA * sA * 1.15;
      }

      vec3 cellB = floor(dir * 92.0);
      vec3 fracB = fract(dir * 92.0) - 0.5;
      float rB = hash(cellB + vec3(19.7, 7.3, 31.1));
      if (rB > 0.984) {
        float dB = length(fracB);
        float twB = 0.72 + 0.28 * sin(uTime * (1.8 + rB * 3.5) + rB * 60.0);
        float sB = (exp(-dB * dB * 48.0) + exp(-dB * 8.0) * 0.25) * twB * skyStarMask;
        vec3 stColB = rB > 0.992 ? vec3(1.0, 0.92, 0.68) : vec3(0.84, 0.96, 1.0);
        col += stColB * sB * 1.35;
      }
    }

    gl_FragColor = vec4(col, 1.0);
  }
`

// Volumetric Underwater Caustic Light Shafts (God-Rays) slanting down toward the seagrass floor
const GODRAY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const GODRAY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;

  void main() {
    // Horizontal soft beam profile + vertical fade near top and bottom
    float beam = sin(vUv.x * 3.14159);
    float rays = 0.55 + 0.45 * sin(vUv.x * 16.0 + uTime * 0.55 + uSeed) * cos(vUv.x * 9.0 - uTime * 0.38);
    float vFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.42, vUv.y);
    float alpha = pow(max(0.0, beam), 1.8) * vFade * rays * 0.085;
    if (alpha < 0.003) discard;
    vec3 col = mix(vec3(0.24, 0.68, 0.82), vec3(0.56, 0.90, 0.98), vUv.y);
    gl_FragColor = vec4(col, alpha);
  }
`

const RIBBON_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const RIBBON_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uSpeed;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float flow = sin(vUv.x * 18.0 - uTime * uSpeed) * 0.5 + 0.5;
    float sparkle = pow(sin(vUv.x * 42.0 - uTime * uSpeed * 1.6) * 0.5 + 0.5, 5.0);
    float edgeFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
    float crossFade = smoothstep(0.0, 0.38, vUv.y) * smoothstep(1.0, 0.62, vUv.y);

    vec3 col = mix(uColorA, uColorB, flow);
    col += vec3(0.28, 0.36, 0.42) * sparkle;

    float alpha = edgeFade * crossFade * uOpacity * (0.48 + 0.52 * flow);
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

const RIBBON_SPECS = [
  {
    points: [
      [-14.5, -2.5, -4.0] as [number, number, number],
      [-7.2, 2.2, 2.6] as [number, number, number],
      [1.8, 4.8, -1.8] as [number, number, number],
      [11.5, 3.2, -7.2] as [number, number, number],
    ],
    radius: 0.14,
    colorA: '#5ad8f0',
    colorB: '#9e88f5',
    speed: 1.6,
    opacity: 0.34,
  },
  {
    points: [
      [-11.0, -4.4, 4.2] as [number, number, number],
      [-1.5, -3.5, 5.0] as [number, number, number],
      [6.8, -2.6, 1.5] as [number, number, number],
      [13.5, -0.4, -4.8] as [number, number, number],
    ],
    radius: 0.11,
    colorA: '#64e6c8',
    colorB: '#7ab6ff',
    speed: 1.35,
    opacity: 0.28,
  },
]

const GODRAY_SHAFTS = [
  { pos: [-7.5, 1.5, -6.5] as [number, number, number], rot: [0, 0.25, -0.22] as [number, number, number], size: [7.5, 28] as [number, number], seed: 1.2 },
  { pos: [1.2, 2.0, -4.2] as [number, number, number], rot: [0, -0.18, -0.20] as [number, number, number], size: [9.0, 30] as [number, number], seed: 3.7 },
  { pos: [8.4, 1.5, -7.8] as [number, number, number], rot: [0, -0.42, -0.24] as [number, number, number], size: [7.0, 28] as [number, number], seed: 6.4 },
  { pos: [-2.8, 1.8, 4.5] as [number, number, number], rot: [0, 0.55, -0.18] as [number, number, number], size: [6.5, 26] as [number, number], seed: 9.1 },
]

export function NebulaSky({ speedMultiplier = 1 }: { speedMultiplier?: number }) {
  const skyMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const ribbonMatRefs = useRef<(THREE.ShaderMaterial | null)[]>([])
  const godrayMatRefs = useRef<(THREE.ShaderMaterial | null)[]>([])
  const simTimeRef = useRef(0)

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  )

  const ribbons = useMemo(() => {
    return RIBBON_SPECS.map((spec) => {
      const curve = new THREE.CatmullRomCurve3(spec.points.map((p) => new THREE.Vector3(...p)))
      const geometry = new THREE.TubeGeometry(curve, 72, spec.radius, 10, false)
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uColorA: { value: new THREE.Color(spec.colorA) },
          uColorB: { value: new THREE.Color(spec.colorB) },
          uSpeed: { value: spec.speed },
          uOpacity: { value: spec.opacity },
        },
        vertexShader: RIBBON_VERT,
        fragmentShader: RIBBON_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
      return { geometry, material }
    })
  }, [])

  const godrayMats = useMemo(
    () =>
      GODRAY_SHAFTS.map(
        (s) =>
          new THREE.ShaderMaterial({
            uniforms: {
              uTime: { value: 0 },
              uSeed: { value: s.seed },
            },
            vertexShader: GODRAY_VERT,
            fragmentShader: GODRAY_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
          }),
      ),
    [],
  )

  useEffect(() => {
    return () => {
      skyMaterial.dispose()
      ribbons.forEach((r) => {
        r.geometry.dispose()
        r.material.dispose()
      })
      godrayMats.forEach((m) => m.dispose())
    }
  }, [skyMaterial, ribbons, godrayMats])

  useFrame((_, delta) => {
    simTimeRef.current += Math.min(delta, 0.05) * (0.5 + 0.5 * speedMultiplier)
    const t = simTimeRef.current
    if (skyMatRef.current) {
      skyMatRef.current.uniforms.uTime.value = t
    }
    for (const mat of ribbonMatRefs.current) {
      if (mat) mat.uniforms.uTime.value = t
    }
    for (const mat of godrayMatRefs.current) {
      if (mat) mat.uniforms.uTime.value = t
    }
  })

  return (
    <group name="ocean-cosmos-sky">
      <mesh renderOrder={-10}>
        <sphereGeometry args={[125, 48, 36]} />
        <primitive object={skyMaterial} ref={skyMatRef} attach="material" />
      </mesh>

      {/* Shimmering Diagonal Underwater God-Ray Light Shafts */}
      {GODRAY_SHAFTS.map((shaft, idx) => (
        <mesh key={idx} position={shaft.pos} rotation={shaft.rot} renderOrder={-2}>
          <planeGeometry args={shaft.size} />
          <primitive
            object={godrayMats[idx]}
            ref={(el: THREE.ShaderMaterial | null) => {
              godrayMatRefs.current[idx] = el
            }}
            attach="material"
          />
        </mesh>
      ))}

      {/* Delicate Luminous Astral Current Ribbons */}
      {ribbons.map((ribbon, i) => (
        <mesh key={i} geometry={ribbon.geometry}>
          <primitive
            object={ribbon.material}
            ref={(el: THREE.ShaderMaterial | null) => {
              ribbonMatRefs.current[i] = el
            }}
            attach="material"
          />
        </mesh>
      ))}
    </group>
  )
}
