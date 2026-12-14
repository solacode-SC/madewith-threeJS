import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { CELESTIAL_LAYOUT, REEF_LAYOUT, type WhaleFeedingState } from './palette'

/**
 * Spine centerline height for t in [0 (snout), 1 (tail peduncle)].
 */
function whaleSpineY(t: number): number {
  return (
    Math.sin((1 - t) * Math.PI * 0.88) * 0.56 -
    Math.pow(t, 2.05) * 0.45 +
    (1 - t) * 0.28
  )
}

const WHALE_LENGTH = 12.6
const JAW_HINGE_T = 0.29

function whaleSpineX(t: number): number {
  return (0.48 - t) * WHALE_LENGTH
}

const JAW_HINGE_X = whaleSpineX(JAW_HINGE_T)
const JAW_HINGE_Y = whaleSpineY(JAW_HINGE_T) - 0.14

const WHALE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSwimEnabled;
  uniform float uBreachPulse;
  uniform float uCurveBend;
  uniform float uMouthOpen;
  uniform float uSwallowPouch;

  attribute float aSpineT;
  attribute float aWingT;
  attribute float aWingSide;
  attribute float aThroatMask;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vSpineT;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vSpineT = aSpineT;

    vec3 pos = position;
    vec3 n = normal;

    // Expandable ventral rorqual throat pleats ballooning outward during gulp & swallow
    if (aThroatMask > 0.001) {
      float puff = (uMouthOpen * 0.65 + uSwallowPouch * 0.68) * aThroatMask;
      pos.y -= puff * 0.88;
      pos.z += sign(pos.z) * puff * 0.34;
    }

    float swimAmp = mix(0.0, 1.0, uSwimEnabled);
    float t = clamp(aSpineT, 0.0, 1.18);
    float tailFlex = pow(t, 1.55);
    // Energetic, faster humpback fluke cadence
    float strokeSpeed = 4.35 + uBreachPulse * 2.4 + uMouthOpen * 1.8;

    float waveY = sin(t * 4.4 - uTime * strokeSpeed) * 0.92 * tailFlex * swimAmp;
    float waveZ = cos(t * 2.6 - uTime * strokeSpeed * 0.52) * 0.15 * tailFlex * swimAmp;
    float bendZ = (t - 0.34) * (t - 0.34) * uCurveBend;
    float archY = sin(clamp(t, 0.0, 1.0) * 3.14159) * uBreachPulse * 0.62;

    float wingEase = pow(clamp(aWingT, 0.0, 1.0), 1.35);
    float wingFlapY = sin(uTime * strokeSpeed * 0.68 - 0.65 - aWingT * 1.05) * 0.78 * wingEase * swimAmp;
    float wingSweepX = cos(uTime * strokeSpeed * 0.68 - 0.65) * 0.28 * wingEase * swimAmp;

    pos.y += waveY + archY + wingFlapY;
    pos.z += waveZ + bendZ;
    pos.x += wingSweepX;

    float dWave = cos(t * 4.4 - uTime * strokeSpeed) * 0.24 * tailFlex * swimAmp;
    n = normalize(vec3(n.x + dWave * 0.25, n.y, n.z));
    vNormal = normalize(mat3(modelMatrix) * n);

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const WHALE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uBreachPulse;
  uniform float uMouthOpen;
  uniform float uPartKind; // 0 = body/upper jaw, 1 = pectoral wing, 2 = horizontal fluke, 3 = baleen, 4 = lower jaw + tongue

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vSpineT;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p *= 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;

    vec3 lightDir = normalize(vec3(0.38, 0.90, 0.45));
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 halfDir = normalize(lightDir + viewDir);

    float ndl = dot(n, lightDir) * 0.5 + 0.5;
    float ndv = max(dot(n, viewDir), 0.0);
    float rim = pow(1.0 - ndv, 2.5);
    float spec = pow(max(dot(n, halfDir), 0.0), 32.0);

    // Part 3: Bright ivory-cream baleen filter curtains hanging from upper palate
    if (uPartKind > 2.5 && uPartKind < 3.5) {
      float bristles = sin(vUv.x * 190.0) * 0.5 + 0.5;
      vec3 baleenDark = vec3(0.32, 0.28, 0.26);
      vec3 baleenIvory = vec3(0.94, 0.90, 0.80);
      vec3 col = mix(baleenDark, baleenIvory, smoothstep(0.18, 0.82, bristles));
      col *= 0.65 + 0.52 * ndl;
      col += vec3(0.18, 0.65, 0.78) * uMouthOpen * 0.25;
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    // Part 4: Articulated Lower Jaw (outer pleated belly skin + inner rose-coral tongue & oral floor!)
    if (uPartKind > 3.5) {
      float isInnerFloor = smoothstep(0.55, 0.72, vUv.y);
      float pleats = sin(vUv.y * 80.0) * 0.5 + 0.5;
      vec3 outerChin = mix(vec3(0.14, 0.34, 0.48), vec3(0.84, 0.88, 0.92), smoothstep(0.08, 0.45, vUv.y));
      outerChin = mix(outerChin, vec3(0.24, 0.32, 0.44), smoothstep(0.70, 0.94, pleats) * 0.45);
      vec3 innerTongue = mix(vec3(0.42, 0.12, 0.20), vec3(0.76, 0.34, 0.42), smoothstep(0.15, 0.85, ndl));
      vec3 col = mix(outerChin * (0.58 + 0.52 * ndl), innerTongue, isInnerFloor);
      // Bioluminescent aqua gulp glow inside the wide-open mouth
      col += vec3(0.16, 0.68, 0.82) * isInnerFloor * uMouthOpen * 0.36;
      col += vec3(0.5, 0.9, 1.0) * spec * 0.22;
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    // Realistic oceanic humpback skin coloration with subtle cosmic bioluminescence
    vec3 cSnout  = vec3(0.08, 0.36, 0.48);
    vec3 cSlate  = vec3(0.10, 0.29, 0.46);
    vec3 cIndigo = vec3(0.15, 0.23, 0.46);
    vec3 cFluke  = vec3(0.24, 0.22, 0.50);

    float t = clamp(vSpineT, 0.0, 1.0);
    vec3 dorsalCol = mix(cSnout, cSlate, smoothstep(0.05, 0.34, t));
    dorsalCol = mix(dorsalCol, cIndigo, smoothstep(0.34, 0.68, t));
    dorsalCol = mix(dorsalCol, cFluke, smoothstep(0.68, 0.96, t));

    float mottle = fbm2(vec2(vUv.x * 16.0, vUv.y * 10.0));
    float microSkin = noise2(vec2(vUv.x * 58.0, vUv.y * 36.0));
    dorsalCol = mix(dorsalCol * 0.82, dorsalCol * 1.18, mottle);
    dorsalCol += vec3(0.06, 0.08, 0.09) * smoothstep(0.76, 0.94, microSkin) * 0.4;

    float cA = sin(vWorldPos.x * 1.45 - uTime * 2.1 + mottle * 2.2);
    float cB = cos(vWorldPos.z * 1.35 + uTime * 1.65 - vWorldPos.y * 0.6);
    float caustic = pow(clamp((cA * cB) * 0.5 + 0.5, 0.0, 1.0), 3.4);
    float topMask = smoothstep(0.08, 0.78, n.y);
    dorsalCol += vec3(0.16, 0.42, 0.48) * caustic * topMask * 0.62;

    float shade = 0.56 + 0.56 * smoothstep(0.08, 0.92, ndl);
    vec3 col = dorsalCol * shade;

    if (uPartKind < 0.5) {
      float bellyAngle = vUv.y;
      // Dark rosy upper palate inside the upper jaw when mouth opens!
      float isUpperPalate = (1.0 - smoothstep(0.26, 0.31, t)) * smoothstep(0.48, 0.62, bellyAngle);
      vec3 palateCol = vec3(0.32, 0.10, 0.18) * (0.6 + 0.45 * ndl) + vec3(0.14, 0.56, 0.68) * uMouthOpen * 0.25;

      float jawBoundary = 0.53 - 0.10 * smoothstep(0.0, 0.28, t) + 0.24 * smoothstep(0.44, 0.70, t);
      float bellyMask = smoothstep(jawBoundary - 0.03, jawBoundary + 0.03, bellyAngle) *
                        smoothstep(0.26, 0.32, t) *
                        (1.0 - smoothstep(0.58, 0.74, t));

      vec3 bellyLight = vec3(0.84, 0.88, 0.90);
      vec3 bellyShade = vec3(0.56, 0.62, 0.70);
      vec3 grooveDark = vec3(0.24, 0.30, 0.40);

      float pleats = sin(bellyAngle * 96.0 + mottle * 1.2) * 0.5 + 0.5;
      float pleatGroove = smoothstep(0.72, 0.95, pleats);
      vec3 bellyCol = mix(bellyShade, bellyLight, smoothstep(0.18, 0.86, ndl));
      bellyCol = mix(bellyCol, grooveDark, pleatGroove * 0.52);

      col = mix(col, bellyCol, bellyMask);
      col = mix(col, palateCol, isUpperPalate);
    } else if (uPartKind < 1.5) {
      vec3 wingTop = mix(vec3(0.10, 0.30, 0.46), vec3(0.16, 0.24, 0.48), vUv.x) * (0.85 + 0.3 * mottle);
      vec3 wingBot = mix(vec3(0.74, 0.80, 0.86), vec3(0.92, 0.95, 0.97), mottle);
      float underside = smoothstep(0.18, -0.32, n.y);
      col = mix(wingTop * shade, wingBot * (0.62 + 0.42 * ndl), underside * 0.85);
      col += vec3(0.16, 0.52, 0.62) * rim * vUv.x * 0.32;
    } else {
      float underside = smoothstep(0.12, -0.35, n.y);
      vec3 flukeBot = mix(vec3(0.22, 0.30, 0.46), vec3(0.85, 0.90, 0.94), smoothstep(0.36, 0.72, mottle));
      col = mix(col, flukeBot * (0.58 + 0.44 * ndl), underside * 0.82);
    }

    vec2 starGrid = floor(vec2(vUv.x * 36.0, vUv.y * 18.0));
    float rnd = hash21(starGrid);
    if (rnd > 0.90) {
      vec2 cellUv = fract(vec2(vUv.x * 36.0, vUv.y * 18.0)) - 0.5;
      float d = length(cellUv);
      float twinkle = 0.5 + 0.5 * sin(uTime * (2.4 + rnd * 3.0) + rnd * 40.0);
      float dotMask = smoothstep(0.19, 0.04, d) * twinkle;
      float dorsalOnly = uPartKind > 0.5 ? 0.65 : (1.0 - smoothstep(0.48, 0.62, vUv.y));
      vec3 starCol = rnd > 0.95 ? vec3(1.0, 0.95, 0.76) : vec3(0.72, 0.96, 1.0);
      col = mix(col, starCol, dotMask * dorsalOnly * 0.82);
    }

    col += vec3(0.66, 0.94, 1.0) * spec * (0.28 + 0.14 * caustic);
    float topRim = rim * smoothstep(-0.2, 0.8, n.y);
    vec3 rimCol = mix(vec3(0.45, 0.88, 1.0), vec3(1.0, 0.90, 0.62), uBreachPulse);
    col += rimCol * topRim * (0.34 + uBreachPulse * 0.5 + uMouthOpen * 0.22);

    if (uBreachPulse > 0.01) {
      float pulseBand = exp(-pow((t - (1.0 - uBreachPulse)) * 5.5, 2.0));
      col += vec3(0.55, 0.94, 1.0) * pulseBand * uBreachPulse * 0.72;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`

/**
 * Builds the main humpback whale torso + OPEN-BOTTOM UPPER JAW (rostrum & upper palate).
 * Forward of JAW_HINGE_T (0.29), the underside flattens up to the upper palate roof so the
 * separate articulated lower jaw can swing wide open by 53° with ZERO stretching walls!
 */
function buildWhaleBodyGeometry(): THREE.BufferGeometry {
  const lengthSegs = 92
  const radialSegs = 44

  const positions: number[] = []
  const uvs: number[] = []
  const spineTs: number[] = []
  const wingTs: number[] = []
  const wingSides: number[] = []
  const throatMasks: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs
    const x = whaleSpineX(t)
    const cy = whaleSpineY(t)

    let rx: number
    let ryTop: number
    let ryBot: number

    if (t < 0.29) {
      const u = t / 0.29
      const ease = Math.pow(Math.sin(u * Math.PI * 0.5), 0.66)
      rx = 0.09 + ease * 1.56
      ryTop = 0.07 + Math.pow(u, 0.56) * 1.15
      // Blend underside smoothly up to upper palate roof forward of jaw hinge!
      const closedBot = 0.08 + Math.pow(u, 0.74) * 1.72
      const hingeBlend = THREE.MathUtils.smoothstep(t, JAW_HINGE_T - 0.06, JAW_HINGE_T)
      ryBot = THREE.MathUtils.lerp(0.14, closedBot, hingeBlend)
    } else if (t < 0.64) {
      const u = (t - 0.29) / 0.35
      rx = THREE.MathUtils.lerp(1.65, 0.86, Math.pow(u, 1.18))
      ryTop = THREE.MathUtils.lerp(1.22, 0.86, u) + Math.sin(u * Math.PI) * 0.14
      ryBot = THREE.MathUtils.lerp(1.80, 0.68, Math.pow(u, 1.08))
    } else {
      const u = (t - 0.64) / 0.36
      const flare = Math.pow(Math.max(0, (u - 0.8) / 0.2), 2.0) * 0.24
      rx = THREE.MathUtils.lerp(0.86, 0.30, Math.pow(u, 0.86)) + flare
      ryTop = THREE.MathUtils.lerp(0.86, 0.26, Math.pow(u, 0.88)) + flare * 0.4
      ryBot = THREE.MathUtils.lerp(0.68, 0.22, Math.pow(u, 0.88)) + flare * 0.4
    }

    const dorsalFin = Math.exp(-Math.pow((t - 0.62) * 16.0, 2.0)) * 0.44
    const rostrumKnob =
      t > 0.03 && t < 0.23 ? Math.pow(Math.sin(t * 92.0) * 0.5 + 0.5, 4.0) * 0.05 : 0

    for (let j = 0; j <= radialSegs; j++) {
      const frac = j / radialSegs
      const angle = frac * Math.PI * 2.0
      const sinA = Math.sin(angle)
      const cosA = Math.cos(angle)

      const ry = cosA >= 0 ? ryTop : ryBot
      let localY = cosA * ry
      const localZ = sinA * rx

      if (cosA > 0.65) {
        const ridgeWeight = Math.pow((cosA - 0.65) / 0.35, 1.5)
        localY += dorsalFin * ridgeWeight + rostrumKnob * ridgeWeight
      }
      if (t < 0.24 && cosA > 0.18) {
        localY *= 0.88
      }

      const tThroat =
        THREE.MathUtils.smoothstep(t, 0.27, 0.36) *
        (1.0 - THREE.MathUtils.smoothstep(t, 0.48, 0.62))
      const yThroat = THREE.MathUtils.smoothstep(-cosA, 0.22, 0.72)
      const throatMask = tThroat * yThroat

      positions.push(x, cy + localY, localZ)
      const vSym = Math.abs(frac - 0.5) * 2.0
      uvs.push(t, 1.0 - vSym)
      spineTs.push(t)
      wingTs.push(0)
      wingSides.push(0)
      throatMasks.push(throatMask)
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
  geo.setAttribute('aThroatMask', new THREE.Float32BufferAttribute(throatMasks, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds the separate articulated 3D Lower Jaw (mandible scoop + pleated throat pouch + coral tongue floor)
 * in jaw-hinge local coordinates so rotating it around Z by -0.92 rad physically opens the whale's mouth wide!
 */
function buildLowerJawGeometry(): THREE.BufferGeometry {
  const lengthSegs = 28
  const radialSegs = 28

  const positions: number[] = []
  const uvs: number[] = []
  const spineTs: number[] = []
  const zeros: number[] = []
  const throatMasks: number[] = []
  const indices: number[] = []

  const tStart = 0.008
  const tEnd = JAW_HINGE_T + 0.045

  for (let i = 0; i <= lengthSegs; i++) {
    const s = i / lengthSegs
    const t = THREE.MathUtils.lerp(tStart, tEnd, s)
    const u = Math.min(1.0, t / 0.29)
    const ease = Math.pow(Math.sin(u * Math.PI * 0.5), 0.66)

    const rx = 0.09 + ease * 1.54
    const ryBot = 0.14 + Math.pow(u, 0.74) * 1.66
    const x = whaleSpineX(t) - JAW_HINGE_X
    const cy = whaleSpineY(t) - JAW_HINGE_Y

    for (let j = 0; j <= radialSegs; j++) {
      const frac = j / radialSegs
      const angle = frac * Math.PI * 2.0
      const sinA = Math.sin(angle)
      const cosA = Math.cos(angle)

      // Bottom semicircle forms the curved outer mandible & pleated throat;
      // Top semicircle dips slightly concave to form the rosy oral cavity & tongue!
      let localY: number
      if (cosA <= 0) {
        localY = cosA * ryBot
      } else {
        // Concave tongue/floor dipping cleanly below the lip rim
        localY = -Math.sin(cosA * Math.PI * 0.5) * ryBot * 0.32 - 0.06
      }
      const localZ = sinA * rx * (cosA > 0 ? 0.88 : 1.0)

      // Throat pouch expands downward on the lower mandible underside during lunge gulps
      const throatW =
        cosA < -0.25 ? THREE.MathUtils.smoothstep(s, 0.15, 0.72) * THREE.MathUtils.smoothstep(-cosA, 0.25, 0.85) : 0

      positions.push(x, cy + localY, localZ)
      // uv.y > 0.65 encodes the inner oral floor/tongue for WHALE_FRAG Part 4
      const vCoord = cosA > 0 ? 0.75 + cosA * 0.25 : (1.0 + cosA) * 0.55
      uvs.push(s, vCoord)
      spineTs.push(0.18) // Keep jaw rigid relative to hinge (no wild tail wave)
      zeros.push(0)
      throatMasks.push(throatW)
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
  geo.setAttribute('aWingT', new THREE.Float32BufferAttribute(zeros, 1))
  geo.setAttribute('aWingSide', new THREE.Float32BufferAttribute(zeros, 1))
  geo.setAttribute('aThroatMask', new THREE.Float32BufferAttribute(throatMasks, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds bright ivory-cream baleen filter curtains hanging along both sides of the upper jaw!
 */
function buildBaleenMouthGeometry(): THREE.BufferGeometry {
  const segs = 32
  const positions: number[] = []
  const uvs: number[] = []
  const spineTs: number[] = []
  const zeros: number[] = []
  const indices: number[] = []

  for (const side of [1, -1]) {
    const baseVertex = positions.length / 3
    for (let i = 0; i <= segs; i++) {
      const u = i / segs
      const t = 0.02 + u * 0.24
      const x = whaleSpineX(t)
      const cy = whaleSpineY(t)
      const ease = Math.pow(Math.sin((t / 0.29) * Math.PI * 0.5), 0.66)
      const zWidth = (0.06 + ease * 1.28) * side
      const topY = cy - 0.02
      const botY = cy - (0.45 + Math.sin(u * Math.PI) * 0.72)

      positions.push(x, topY, zWidth)
      uvs.push(u, 1.0)
      spineTs.push(t)
      zeros.push(0)

      positions.push(x, botY, zWidth * 0.88)
      uvs.push(u, 0.2)
      spineTs.push(t)
      zeros.push(0)
    }

    for (let i = 0; i < segs; i++) {
      const a = baseVertex + i * 2
      const b = a + 1
      const c = a + 2
      const d = a + 3
      indices.push(a, b, c, b, d, c)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('aSpineT', new THREE.Float32BufferAttribute(spineTs, 1))
  geo.setAttribute('aWingT', new THREE.Float32BufferAttribute(zeros, 1))
  geo.setAttribute('aWingSide', new THREE.Float32BufferAttribute(zeros, 1))
  geo.setAttribute('aThroatMask', new THREE.Float32BufferAttribute(zeros, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildHorizontalFlukeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(1.08, 0.28)
  shape.bezierCurveTo(0.45, 1.08, -0.45, 2.65, -1.85, 3.7)
  shape.bezierCurveTo(-1.46, 2.25, -0.98, 0.92, -0.42, 0.16)
  shape.lineTo(-0.16, 0)
  shape.lineTo(-0.42, -0.16)
  shape.bezierCurveTo(-0.98, -0.92, -1.46, -2.25, -1.85, -3.7)
  shape.bezierCurveTo(-0.45, -2.65, 0.45, -1.08, 1.08, -0.28)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.09,
    bevelSegments: 3,
    curveSegments: 24,
  })
  geo.translate(0, 0, -0.12)
  geo.rotateX(Math.PI / 2)

  const anchorX = whaleSpineX(0.96)
  const anchorY = whaleSpineY(0.98)
  geo.translate(anchorX, anchorY, 0)

  const pos = geo.attributes.position
  const spineTs = new Float32Array(pos.count)
  const zeros = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i)
    spineTs[i] = THREE.MathUtils.clamp(0.48 - px / WHALE_LENGTH, 0.92, 1.15)
  }
  geo.setAttribute('aSpineT', new THREE.BufferAttribute(spineTs, 1))
  geo.setAttribute('aWingT', new THREE.BufferAttribute(zeros, 1))
  geo.setAttribute('aWingSide', new THREE.BufferAttribute(zeros, 1))
  geo.setAttribute('aThroatMask', new THREE.BufferAttribute(zeros, 1))
  geo.computeVertexNormals()
  return geo
}

function buildSideWingGeometry(side: 1 | -1): THREE.BufferGeometry {
  const spanSegs = 26
  const ringSegs = 18

  const positions: number[] = []
  const uvs: number[] = []
  const spineTs: number[] = []
  const wingTs: number[] = []
  const wingSides: number[] = []
  const zeros: number[] = []
  const indices: number[] = []

  const shoulderT = 0.37
  const baseX = whaleSpineX(shoulderT)
  const baseY = whaleSpineY(shoulderT) - 0.38
  const startZ = side * 0.82
  const wingSpan = 4.45

  for (let i = 0; i <= spanSegs; i++) {
    const w = i / spanSegs
    const cx = baseX - Math.pow(w, 1.15) * 2.55
    const cy = baseY - Math.pow(w, 1.35) * 1.12 + Math.sin(w * Math.PI * 0.85) * 0.24
    const cz = startZ + side * (w * wingSpan)

    const tubercle = Math.sin(w * Math.PI * 9.0) * 0.06 * Math.sin(w * Math.PI)
    const chord = 0.98 * (1.0 - Math.pow(w, 1.65)) + 0.14 * Math.sin(w * Math.PI) + tubercle
    const thickness = 0.36 * Math.pow(1.0 - w, 1.15) + 0.04
    const pitchAngle = -0.14 + w * 0.12

    for (let j = 0; j <= ringSegs; j++) {
      const frac = j / ringSegs
      const a = frac * Math.PI * 2.0
      const cosA = Math.cos(a)
      const sinA = Math.sin(a)

      const localX = cosA * chord
      const pinch = cosA < 0 ? 0.72 : 1.0
      const localY = sinA * thickness * pinch

      const rx = localX * Math.cos(pitchAngle) - localY * Math.sin(pitchAngle)
      const ry = localX * Math.sin(pitchAngle) + localY * Math.cos(pitchAngle)

      positions.push(cx + rx, cy + ry, cz)
      uvs.push(w, frac)
      spineTs.push(shoulderT)
      wingTs.push(Math.max(0, (w - 0.14) / 0.86))
      wingSides.push(side)
      zeros.push(0)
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
  geo.setAttribute('aThroatMask', new THREE.Float32BufferAttribute(zeros, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Shared grand planetary whale voyage curve — exported so CosmicFishSchools can place
 * rich bait-ball fish shoals directly along the whale's cosmic path!
 */
export function buildWhaleCruiseCurve(): THREE.CatmullRomCurve3 {
  const pts = [
    new THREE.Vector3(-6.0, -1.0, 8.2),
    new THREE.Vector3(7.5, 1.8, 6.2),
    new THREE.Vector3(18.5, 3.6, -5.5),
    new THREE.Vector3(27.0, 2.8, -22.5),
    new THREE.Vector3(33.0, 5.0, -37.0),
    new THREE.Vector3(24.5, 11.4, -42.5),
    new THREE.Vector3(11.2, 14.2, -26.5),
    new THREE.Vector3(-2.5, 9.2, -22.0),
    new THREE.Vector3(-14.2, 9.6, -40.0),
    new THREE.Vector3(-26.8, 6.2, -32.8),
    new THREE.Vector3(-24.0, 1.2, -15.5),
    new THREE.Vector3(-17.0, -1.4, 2.0),
  ]
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5)
}

interface CosmicWhaleProps {
  swimEnabled: boolean
  breachTrigger: number
  feedTrigger: number
  whaleWorldPosRef: React.RefObject<THREE.Vector3>
  whaleForwardRef: React.RefObject<THREE.Vector3>
  feedingStateRef: React.RefObject<WhaleFeedingState>
  onWhaleClick?: (worldPos: THREE.Vector3) => void
}

export function CosmicWhale({
  swimEnabled,
  breachTrigger,
  feedTrigger,
  whaleWorldPosRef,
  whaleForwardRef,
  feedingStateRef,
  onWhaleClick,
}: CosmicWhaleProps) {
  const whaleRootRef = useRef<THREE.Group | null>(null)
  const lowerJawRef = useRef<THREE.Group | null>(null)
  const breachTimerRef = useRef(0)
  const manualLungeRef = useRef(0)
  const mouthOpenRef = useRef(0)
  const swallowPouchRef = useRef(0)
  const orbitTimeRef = useRef(0)

  const currentPosRef = useRef(new THREE.Vector3(-6.0, -1.0, 8.2))
  const currentDirRef = useRef(new THREE.Vector3(0.92, 0.18, -0.15).normalize())

  const celestialObstacles = useMemo(
    () => [
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.oceanPlanet.center),
        minDist: CELESTIAL_LAYOUT.oceanPlanet.ringOuterRadius + 2.8,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.terracottaPlanet.center),
        minDist: CELESTIAL_LAYOUT.terracottaPlanet.radius + 3.4,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.crescentMoon.center),
        minDist: CELESTIAL_LAYOUT.crescentMoon.radius + 3.4,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.lowerCoralPlanet.center),
        minDist: CELESTIAL_LAYOUT.lowerCoralPlanet.ringOuterRadius + 2.8,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.farGasGiant.center),
        minDist: CELESTIAL_LAYOUT.farGasGiant.radius + 4.0,
      },
    ],
    [],
  )
  const avoidVec = useMemo(() => new THREE.Vector3(), [])

  const bodyGeo = useMemo(() => buildWhaleBodyGeometry(), [])
  const lowerJawGeo = useMemo(() => buildLowerJawGeometry(), [])
  const baleenGeo = useMemo(() => buildBaleenMouthGeometry(), [])
  const flukeGeo = useMemo(() => buildHorizontalFlukeGeometry(), [])
  const rightWingGeo = useMemo(() => buildSideWingGeometry(1), [])
  const leftWingGeo = useMemo(() => buildSideWingGeometry(-1), [])
  const cruiseCurve = useMemo(() => buildWhaleCruiseCurve(), [])

  const makeMat = (partKind: number, doubleSide = false) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSwimEnabled: { value: 1 },
        uBreachPulse: { value: 0 },
        uCurveBend: { value: -0.32 },
        uMouthOpen: { value: 0 },
        uSwallowPouch: { value: 0 },
        uPartKind: { value: partKind },
      },
      vertexShader: WHALE_VERT,
      fragmentShader: WHALE_FRAG,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    })

  const bodyMat = useMemo(() => makeMat(0, true), [])
  const wingMat = useMemo(() => makeMat(1, false), [])
  const flukeMat = useMemo(() => makeMat(2, false), [])
  const baleenMat = useMemo(() => makeMat(3, true), [])
  const jawMat = useMemo(() => makeMat(4, true), [])

  useEffect(() => {
    if (breachTrigger > 0) {
      breachTimerRef.current = 1.0
    }
  }, [breachTrigger])

  useEffect(() => {
    if (feedTrigger > 0) {
      manualLungeRef.current = 3.2
    }
  }, [feedTrigger])

  useEffect(() => {
    return () => {
      bodyGeo.dispose()
      lowerJawGeo.dispose()
      baleenGeo.dispose()
      flukeGeo.dispose()
      rightWingGeo.dispose()
      leftWingGeo.dispose()
      bodyMat.dispose()
      wingMat.dispose()
      flukeMat.dispose()
      baleenMat.dispose()
      jawMat.dispose()
    }
  }, [
    bodyGeo,
    lowerJawGeo,
    baleenGeo,
    flukeGeo,
    rightWingGeo,
    leftWingGeo,
    bodyMat,
    wingMat,
    flukeMat,
    baleenMat,
    jawMat,
  ])

  const cruisePos = useMemo(() => new THREE.Vector3(), [])
  const cruiseTan = useMemo(() => new THREE.Vector3(), [])
  const desiredDir = useMemo(() => new THREE.Vector3(), [])
  const toPrey = useMemo(() => new THREE.Vector3(), [])
  const worldUp = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const rightAxis = useMemo(() => new THREE.Vector3(), [])
  const upAxis = useMemo(() => new THREE.Vector3(), [])
  const basisMat = useMemo(() => new THREE.Matrix4(), [])
  const targetQuat = useMemo(() => new THREE.Quaternion(), [])
  const bankQuat = useMemo(() => new THREE.Quaternion(), [])
  const xAxis = useMemo(() => new THREE.Vector3(1, 0, 0), [])
  const mouthLocal = useMemo(
    () => new THREE.Vector3(whaleSpineX(0.06), whaleSpineY(0.06) - 0.52, 0),
    [],
  )
  const mouthWorld = useMemo(() => new THREE.Vector3(), [])

  const eyeX = whaleSpineX(0.18)
  const eyeY = whaleSpineY(0.18) + 0.24

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.getElapsedTime()

    if (breachTimerRef.current > 0) {
      breachTimerRef.current = Math.max(0, breachTimerRef.current - dt * 0.55)
    }
    if (manualLungeRef.current > 0) {
      manualLungeRef.current = Math.max(0, manualLungeRef.current - dt)
    }
    const breachEase = Math.sin(breachTimerRef.current * Math.PI)
    const feedState = feedingStateRef.current

    // 1. Faster, dynamic grand planetary voyage (~22s full tour around all planets & seagrass!)
    if (swimEnabled) {
      const lungeBoost = mouthOpenRef.current * 0.014 + breachEase * 0.022
      orbitTimeRef.current = (orbitTimeRef.current + dt * (0.044 + lungeBoost)) % 1
    }

    const u = orbitTimeRef.current
    cruiseCurve.getPointAt(u, cruisePos)
    cruiseCurve.getTangentAt(u, cruiseTan).normalize()
    cruisePos.y += Math.sin(t * 2.1) * 0.36 + breachEase * 1.45

    // 2. Active Hunting & Dramatic Wide-Open Jaw Feeding Behavior!
    let wantMouthOpen = 0.0
    if (feedState.hasPreyTarget && swimEnabled) {
      toPrey.subVectors(feedState.preyTargetPos, currentPosRef.current)
      const preyDist = toPrey.length()
      if (preyDist > 0.4 && preyDist < 18.0) {
        toPrey.divideScalar(preyDist)
        const aheadDot = toPrey.dot(currentDirRef.current)
        if (aheadDot > 0.12 || manualLungeRef.current > 0.1) {
          const chaseStrength = manualLungeRef.current > 0.1 ? 0.58 : 0.36
          cruisePos.lerp(
            feedState.preyTargetPos,
            chaseStrength * Math.min(1, 10.0 / Math.max(2.5, preyDist)),
          )
          // Open lower jaw wide as whale closes in on fish!
          if (preyDist < 13.5) {
            wantMouthOpen = THREE.MathUtils.clamp((13.5 - preyDist) / 4.8, 0.35, 1.0)
          }
        }
      }
    }

    // Also open jaw wide whenever fish are right in front of snout, on manual lunge, or on natural feeding surges
    if (manualLungeRef.current > 0.15) {
      wantMouthOpen = 1.0
    } else if (feedState.preyDensity >= 1) {
      wantMouthOpen = Math.max(wantMouthOpen, Math.min(1.0, 0.55 + feedState.preyDensity * 0.25))
    } else if (swimEnabled) {
      // Rhythmic filter-feeding gulp wave so the whale clearly opens wide & feeds regularly!
      const cycle = (t % 5.2) / 5.2
      if (cycle > 0.42 && cycle < 0.82) {
        wantMouthOpen = Math.max(wantMouthOpen, Math.sin(((cycle - 0.42) / 0.40) * Math.PI) * 0.92)
      }
    }

    // Crisp, expressive hydraulic jaw drop & close
    const jawRate = wantMouthOpen > mouthOpenRef.current ? 6.5 : 3.2
    mouthOpenRef.current += (wantMouthOpen - mouthOpenRef.current) * (1 - Math.exp(-jawRate * dt))

    // Physically swing the separate 3D lower jaw wide open up to 53 degrees (-0.92 rad)!
    if (lowerJawRef.current) {
      lowerJawRef.current.rotation.z = -mouthOpenRef.current * 0.92
    }

    // Throat swallow pouch swells visibly right after swallowing fish
    const targetSwallow =
      feedState.lastEatAge >= 0 && feedState.lastEatAge < 1.5
        ? Math.sin((feedState.lastEatAge / 1.5) * Math.PI)
        : 0
    swallowPouchRef.current +=
      (targetSwallow - swallowPouchRef.current) * (1 - Math.exp(-6.0 * dt))

    if (cruisePos.y < REEF_LAYOUT.floatFloorY + 1.6) {
      cruisePos.y = REEF_LAYOUT.floatFloorY + 1.6
    }
    for (let k = 0; k < celestialObstacles.length; k++) {
      const obs = celestialObstacles[k]
      avoidVec.subVectors(cruisePos, obs.center)
      const dist = avoidVec.length()
      if (dist < obs.minDist) {
        if (dist < 0.001) avoidVec.set(0, 1, 0)
        else avoidVec.divideScalar(dist)
        cruisePos.copy(obs.center).addScaledVector(avoidVec, obs.minDist)
      }
    }

    if (swimEnabled) {
      const posAlpha = 1 - Math.exp(-4.2 * dt)
      desiredDir.subVectors(cruisePos, currentPosRef.current)
      if (desiredDir.lengthSq() > 0.08) {
        desiredDir.normalize()
        currentDirRef.current.lerp(desiredDir, 1 - Math.exp(-4.0 * dt)).normalize()
      } else {
        currentDirRef.current.lerp(cruiseTan, 1 - Math.exp(-3.4 * dt)).normalize()
      }
      currentPosRef.current.lerp(cruisePos, posAlpha)
    }

    rightAxis.crossVectors(currentDirRef.current, worldUp)
    if (rightAxis.lengthSq() < 0.0001) rightAxis.set(0, 0, 1)
    else rightAxis.normalize()
    upAxis.crossVectors(rightAxis, currentDirRef.current).normalize()

    basisMat.makeBasis(currentDirRef.current, upAxis, rightAxis)
    targetQuat.setFromRotationMatrix(basisMat)

    const turnRoll = -0.18 - Math.sin(u * Math.PI * 2) * 0.16 - breachEase * 0.22
    bankQuat.setFromAxisAngle(xAxis, turnRoll)
    targetQuat.multiply(bankQuat)

    if (whaleRootRef.current) {
      whaleRootRef.current.position.copy(currentPosRef.current)
      whaleRootRef.current.quaternion.copy(targetQuat)
    }

    whaleWorldPosRef.current.copy(currentPosRef.current)
    whaleForwardRef.current.copy(currentDirRef.current)

    mouthWorld.copy(mouthLocal).applyQuaternion(targetQuat).add(currentPosRef.current)
    feedState.mouthPos.copy(mouthWorld)
    feedState.mouthForward.copy(currentDirRef.current)
    feedState.mouthOpen = mouthOpenRef.current
    if (feedState.lastEatAge >= 0) {
      feedState.lastEatAge += dt
      if (feedState.lastEatAge > 2.2) feedState.lastEatAge = -1
    }

    const swimVal = swimEnabled ? 1 : 0
    for (const mat of [bodyMat, wingMat, flukeMat, baleenMat, jawMat]) {
      mat.uniforms.uTime.value = t
      mat.uniforms.uSwimEnabled.value = swimVal
      mat.uniforms.uBreachPulse.value = breachEase
      mat.uniforms.uMouthOpen.value = mouthOpenRef.current
      mat.uniforms.uSwallowPouch.value = swallowPouchRef.current
      mat.uniforms.uCurveBend.value = -0.32
    }
  })

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    breachTimerRef.current = 1.0
    manualLungeRef.current = 3.2
    onWhaleClick?.(e.point.clone())
  }

  return (
    <group ref={whaleRootRef} onClick={handleClick} name="cosmic-humpback-whale">
      {/* Main humpback torso + open-bottom upper rostrum */}
      <mesh geometry={bodyGeo} material={bodyMat} />

      {/* Bright Ivory Baleen Filter Curtains hanging cleanly inside the upper jaw */}
      <mesh geometry={baleenGeo} material={baleenMat} />

      {/* REAL PHYSICALLY HINGED 3D LOWER JAW (swings wide open up to 53° to swallow fish!) */}
      <group ref={lowerJawRef} position={[JAW_HINGE_X, JAW_HINGE_Y, 0]}>
        <mesh geometry={lowerJawGeo} material={jawMat} />
      </group>

      {/* Broad horizontal scalloped humpback tail flukes */}
      <mesh geometry={flukeGeo} material={flukeMat} />

      {/* Long tubercled humpback pectoral flippers */}
      <mesh geometry={rightWingGeo} material={wingMat} />
      <mesh geometry={leftWingGeo} material={wingMat} />

      {/* Realistic glossy whale eyes */}
      <group position={[eyeX, eyeY, 1.3]}>
        <mesh>
          <sphereGeometry args={[0.22, 20, 20]} />
          <meshBasicMaterial color="#09101f" />
        </mesh>
        <mesh position={[0.08, 0.07, 0.16]}>
          <sphereGeometry args={[0.072, 12, 12]} />
          <meshBasicMaterial color="#e8faff" />
        </mesh>
      </group>

      <group position={[eyeX, eyeY, -1.3]}>
        <mesh>
          <sphereGeometry args={[0.22, 20, 20]} />
          <meshBasicMaterial color="#09101f" />
        </mesh>
        <mesh position={[0.08, 0.07, -0.16]}>
          <sphereGeometry args={[0.072, 12, 12]} />
          <meshBasicMaterial color="#e8faff" />
        </mesh>
      </group>
    </group>
  )
}
