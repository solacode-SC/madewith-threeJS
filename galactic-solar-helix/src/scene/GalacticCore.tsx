import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

interface GalacticCoreProps {
  showFermiBubbles: boolean
  timeScale: number
  onSelectCore: () => void
}

const ACCRETION_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const ACCRETION_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;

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

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p *= 2.05;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    float r = length(vLocalPos.xz);
    float innerR = 1.78;
    float outerR = 8.8;
    float t = clamp((r - innerR) / (outerR - innerR), 0.0, 1.0);
    if (r < innerR || r > outerR) discard;

    float angle = atan(vLocalPos.z, vLocalPos.x);

    // Differential Keplerian swirl
    float swirl = angle + 4.8 / (0.35 + t) - uTime * (1.55 - t * 0.9);
    float rings = sin(r * 7.5 - uTime * 2.2) * 0.5 + 0.5;
    float n1 = fbm(vec2(cos(swirl) * 2.2 + t * 5.0, sin(swirl) * 2.2 + t * 5.0));
    float n2 = fbm(vec2(angle * 3.0 + t * 10.0 - uTime * 0.9, r * 1.4));

    float filament = smoothstep(0.18, 0.88, n1 * 0.65 + n2 * 0.35);
    float radialFade = smoothstep(0.0, 0.06, t) * pow(1.0 - t, 1.65);

    // Doppler beaming: slightly brighter on approaching side
    float doppler = 0.82 + 0.35 * sin(angle - 0.6);

    // Hot white-gold ISCO -> rich amber -> fiery burnt orange outer
    vec3 whiteHot = vec3(1.5, 1.35, 1.05);
    vec3 gold = vec3(1.25, 0.78, 0.24);
    vec3 deepOrange = vec3(0.88, 0.26, 0.05);

    vec3 col = mix(whiteHot, gold, smoothstep(0.0, 0.26, t));
    col = mix(col, deepOrange, smoothstep(0.24, 0.85, t));

    // Inner photon brilliance
    float innerSpike = exp(-t * 14.0) * 1.4;
    float intensity = (0.45 + 0.85 * filament + 0.25 * rings) * radialFade * doppler + innerSpike;

    float alpha = clamp(intensity * 0.92, 0.0, 1.0);
    gl_FragColor = vec4(col * intensity * 1.25, alpha);
  }
`

// Camera-facing relativistic lensing halo (gives the iconic Gargantua glowing "eye" silhouette)
const LENSING_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    // Billboard in view space so the gravitational lens wraps the shadow from any angle
    vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mvCenter.xy += position.xy;
    gl_Position = projectionMatrix * mvCenter;
  }
`

const LENSING_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0; // -1..1
    float r = length(p);
    float angle = atan(p.y, p.x);

    // Event horizon shadow radius in billboard UV space
    float shadowR = 0.265;

    // Razor-sharp photon ring right around the black hole silhouette
    float photonRing = exp(-pow((r - shadowR * 1.04) * 26.0, 2.0)) * 1.65;

    // Horizontally stretched almond/eye accretion glow (bent upper & lower light)
    vec2 eyeP = vec2(p.x * 0.62, p.y * 1.18);
    float eyeR = length(eyeP);
    float eyeArc = exp(-pow((eyeR - 0.34) * 9.5, 2.0)) * smoothstep(0.18, 0.42, r);

    // Subtle shimmer around the bent halo
    float shimmer = 0.85 + 0.15 * sin(angle * 6.0 - uTime * 2.8) * cos(r * 16.0 - uTime * 1.8);

    // Soft broad core corona
    float corona = exp(-r * 3.1) * 0.72 * smoothstep(shadowR * 0.92, shadowR * 1.28, r);

    float total = (photonRing + eyeArc * 1.15 + corona) * shimmer;

    // Carve out the pure black event horizon shadow cleanly
    float shadowMask = smoothstep(shadowR * 0.96, shadowR * 1.03, r);
    total *= shadowMask;

    vec3 colInner = vec3(1.55, 1.38, 1.02);
    vec3 colMid = vec3(1.18, 0.56, 0.14);
    vec3 colOuter = vec3(0.75, 0.18, 0.04);

    vec3 col = mix(colInner, colMid, smoothstep(shadowR, 0.48, r));
    col = mix(col, colOuter, smoothstep(0.45, 0.88, r));

    float alpha = clamp(total, 0.0, 1.0) * smoothstep(1.0, 0.55, r);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col * total * 1.1, alpha);
  }
`

const FERMI_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vHeight;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    // Normalized height 0 at base near black hole -> 1 at tip
    vHeight = clamp(abs(position.y) / 14.5, 0.0, 1.0);

    // Subtle organic breathing undulation along the ripple ribs
    float wave = sin(vHeight * 24.0 - uTime * 2.1) * 0.14 * sin(vHeight * 3.14159);
    vec3 displaced = position + normal * wave;

    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const FERMI_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uLayer; // 0 = inner core, 1 = outer shell
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vHeight;
  varying vec2 vUv;

  void main() {
    float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float fresnel = pow(1.0 - ndotv, uLayer > 0.5 ? 2.1 : 1.15);

    // Iconic horizontal acoustic / shockwave plasma ribs pulsing outward from Sgr A*
    float ribWave = sin(vHeight * 30.0 - uTime * 2.4) * 0.5 + 0.5;
    float ribFine = sin(vHeight * 62.0 - uTime * 3.6 + vUv.x * 6.28318) * 0.5 + 0.5;
    float ribs = mix(0.52, 1.25, pow(ribWave, 1.6)) * (0.85 + 0.15 * ribFine);

    // Fade smoothly at the base near the accretion disk and softly at the polar cap
    float baseFade = smoothstep(0.02, 0.16, vHeight);
    float tipFade = smoothstep(1.0, 0.86, vHeight);
    float envelope = baseFade * tipFade;

    // Color gradient: blazing molten orange-gold at base -> deep scarlet crimson body -> ruby cap
    vec3 baseHot = vec3(1.45, 0.65, 0.16);
    vec3 crimson = vec3(1.12, 0.11, 0.06);
    vec3 deepRuby = vec3(0.72, 0.04, 0.07);

    vec3 col = mix(baseHot, crimson, smoothstep(0.05, 0.32, vHeight));
    col = mix(col, deepRuby, smoothstep(0.68, 1.0, vHeight));

    // Bright orange-gold highlights on the wave crests
    col += vec3(0.45, 0.14, 0.02) * pow(ribWave, 3.0) * (1.0 - vHeight * 0.45);

    float intensity = (uLayer > 0.5 ? (0.28 + 0.95 * fresnel) : (0.48 + 0.42 * fresnel)) * ribs * envelope;
    float alpha = clamp(intensity * (uLayer > 0.5 ? 0.52 : 0.36), 0.0, 0.92);

    gl_FragColor = vec4(col * intensity * 1.15, alpha);
  }
`

function buildFermiLobeGeometry(scaleRadius: number, height: number): THREE.LatheGeometry {
  const points: THREE.Vector2[] = []
  const steps = 48
  for (let i = 0; i <= steps; i++) {
    const t = i / steps // 0 at base -> 1 at tip
    const y = 1.6 + t * height
    // Sculpted pear/bubble profile with subtle organic wave undulations
    const bulb = Math.sin(Math.pow(t, 0.72) * Math.PI)
    const pinch = 0.28 + 0.72 * Math.sin(t * Math.PI * 0.92 + 0.12)
    const ripple = 1.0 + 0.065 * Math.sin(t * Math.PI * 10.0)
    const r = Math.max(0.04, bulb * pinch * ripple * scaleRadius)
    points.push(new THREE.Vector2(r, y))
  }
  return new THREE.LatheGeometry(points, 48)
}

export function GalacticCore({
  showFermiBubbles,
  timeScale,
  onSelectCore,
}: GalacticCoreProps) {
  const simTimeRef = useRef(0)
  const jetsRef = useRef<THREE.Points>(null)

  const accretionUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const lensingUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  const fermiOuterUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uLayer: { value: 1.0 } }),
    []
  )
  const fermiInnerUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uLayer: { value: 0.0 } }),
    []
  )

  const { outerLobeGeo, innerLobeGeo } = useMemo(
    () => ({
      outerLobeGeo: buildFermiLobeGeometry(4.05, 13.0),
      innerLobeGeo: buildFermiLobeGeometry(2.7, 12.1),
    }),
    []
  )

  // Relativistic polar jet particles streaming inside the Fermi bubbles
  const { jetGeometry, jetSpeeds } = useMemo(() => {
    const count = 420
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    const cHot = new THREE.Color('#ffbe66')
    const cRed = new THREE.Color('#ff2211')
    const tmp = new THREE.Color()

    for (let i = 0; i < count; i++) {
      const sign = i % 2 === 0 ? 1 : -1
      const h = 1.8 + Math.random() * 12.6
      const t = (h - 1.8) / 12.6
      const maxR = Math.sin(Math.pow(t, 0.72) * Math.PI) * 2.9
      const r = Math.sqrt(Math.random()) * maxR
      const a = Math.random() * Math.PI * 2
      positions[i * 3] = Math.cos(a) * r
      positions[i * 3 + 1] = sign * h
      positions[i * 3 + 2] = Math.sin(a) * r

      tmp.copy(cHot).lerp(cRed, Math.min(1, t * 1.15))
      colors[i * 3] = tmp.r
      colors[i * 3 + 1] = tmp.g
      colors[i * 3 + 2] = tmp.b
      speeds[i] = (1.1 + Math.random() * 1.8) * sign
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    return { jetGeometry: geo, jetSpeeds: speeds }
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05) * Math.max(timeScale, 0.12)
    simTimeRef.current += dt

    accretionUniforms.uTime.value = simTimeRef.current
    lensingUniforms.uTime.value = simTimeRef.current
    fermiOuterUniforms.uTime.value = simTimeRef.current
    fermiInnerUniforms.uTime.value = simTimeRef.current

    if (jetsRef.current && showFermiBubbles) {
      const posAttr = jetsRef.current.geometry.attributes.position as THREE.BufferAttribute
      const arr = posAttr.array as Float32Array
      for (let i = 0; i < jetSpeeds.length; i++) {
        const sign = jetSpeeds[i] >= 0 ? 1 : -1
        let y = arr[i * 3 + 1] + jetSpeeds[i] * dt
        if (Math.abs(y) > 14.4) {
          y = sign * (1.8 + Math.random() * 1.2)
        }
        arr[i * 3 + 1] = y
      }
      posAttr.needsUpdate = true
    }
  })

  return (
    <group name="sagittarius-a-star">
      {/* Clickable Event Horizon Singularity */}
      <mesh
        onClick={(e) => {
          e.stopPropagation()
          onSelectCore()
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto'
        }}
      >
        <sphereGeometry args={[1.66, 48, 48]} />
        <meshBasicMaterial color="#000000" />
      </mesh>

      {/* Camera-facing Gravitationally Lensed Halo ("Eye" silhouette) */}
      <mesh renderOrder={3}>
        <planeGeometry args={[13.2, 13.2]} />
        <shaderMaterial
          vertexShader={LENSING_VERT}
          fragmentShader={LENSING_FRAG}
          uniforms={lensingUniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Equatorial Relativistic Accretion Disk */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <ringGeometry args={[1.76, 8.85, 128, 24]} />
        <shaderMaterial
          vertexShader={ACCRETION_VERT}
          fragmentShader={ACCRETION_FRAG}
          uniforms={accretionUniforms}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Subtle Secondary Tilted Inner Plasma Ring for Extra 3D Volume */}
      <mesh rotation={[-Math.PI / 2 + 0.14, 0, 0.08]} renderOrder={2}>
        <ringGeometry args={[1.82, 5.4, 96, 8]} />
        <shaderMaterial
          vertexShader={ACCRETION_VERT}
          fragmentShader={ACCRETION_FRAG}
          uniforms={accretionUniforms}
          transparent
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Twin Vertical Crimson Fermi Bubbles (Gamma-Ray Lobes) */}
      {showFermiBubbles && (
        <group name="fermi-bubbles">
          {/* North Lobe (+Y) */}
          <mesh geometry={outerLobeGeo} renderOrder={4}>
            <shaderMaterial
              vertexShader={FERMI_VERT}
              fragmentShader={FERMI_FRAG}
              uniforms={fermiOuterUniforms}
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh geometry={innerLobeGeo} renderOrder={3}>
            <shaderMaterial
              vertexShader={FERMI_VERT}
              fragmentShader={FERMI_FRAG}
              uniforms={fermiInnerUniforms}
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>

          {/* South Lobe (-Y) */}
          <mesh geometry={outerLobeGeo} scale={[1, -1, 1]} renderOrder={4}>
            <shaderMaterial
              vertexShader={FERMI_VERT}
              fragmentShader={FERMI_FRAG}
              uniforms={fermiOuterUniforms}
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh geometry={innerLobeGeo} scale={[1, -1, 1]} renderOrder={3}>
            <shaderMaterial
              vertexShader={FERMI_VERT}
              fragmentShader={FERMI_FRAG}
              uniforms={fermiInnerUniforms}
              transparent
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>

          {/* Streaming Relativistic Jet Embers */}
          <points ref={jetsRef} geometry={jetGeometry} renderOrder={5}>
            <pointsMaterial
              size={0.22}
              vertexColors
              transparent
              opacity={0.78}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              sizeAttenuation
            />
          </points>
        </group>
      )}
    </group>
  )
}
