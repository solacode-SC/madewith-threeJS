import { useMemo, useRef } from 'react'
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
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec3(13.1, 7.4, 5.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = dir.y;

    // Base lavender-violet cosmic gradient matching the pixel-art reference
    vec3 deepAbyss   = vec3(0.30, 0.17, 0.52);
    vec3 midViolet   = vec3(0.57, 0.37, 0.84);
    vec3 softLilac   = vec3(0.75, 0.48, 0.93);
    vec3 upperOrchid = vec3(0.72, 0.43, 0.89);

    vec3 col = mix(deepAbyss, midViolet, smoothstep(-0.65, 0.05, y));
    col = mix(col, softLilac, smoothstep(-0.05, 0.42, y));
    col = mix(col, upperOrchid, smoothstep(0.55, 0.95, y));

    // Swirling billowing pink & periwinkle nebula clouds
    vec3 drift1 = vec3(uTime * 0.018, uTime * 0.009, -uTime * 0.012);
    vec3 drift2 = vec3(-uTime * 0.014, uTime * 0.011, uTime * 0.016);

    float n1 = fbm(dir * 3.1 + drift1);
    float n2 = fbm(dir * 5.2 + drift2 + vec3(n1 * 1.1));
    float swirl = fbm(dir * 2.4 + vec3(dir.y * 1.4, -dir.x * 1.1, dir.z) + drift1 * 0.6);

    vec3 nebulaPink = vec3(0.89, 0.44, 0.78);
    vec3 nebulaPeriwinkle = vec3(0.60, 0.56, 0.96);
    vec3 nebulaDeep = vec3(0.39, 0.24, 0.66);

    // Rich pink nebula bands curving behind the whale and upper-left planet
    float pinkMask = smoothstep(0.46, 0.76, n1 * 0.65 + n2 * 0.45);
    col = mix(col, nebulaPink, pinkMask * 0.52);

    // Soft periwinkle cloud wisps
    float blueMask = smoothstep(0.52, 0.82, swirl);
    col = mix(col, nebulaPeriwinkle, blueMask * 0.42);

    // Deep cosmic nebula pockets for contrast behind bright moon & whale
    float pocket = smoothstep(0.56, 0.82, 1.0 - n1);
    col = mix(col, nebulaDeep, pocket * 0.36);

    // Subtle luminous diagonal Milky Way / astral current band
    float band = exp(-pow((dir.y + dir.x * 0.45 - 0.08) * 3.2, 2.0));
    col += vec3(0.14, 0.08, 0.20) * band * (0.5 + 0.5 * n2);

    gl_FragColor = vec4(col, 1.0);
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
    // Flowing stardust wave along the cosmic ribbon
    float flow = sin(vUv.x * 20.0 - uTime * uSpeed) * 0.5 + 0.5;
    float sparkle = pow(sin(vUv.x * 46.0 - uTime * uSpeed * 1.7) * 0.5 + 0.5, 4.0);
    float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    float crossFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.65, vUv.y);

    vec3 col = mix(uColorA, uColorB, flow);
    col += vec3(0.35, 0.38, 0.45) * sparkle;

    float alpha = edgeFade * crossFade * uOpacity * (0.55 + 0.45 * flow);
    if (alpha < 0.04) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

interface RibbonSpec {
  points: [number, number, number][]
  radius: number
  colorA: string
  colorB: string
  speed: number
  opacity: number
}

const RIBBON_SPECS: RibbonSpec[] = [
  // Primary cyan-lavender nebula current spiraling strictly OUTSIDE the ocean planet (r >= 5.2)
  {
    points: [
      [-8.2, -2.8, 1.8],
      [-5.4, 1.2, 3.6],
      [-2.2, 4.4, 2.0],
      [-4.2, 7.2, -2.4],
      [-8.8, 6.0, -5.8],
    ],
    radius: 0.22,
    colorA: '#8de4f8',
    colorB: '#c9a4ff',
    speed: 2.2,
    opacity: 0.65,
  },
  // Secondary pink-orchid current sweeping cleanly below the whale orbit and in front of lower-right planet
  {
    points: [
      [-6.8, -4.6, 3.8],
      [-1.0, -3.8, 4.4],
      [4.2, -3.2, 2.2],
      [7.8, -1.6, -2.2],
      [10.8, 0.8, -5.6],
    ],
    radius: 0.18,
    colorA: '#f08ce0',
    colorB: '#95d6ff',
    speed: 1.85,
    opacity: 0.58,
  },
  // High dreamy nebula veil arching far behind the whale & crescent moon
  {
    points: [
      [-12.5, 4.6, -15.5],
      [-3.5, 6.8, -16.8],
      [4.8, 6.2, -16.2],
      [12.8, 3.2, -14.5],
    ],
    radius: 0.42,
    colorA: '#b894ff',
    colorB: '#f4a2e6',
    speed: 0.8,
    opacity: 0.45,
  },
]

export function NebulaSky() {
  const skyMatRef = useRef<THREE.ShaderMaterial | null>(null)
  const ribbonMatRefs = useRef<(THREE.ShaderMaterial | null)[]>([])

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
        },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  )

  const ribbons = useMemo(() => {
    return RIBBON_SPECS.map((spec) => {
      const curve = new THREE.CatmullRomCurve3(
        spec.points.map((p) => new THREE.Vector3(...p)),
      )
      const geometry = new THREE.TubeGeometry(curve, 64, spec.radius, 8, false)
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

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (skyMatRef.current) {
      skyMatRef.current.uniforms.uTime.value = t
    }
    for (const mat of ribbonMatRefs.current) {
      if (mat) mat.uniforms.uTime.value = t
    }
  })

  return (
    <group>
      <mesh renderOrder={-10}>
        <sphereGeometry args={[95, 40, 32]} />
        <primitive object={skyMaterial} ref={skyMatRef} attach="material" />
      </mesh>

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
