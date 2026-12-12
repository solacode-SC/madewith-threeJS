import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { CELESTIAL_LAYOUT } from './palette'

/**
 * Shared spine centerline height for t in [0 (snout), 1 (tail peduncle)].
 */
function whaleSpineY(t: number): number {
  return (
    Math.sin((1 - t) * Math.PI * 0.88) * 0.68 -
    Math.pow(t, 2.05) * 0.52 +
    (1 - t) * 0.36
  )
}

const WHALE_LENGTH = 12.2

function whaleSpineX(t: number): number {
  return (0.48 - t) * WHALE_LENGTH
}

const WHALE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSwimEnabled;
  uniform float uBreachPulse;
  uniform float uCurveBend;

  attribute float aSpineT;
  attribute float aWingT;    // 0 at body/shoulder root -> 1 at outer pectoral wingtip
  attribute float aWingSide; // +1 right wing, -1 left wing, 0 body/fluke

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vSpineT;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vSpineT = aSpineT;

    vec3 pos = position;

    float swimAmp = mix(0.0, 1.0, uSwimEnabled);
    float t = clamp(aSpineT, 0.0, 1.18);
    float tailFlex = pow(t, 1.58);
    // Energetic, fluid documentary-film humpback stroke cadence
    float strokeSpeed = 3.15 + uBreachPulse * 2.4;

    // Continuous vertical propulsion wave from mid-body through the horizontal tail flukes
    float waveY = sin(t * 4.5 - uTime * strokeSpeed) * 0.92 * tailFlex * swimAmp;
    float waveZ = cos(t * 2.8 - uTime * strokeSpeed * 0.55) * 0.16 * tailFlex * swimAmp;

    // Subtle organic bend along the circular orbit around the Deep-Ocean Sphere
    float bendZ = (t - 0.34) * (t - 0.34) * uCurveBend;

    // Joyful arch during Star Breach
    float archY = sin(clamp(t, 0.0, 1.0) * 3.14159) * uBreachPulse * 0.65;

    // Graceful lateral bird-like pectoral wing glide & stroke (0 at shoulder root = 100% locked to side!)
    float wingEase = pow(clamp(aWingT, 0.0, 1.0), 1.35);
    float wingFlapY = sin(uTime * strokeSpeed * 0.72 - 0.65 - aWingT * 1.1) * 0.78 * wingEase * swimAmp;
    float wingSweepX = cos(uTime * strokeSpeed * 0.72 - 0.65) * 0.28 * wingEase * swimAmp;

    pos.y += waveY + archY + wingFlapY;
    pos.z += waveZ + bendZ;
    pos.x += wingSweepX;

    vec3 n = normal;
    float dWave = cos(t * 4.5 - uTime * strokeSpeed) * 0.26 * tailFlex * swimAmp;
    n = normalize(vec3(n.x + dWave * 0.28, n.y, n.z));
    vNormal = normalize(normalMatrix * n);

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const WHALE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uBreachPulse;
  uniform float uPartKind; // 0 = body, 1 = side wing, 2 = horizontal fluke

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vSpineT;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 n = normalize(vNormal);
    vec3 lightDir = normalize(vec3(0.42, 0.88, 0.58));
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 halfDir = normalize(lightDir + viewDir);

    float ndl = dot(n, lightDir) * 0.5 + 0.5;
    float ndv = max(dot(n, viewDir), 0.0);
    float rim = pow(1.0 - ndv, 2.2);
    float spec = pow(max(dot(n, halfDir), 0.0), 18.0);

    // Rich documentary-quality cosmic whale palette: luminous teal -> cerulean -> indigo -> violet
    vec3 cSnout  = vec3(0.09, 0.60, 0.58);
    vec3 cTeal   = vec3(0.14, 0.46, 0.64);
    vec3 cIndigo = vec3(0.24, 0.32, 0.66);
    vec3 cViolet = vec3(0.47, 0.27, 0.69);

    float t = clamp(vSpineT, 0.0, 1.0);
    vec3 dorsalCol = mix(cSnout, cTeal, smoothstep(0.05, 0.35, t));
    dorsalCol = mix(dorsalCol, cIndigo, smoothstep(0.35, 0.65, t));
    dorsalCol = mix(dorsalCol, cViolet, smoothstep(0.62, 0.92, t));

    // Gentle moving underwater/starlight caustic shimmer along the whale's back
    float caustic = sin(vWorldPos.x * 1.4 - uTime * 2.2) * cos(vWorldPos.z * 1.3 + uTime * 1.7) * 0.5 + 0.5;
    float topMask = smoothstep(0.05, 0.75, n.y);
    dorsalCol += vec3(0.08, 0.19, 0.22) * caustic * topMask * 0.55;

    float shade = 0.72 + 0.40 * smoothstep(0.12, 0.88, ndl);
    dorsalCol *= shade;

    vec3 col = dorsalCol;

    if (uPartKind < 0.5) {
      // Warm blush-cream pleated baleen throat & belly
      float bellyAngle = vUv.y;
      float jawBoundary = 0.55 - 0.14 * smoothstep(0.0, 0.28, t) + 0.25 * smoothstep(0.42, 0.68, t);
      float bellyMask = smoothstep(jawBoundary - 0.025, jawBoundary + 0.025, bellyAngle) *
                        (1.0 - smoothstep(0.58, 0.72, t));

      vec3 bellyCream = vec3(1.0, 0.90, 0.86);
      vec3 bellyBlush = vec3(0.95, 0.74, 0.76);
      vec3 grooveCol  = vec3(0.82, 0.54, 0.62);

      float pleats = sin(bellyAngle * 76.0) * 0.5 + 0.5;
      float pleatLine = smoothstep(0.74, 0.94, pleats);
      vec3 bellyCol = mix(bellyBlush, bellyCream, smoothstep(0.25, 0.86, ndl));
      bellyCol = mix(bellyCol, grooveCol, pleatLine * 0.44);

      float jawEdge = exp(-pow((bellyAngle - jawBoundary) * 32.0, 2.0)) *
                      (1.0 - smoothstep(0.54, 0.68, t));
      col = mix(col, bellyCol, bellyMask);
      col = mix(col, vec3(0.09, 0.20, 0.34), jawEdge * 0.52);
    } else if (uPartKind < 1.5) {
      // Humpback pectoral wings: deep teal-cerulean dorsal top, soft luminous pale-blush underside!
      vec3 wingTop = mix(vec3(0.16, 0.44, 0.63), vec3(0.28, 0.36, 0.68), vUv.x);
      vec3 wingBot = vec3(0.86, 0.84, 0.94);
      float underside = smoothstep(0.15, -0.35, n.y);
      col = mix(wingTop * shade, wingBot * (0.78 + 0.25 * ndl), underside * 0.75);
    }

    // Twinkling cosmic starlight freckles across dorsal back, wings & flukes
    vec2 starGrid = floor(vec2(vUv.x * 30.0, vUv.y * 16.0));
    float rnd = hash21(starGrid);
    if (rnd > 0.87) {
      vec2 cellUv = fract(vec2(vUv.x * 30.0, vUv.y * 16.0)) - 0.5;
      float d = length(cellUv);
      float twinkle = 0.55 + 0.45 * sin(uTime * (2.6 + rnd * 3.2) + rnd * 40.0);
      float dotMask = smoothstep(0.22, 0.05, d) * twinkle;
      float dorsalOnly = uPartKind > 0.5 ? 0.82 : (1.0 - smoothstep(0.54, 0.70, vUv.y));
      vec3 starCol = rnd > 0.93 ? vec3(1.0, 0.96, 0.74) : vec3(0.88, 0.99, 1.0);
      col = mix(col, starCol, dotMask * dorsalOnly * 0.95);
    }

    // Documentary moonlight specular highlight + cyan/gold top rim
    col += vec3(0.68, 0.94, 1.0) * spec * 0.22;
    float topRim = rim * smoothstep(-0.15, 0.75, n.y);
    vec3 rimCol = mix(vec3(0.62, 0.95, 1.0), vec3(1.0, 0.92, 0.65), uBreachPulse);
    col += rimCol * topRim * (0.36 + uBreachPulse * 0.55);

    // Subtle crisp pixel-art contour outline
    float outline = smoothstep(0.26, 0.07, ndv) * (1.0 - topRim * 0.7);
    col = mix(col, vec3(0.10, 0.13, 0.28), outline * 0.38);

    if (uBreachPulse > 0.01) {
      float pulseBand = exp(-pow((t - (1.0 - uBreachPulse)) * 6.0, 2.0));
      col += vec3(0.62, 0.95, 1.0) * pulseBand * uBreachPulse * 0.8;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`

function buildWhaleBodyGeometry(): THREE.BufferGeometry {
  const lengthSegs = 76
  const radialSegs = 36

  const positions: number[] = []
  const uvs: number[] = []
  const spineTs: number[] = []
  const wingTs: number[] = []
  const wingSides: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs
    const x = whaleSpineX(t)
    const cy = whaleSpineY(t)

    let rx: number
    let ryTop: number
    let ryBot: number

    if (t < 0.26) {
      const u = t / 0.26
      const ease = Math.pow(Math.sin(u * Math.PI * 0.5), 0.68)
      rx = 0.08 + ease * 1.54
      ryTop = 0.07 + Math.pow(u, 0.58) * 1.18
      ryBot = 0.07 + Math.pow(u, 0.75) * 1.74
    } else if (t < 0.64) {
      const u = (t - 0.26) / 0.38
      rx = THREE.MathUtils.lerp(1.62, 0.88, Math.pow(u, 1.2))
      ryTop = THREE.MathUtils.lerp(1.25, 0.88, u) + Math.sin(u * Math.PI) * 0.14
      ryBot = THREE.MathUtils.lerp(1.81, 0.7, Math.pow(u, 1.08))
    } else {
      const u = (t - 0.64) / 0.36
      const flare = Math.pow(Math.max(0, (u - 0.8) / 0.2), 2.0) * 0.24
      rx = THREE.MathUtils.lerp(0.88, 0.32, Math.pow(u, 0.86)) + flare
      ryTop = THREE.MathUtils.lerp(0.88, 0.28, Math.pow(u, 0.88)) + flare * 0.4
      ryBot = THREE.MathUtils.lerp(0.7, 0.24, Math.pow(u, 0.88)) + flare * 0.4
    }

    const dorsalHump = Math.exp(-Math.pow((t - 0.61) * 15.0, 2.0)) * 0.3

    for (let j = 0; j <= radialSegs; j++) {
      const frac = j / radialSegs
      const angle = frac * Math.PI * 2.0
      const sinA = Math.sin(angle)
      const cosA = Math.cos(angle)

      const ry = cosA >= 0 ? ryTop : ryBot
      let localY = cosA * ry
      const localZ = sinA * rx

      if (cosA > 0.65) {
        localY += dorsalHump * Math.pow((cosA - 0.65) / 0.35, 1.5)
      }
      if (t < 0.22 && cosA > 0.2) {
        localY *= 0.88
      }

      positions.push(x, cy + localY, localZ)
      const vSym = Math.abs(frac - 0.5) * 2.0
      uvs.push(t, 1.0 - vSym)
      spineTs.push(t)
      wingTs.push(0)
      wingSides.push(0)
    }
  }

  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j
      const b = (i + 1) * (radialSegs + 1) + j
      const c = (i + 1) * (radialSegs + 1) + (j + 1)
      const d = i * (radialSegs + 1) + (j + 1)
      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('aSpineT', new THREE.Float32BufferAttribute(spineTs, 1))
  geo.setAttribute('aWingT', new THREE.Float32BufferAttribute(wingTs, 1))
  geo.setAttribute('aWingSide', new THREE.Float32BufferAttribute(wingSides, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds true HORIZONTAL whale tail flukes (like a real humpback whale!) embedded smoothly
 * into the tail peduncle with continuous aSpineT so there is zero seam at any angle.
 */
function buildHorizontalFlukeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  // Drawn in XY (X = fore/aft, Y = left/right span), then rotated 90° around X so it lies HORIZONTALLY in XZ!
  shape.moveTo(1.05, 0.28)
  shape.bezierCurveTo(0.45, 1.05, -0.45, 2.55, -1.75, 3.55)
  shape.bezierCurveTo(-1.42, 2.15, -0.95, 0.88, -0.42, 0.16)
  shape.lineTo(-0.18, 0)
  shape.lineTo(-0.42, -0.16)
  shape.bezierCurveTo(-0.95, -0.88, -1.42, -2.15, -1.75, -3.55)
  shape.bezierCurveTo(-0.45, -2.55, 0.45, -1.05, 1.05, -0.28)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.09,
    bevelSegments: 3,
    curveSegments: 22,
  })
  geo.translate(0, 0, -0.12)
  // True horizontal whale flukes (spread across ±Z, beating up & down in Y!)
  geo.rotateX(Math.PI / 2)

  const anchorX = whaleSpineX(0.96)
  const anchorY = whaleSpineY(0.98)
  geo.translate(anchorX, anchorY, 0)

  const pos = geo.attributes.position
  const spineTs = new Float32Array(pos.count)
  const wingTs = new Float32Array(pos.count)
  const wingSides = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i)
    spineTs[i] = THREE.MathUtils.clamp(0.48 - px / WHALE_LENGTH, 0.92, 1.15)
    wingTs[i] = 0
    wingSides[i] = 0
  }
  geo.setAttribute('aSpineT', new THREE.BufferAttribute(spineTs, 1))
  geo.setAttribute('aWingT', new THREE.BufferAttribute(wingTs, 1))
  geo.setAttribute('aWingSide', new THREE.BufferAttribute(wingSides, 1))
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds an anatomically accurate 3D lofted humpback pectoral WING emerging directly from
 * the SIDE FLANK of the whale (sweeping outward along ±Z, backward along -X, with a gentle
 * downward wingtip curve and thick rounded shoulder embedded deeply inside the torso).
 */
function buildSideWingGeometry(side: 1 | -1): THREE.BufferGeometry {
  const spanSegs = 22
  const ringSegs = 16

  const positions: number[] = []
  const uvs: number[] = []
  const spineTs: number[] = []
  const wingTs: number[] = []
  const wingSides: number[] = []
  const indices: number[] = []

  const shoulderT = 0.37
  const baseX = whaleSpineX(shoulderT)
  // Seated cleanly on the lateral flank right behind the jaw & eye (never blocking the eye!)
  const baseY = whaleSpineY(shoulderT) - 0.38
  // Start deeply INSIDE the side flank (body half-width at t=0.37 is ~1.46) so the shoulder is 100% seamless!
  const startZ = side * 0.82
  const wingSpan = 4.25

  for (let i = 0; i <= spanSegs; i++) {
    const w = i / spanSegs // 0 = inside shoulder, 1 = graceful wingtip

    // Wing centerline sweeps OUTWARD to the side (±Z), gracefully BACKWARD (-X), and softly arched (-Y)
    const cx = baseX - Math.pow(w, 1.15) * 2.45
    const cy = baseY - Math.pow(w, 1.35) * 1.1 + Math.sin(w * Math.PI * 0.85) * 0.24
    const cz = startZ + side * (w * wingSpan)

    // Chord (fore-aft width) & thickness profile: broad muscular shoulder tapering to a sleek curved wingtip
    // Plus subtle humpback leading-edge tubercles!
    const tubercle = Math.sin(w * Math.PI * 7.0) * 0.045 * Math.sin(w * Math.PI)
    const chord = (0.98 * (1.0 - Math.pow(w, 1.65)) + 0.14 * Math.sin(w * Math.PI)) + tubercle
    const thickness = 0.36 * Math.pow(1.0 - w, 1.15) + 0.04

    // Slight hydrofoil dihedral tilt so the wing looks sleek from both front and side
    const pitchAngle = -0.14 + w * 0.12

    for (let j = 0; j <= ringSegs; j++) {
      const frac = j / ringSegs
      const a = frac * Math.PI * 2.0
      const cosA = Math.cos(a) // +1 leading edge, -1 trailing edge
      const sinA = Math.sin(a) // +1 top surface, -1 bottom surface

      // Streamlined hydrofoil cross-section (rounder leading edge, sharper trailing edge)
      const localX = cosA * chord
      const pinch = cosA < 0 ? 0.72 : 1.0
      const localY = sinA * thickness * pinch

      // Apply slight wing pitch
      const rx = localX * Math.cos(pitchAngle) - localY * Math.sin(pitchAngle)
      const ry = localX * Math.sin(pitchAngle) + localY * Math.cos(pitchAngle)

      positions.push(cx + rx, cy + ry, cz)
      uvs.push(w, frac)
      // Lock root vertices (w <= 0.18 inside torso) strictly to shoulder spine wave!
      spineTs.push(shoulderT)
      wingTs.push(Math.max(0, (w - 0.14) / 0.86))
      wingSides.push(side)
    }
  }

  for (let i = 0; i < spanSegs; i++) {
    for (let j = 0; j < ringSegs; j++) {
      const a = i * (ringSegs + 1) + j
      const b = (i + 1) * (ringSegs + 1) + j
      const c = (i + 1) * (ringSegs + 1) + (j + 1)
      const d = i * (ringSegs + 1) + (j + 1)
      if (side > 0) {
        indices.push(a, d, b)
        indices.push(b, d, c)
      } else {
        indices.push(a, b, d)
        indices.push(b, c, d)
      }
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('aSpineT', new THREE.Float32BufferAttribute(spineTs, 1))
  geo.setAttribute('aWingT', new THREE.Float32BufferAttribute(wingTs, 1))
  geo.setAttribute('aWingSide', new THREE.Float32BufferAttribute(wingSides, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Closed 3D orbital curve encircling the Deep-Ocean Planet with guaranteed clearance
 * from every celestial body, ring, and coral reef.
 */
function buildWhaleOrbitCurve(): THREE.CatmullRomCurve3 {
  const [ox, oy, oz] = CELESTIAL_LAYOUT.oceanPlanet.center
  const pts = [
    new THREE.Vector3(ox + 3.9, oy + 4.1, oz + 5.4), // Hero front-center ascending past crescent
    new THREE.Vector3(ox + 7.9, oy + 5.4, oz + 1.5), // Sweeping high-right
    new THREE.Vector3(ox + 6.8, oy + 3.5, oz - 4.6), // Banking smoothly around back-right
    new THREE.Vector3(ox + 0.4, oy + 2.3, oz - 7.1), // Gliding behind & above ocean planet
    new THREE.Vector3(ox - 6.5, oy + 2.1, oz - 3.8), // Rounding far-left side of sphere
    new THREE.Vector3(ox - 6.0, oy + 2.0, oz + 3.4), // Sweeping around front-left above rings
  ]
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5)
}

interface CosmicWhaleProps {
  swimEnabled: boolean
  breachTrigger: number
  whaleWorldPosRef: React.RefObject<THREE.Vector3>
  whaleForwardRef: React.RefObject<THREE.Vector3>
  onWhaleClick?: (worldPos: THREE.Vector3) => void
}

export function CosmicWhale({
  swimEnabled,
  breachTrigger,
  whaleWorldPosRef,
  whaleForwardRef,
  onWhaleClick,
}: CosmicWhaleProps) {
  const whaleRootRef = useRef<THREE.Group | null>(null)
  const breachTimerRef = useRef(0)
  const orbitTimeRef = useRef(0)

  const bodyGeo = useMemo(() => buildWhaleBodyGeometry(), [])
  const flukeGeo = useMemo(() => buildHorizontalFlukeGeometry(), [])
  const rightWingGeo = useMemo(() => buildSideWingGeometry(1), [])
  const leftWingGeo = useMemo(() => buildSideWingGeometry(-1), [])
  const orbitCurve = useMemo(() => buildWhaleOrbitCurve(), [])

  const bodyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSwimEnabled: { value: 1 },
          uBreachPulse: { value: 0 },
          uCurveBend: { value: -0.42 },
          uPartKind: { value: 0 },
        },
        vertexShader: WHALE_VERT,
        fragmentShader: WHALE_FRAG,
      }),
    [],
  )

  const wingMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSwimEnabled: { value: 1 },
          uBreachPulse: { value: 0 },
          uCurveBend: { value: -0.42 },
          uPartKind: { value: 1 },
        },
        vertexShader: WHALE_VERT,
        fragmentShader: WHALE_FRAG,
      }),
    [],
  )

  const flukeMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSwimEnabled: { value: 1 },
          uBreachPulse: { value: 0 },
          uCurveBend: { value: -0.42 },
          uPartKind: { value: 2 },
        },
        vertexShader: WHALE_VERT,
        fragmentShader: WHALE_FRAG,
      }),
    [],
  )

  useEffect(() => {
    if (breachTrigger > 0) {
      breachTimerRef.current = 1.0
    }
  }, [breachTrigger])

  useEffect(() => {
    return () => {
      bodyGeo.dispose()
      flukeGeo.dispose()
      rightWingGeo.dispose()
      leftWingGeo.dispose()
      bodyMat.dispose()
      wingMat.dispose()
      flukeMat.dispose()
    }
  }, [bodyGeo, flukeGeo, rightWingGeo, leftWingGeo, bodyMat, wingMat, flukeMat])

  const pos = useMemo(() => new THREE.Vector3(), [])
  const tangent = useMemo(() => new THREE.Vector3(), [])
  const worldUp = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const rightAxis = useMemo(() => new THREE.Vector3(), [])
  const upAxis = useMemo(() => new THREE.Vector3(), [])
  const basisMat = useMemo(() => new THREE.Matrix4(), [])
  const targetQuat = useMemo(() => new THREE.Quaternion(), [])
  const bankQuat = useMemo(() => new THREE.Quaternion(), [])
  const xAxis = useMemo(() => new THREE.Vector3(1, 0, 0), [])

  const eyeX = whaleSpineX(0.16)
  const eyeY = whaleSpineY(0.16) + 0.16

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.getElapsedTime()

    if (breachTimerRef.current > 0) {
      breachTimerRef.current = Math.max(0, breachTimerRef.current - dt * 0.55)
    }
    const breachEase = Math.sin(breachTimerRef.current * Math.PI)

    if (swimEnabled) {
      // Dynamic nature-documentary pace (~14s sweeping orbit around the Deep-Ocean Sphere!)
      const orbitSpeed = 0.072 + breachEase * 0.055
      orbitTimeRef.current = (orbitTimeRef.current + dt * orbitSpeed) % 1
    }

    const u = orbitTimeRef.current
    orbitCurve.getPointAt(u, pos)
    orbitCurve.getTangentAt(u, tangent).normalize()

    // Expressive documentary swim bobbing + Star Breach surge
    pos.y += Math.sin(t * 2.1) * 0.28 + breachEase * 1.25

    rightAxis.crossVectors(tangent, worldUp)
    if (rightAxis.lengthSq() < 0.0001) rightAxis.set(0, 0, 1)
    else rightAxis.normalize()
    upAxis.crossVectors(rightAxis, tangent).normalize()

    basisMat.makeBasis(tangent, upAxis, rightAxis)
    targetQuat.setFromRotationMatrix(basisMat)

    // Cinematic inward banking roll as the whale carves around the ocean sphere
    const dynamicBank = -0.22 - Math.sin(u * Math.PI * 2) * 0.12 - breachEase * 0.18
    bankQuat.setFromAxisAngle(xAxis, dynamicBank)
    targetQuat.multiply(bankQuat)

    if (whaleRootRef.current) {
      whaleRootRef.current.position.copy(pos)
      whaleRootRef.current.quaternion.copy(targetQuat)
    }

    whaleWorldPosRef.current.copy(pos)
    whaleForwardRef.current.copy(tangent)

    const swimVal = swimEnabled ? 1 : 0
    for (const mat of [bodyMat, wingMat, flukeMat]) {
      mat.uniforms.uTime.value = t
      mat.uniforms.uSwimEnabled.value = swimVal
      mat.uniforms.uBreachPulse.value = breachEase
      mat.uniforms.uCurveBend.value = -0.42
    }
  })

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    breachTimerRef.current = 1.0
    onWhaleClick?.(e.point.clone())
  }

  return (
    <group ref={whaleRootRef} onClick={handleClick}>
      {/* Main sculpted baleen whale body */}
      <mesh geometry={bodyGeo} material={bodyMat} />

      {/* True horizontal broad humpback tail flukes (embedded seamlessly into peduncle) */}
      <mesh geometry={flukeGeo} material={flukeMat} />

      {/* Seamless 3D lofted pectoral wings emerging from BOTH SIDES of the whale */}
      <mesh geometry={rightWingGeo} material={wingMat} />
      <mesh geometry={leftWingGeo} material={wingMat} />

      {/* Expressive glossy eyes seated snugly into the sculpted head */}
      <group position={[eyeX, eyeY, 1.3]}>
        <mesh>
          <sphereGeometry args={[0.26, 14, 14]} />
          <meshBasicMaterial color="#0e1226" />
        </mesh>
        <mesh position={[0.09, 0.08, 0.18]}>
          <sphereGeometry args={[0.105, 10, 10]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>

      <group position={[eyeX, eyeY, -1.3]}>
        <mesh>
          <sphereGeometry args={[0.26, 14, 14]} />
          <meshBasicMaterial color="#0e1226" />
        </mesh>
        <mesh position={[0.09, 0.08, -0.18]}>
          <sphereGeometry args={[0.105, 10, 10]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  )
}
