import { useEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { CELESTIAL_LAYOUT, REEF_LAYOUT, type WhaleFeedingState } from './palette'
import { getGroundHeight } from './CosmicReef'

/**
 * Spine centerline height for t in [0 (snout), 1 (tail peduncle)].
 */
function whaleSpineY(t: number): number {
  return (
    Math.sin((1 - t) * Math.PI * 0.88) * 0.52 -
    Math.pow(t, 2.05) * 0.44 +
    (1 - t) * 0.24
  )
}

const WHALE_LENGTH = 12.6
const JAW_HINGE_T = 0.295

function whaleSpineX(t: number): number {
  return (0.48 - t) * WHALE_LENGTH
}

const JAW_HINGE_X = whaleSpineX(JAW_HINGE_T)
const JAW_HINGE_Y = whaleSpineY(JAW_HINGE_T) - 0.12

/**
 * Shared whale vertex shader:
 * - Skull & jaw (t <= 0.30) stay anatomically rigid so upper lip, lower mandible,
 *   baleen racks, cheek membranes, and eyes NEVER drift or separate!
 * - Smooth vertical fluke propulsion wave & hydrodynamic turning bend start cleanly
 *   behind the rigid cranium (bodyT = max(0, (t - 0.30) / 0.70)).
 */
const WHALE_VERT = /* glsl */ `
  uniform float uSimTime;
  uniform float uSwimPhase;
  uniform float uSwimEnabled;
  uniform float uBreachPulse;
  uniform float uCurveBend;
  uniform float uMouthOpen;
  uniform float uSwallowPouch;
  uniform vec2 uJawHinge;

  attribute float aSpineT;
  attribute float aWingT;
  attribute float aWingSide;
  attribute float aThroatMask;
  attribute float aJawFollow;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vSpineT;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vSpineT = aSpineT;

    vec3 pos = position;
    vec3 n = normal;

    // Seamless hydraulic jaw-corner membrane & baleen tip unfurl (glued to upper lip & rotating mandible!)
    if (aJawFollow > 0.001) {
      float angle = -uMouthOpen * 0.86 * aJawFollow;
      float ca = cos(angle);
      float sa = sin(angle);
      vec2 rel = pos.xy - uJawHinge;
      pos.x = uJawHinge.x + rel.x * ca - rel.y * sa;
      pos.y = uJawHinge.y + rel.x * sa + rel.y * ca;
      n = normalize(vec3(n.x * ca - n.y * sa, n.x * sa + n.y * ca, n.z));
    }

    // Expandable ventral rorqual throat pleats ballooning smoothly during lunge & swallow
    if (aThroatMask > 0.001) {
      float puff = (uMouthOpen * 0.52 + uSwallowPouch * 0.65) * aThroatMask;
      pos.y -= puff * 0.72;
      pos.z += sign(pos.z) * puff * 0.24;
    }

    float swimAmp = mix(0.0, 1.0, uSwimEnabled);
    float t = clamp(aSpineT, 0.0, 1.18);
    // Rigid skull/jaw (t <= 0.30), smooth muscular propulsion from mid-body through flukes!
    float bodyT = clamp((t - 0.30) / 0.70, 0.0, 1.25);
    float tailFlex = pow(bodyT, 1.55);

    // Continuous accumulated uSwimPhase guarantees zero phase-jump jitter at any speed or lunge!
    float waveY = sin(bodyT * 4.1 - uSwimPhase) * 0.96 * tailFlex * swimAmp;
    float waveZ = cos(bodyT * 2.5 - uSwimPhase * 0.5) * 0.14 * tailFlex * swimAmp;
    // Dynamic lateral body curvature matching actual turning direction (uCurveBend)
    float bendZ = bodyT * bodyT * uCurveBend;
    float archY = sin(clamp(bodyT, 0.0, 1.0) * 3.14159) * uBreachPulse * 0.55;

    // Graceful hydrodynamic pectoral wing sweep & lift
    float wingEase = pow(clamp(aWingT, 0.0, 1.0), 1.35);
    float wingFlapY = sin(uSwimPhase * 0.65 - 0.6 - aWingT * 1.0) * 0.74 * wingEase * swimAmp;
    float wingSweepX = cos(uSwimPhase * 0.65 - 0.6) * 0.26 * wingEase * swimAmp;

    pos.y += waveY + archY + wingFlapY;
    pos.z += waveZ + bendZ;
    pos.x += wingSweepX;

    float dWave = cos(bodyT * 4.1 - uSwimPhase) * 0.26 * tailFlex * swimAmp;
    n = normalize(vec3(n.x + dWave * 0.24, n.y, n.z));
    vNormal = normalize(mat3(modelMatrix) * n);

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const WHALE_FRAG = /* glsl */ `
  uniform float uSimTime;
  uniform float uBreachPulse;
  uniform float uMouthOpen;
  // 0 = body & upper rostrum, 1 = pectoral wing, 2 = horizontal fluke,
  // 3 = sculpted baleen rack plates, 4 = articulated lower jaw & tongue, 5 = deep throat & mouth corners
  uniform float uPartKind;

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
    float spec = pow(max(dot(n, halfDir), 0.0), 34.0);

    // Part 5: Deep warm cavernous oral throat & flexible corner gum membrane
    if (uPartKind > 4.5) {
      float depthShade = smoothstep(0.0, 0.85, vUv.y);
      vec3 deepThroat = vec3(0.11, 0.03, 0.07);
      vec3 innerGum   = vec3(0.36, 0.11, 0.18);
      vec3 col = mix(deepThroat, innerGum, depthShade * (0.45 + 0.55 * ndl));
      col += vec3(0.10, 0.42, 0.54) * uMouthOpen * depthShade * 0.22;
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    // Part 3: Anatomically shaded Humpback Baleen Filter Plates (fine fibrous comb + dark inner shadow)
    if (uPartKind > 2.5 && uPartKind < 3.5) {
      float platePattern = sin(vUv.x * 230.0) * 0.5 + 0.5;
      float fineHair = noise2(vec2(vUv.x * 180.0, vUv.y * 18.0));
      vec3 baleenRoot = vec3(0.18, 0.17, 0.20);
      vec3 baleenPlate = mix(vec3(0.38, 0.36, 0.38), vec3(0.88, 0.84, 0.74), smoothstep(0.2, 0.85, platePattern));
      vec3 fringeTip = vec3(0.95, 0.92, 0.82);
      vec3 col = mix(baleenRoot, baleenPlate, smoothstep(0.05, 0.35, 1.0 - vUv.y));
      col = mix(col, fringeTip, smoothstep(0.55, 0.98, 1.0 - vUv.y) * (0.55 + 0.45 * fineHair));
      col *= 0.58 + 0.55 * ndl;
      col += vec3(0.20, 0.62, 0.76) * rim * uMouthOpen * 0.28;
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    // Part 4: Sculpted Lower Mandible (pleated rorqual chin exterior + dark lip border + fleshy pink-coral tongue!)
    if (uPartKind > 3.5) {
      float mottle = fbm2(vec2(vUv.x * 14.0, vUv.y * 10.0));
      float isInnerFloor = smoothstep(0.56, 0.68, vUv.y);
      float isLipRim = exp(-pow((vUv.y - 0.58) * 18.0, 2.0));

      // Authentic rorqual ventral throat grooves running lengthwise along chin
      float pleats = sin(vUv.y * 115.0 + mottle * 1.1) * 0.5 + 0.5;
      float groove = smoothstep(0.70, 0.95, pleats);

      vec3 chinDark = vec3(0.09, 0.28, 0.40);
      vec3 chinPale = vec3(0.82, 0.87, 0.91);
      vec3 outerChin = mix(chinDark, chinPale, smoothstep(0.12, 0.50, 0.58 - vUv.y));
      outerChin = mix(outerChin, vec3(0.18, 0.26, 0.36), groove * 0.54);
      outerChin *= 0.56 + 0.56 * ndl;

      // Soft wet coral-rose tongue cushion & deeper crimson gullet floor
      float tongueCenter = smoothstep(0.68, 0.96, vUv.y) * smoothstep(0.05, 0.42, vUv.x);
      vec3 gumFloor = vec3(0.28, 0.08, 0.15);
      vec3 tonguePink = vec3(0.66, 0.26, 0.34);
      vec3 innerOral = mix(gumFloor, tonguePink, tongueCenter) * (0.55 + 0.58 * ndl);
      innerOral += vec3(0.45, 0.75, 0.88) * spec * 0.35; // Wet glossy tongue highlight
      innerOral += vec3(0.12, 0.52, 0.66) * uMouthOpen * 0.20;

      vec3 col = mix(outerChin, innerOral, isInnerFloor);
      // Clean dark slate-indigo anatomical lower lip margin
      col = mix(col, vec3(0.06, 0.16, 0.26) * (0.65 + 0.4 * ndl), isLipRim * 0.72);
      col += vec3(0.50, 0.88, 1.0) * rim * 0.22;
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

    float cA = sin(vWorldPos.x * 1.45 - uSimTime * 2.0 + mottle * 2.2);
    float cB = cos(vWorldPos.z * 1.35 + uSimTime * 1.6 - vWorldPos.y * 0.6);
    float caustic = pow(clamp((cA * cB) * 0.5 + 0.5, 0.0, 1.0), 3.4);
    float topMask = smoothstep(0.08, 0.78, n.y);
    dorsalCol += vec3(0.16, 0.42, 0.48) * caustic * topMask * 0.62;

    float shade = 0.56 + 0.56 * smoothstep(0.08, 0.92, ndl);
    vec3 col = dorsalCol * shade;

    if (uPartKind < 0.5) {
      float bellyAngle = vUv.y;
      // Rich curved upper palate vault inside the upper jaw
      float isUpperPalate = (1.0 - smoothstep(0.27, 0.31, t)) * smoothstep(0.46, 0.60, bellyAngle);
      vec3 palateCol = vec3(0.26, 0.08, 0.15) * (0.52 + 0.48 * ndl) + vec3(0.10, 0.44, 0.56) * uMouthOpen * 0.22;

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
      float twinkle = 0.5 + 0.5 * sin(uSimTime * (2.4 + rnd * 3.0) + rnd * 40.0);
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
 * Builds the main humpback torso + gracefully arched UPPER JAW (rostrum & curved upper lip).
 * Forward of JAW_HINGE_T, the upper jaw arches cleanly with a concave upper palate roof.
 */
function buildWhaleBodyGeometry(): THREE.BufferGeometry {
  const lengthSegs = 96
  const radialSegs = 48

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
    // Graceful humpback upper-lip S-arch (slightly raised in mid-jaw, curving down at corner)
    const lipArch =
      t < JAW_HINGE_T ? Math.sin((t / JAW_HINGE_T) * Math.PI) * 0.16 : 0

    if (t < JAW_HINGE_T) {
      const u = t / JAW_HINGE_T
      const tipCap = THREE.MathUtils.smoothstep(u, 0.0, 0.06)
      const ease = Math.pow(Math.sin(u * Math.PI * 0.5), 0.64)
      rx = (0.09 + ease * 1.56) * tipCap
      ryTop = (0.07 + Math.pow(u, 0.56) * 1.16) * tipCap
      const closedBot = (0.08 + Math.pow(u, 0.74) * 1.72) * tipCap
      const hingeBlend = THREE.MathUtils.smoothstep(t, JAW_HINGE_T - 0.045, JAW_HINGE_T)
      // Concave upper palate roof when open, sealing cleanly into torso at jaw hinge
      ryBot = THREE.MathUtils.lerp(0.08 * tipCap, closedBot, hingeBlend)
    } else if (t < 0.64) {
      const u = (t - JAW_HINGE_T) / (0.64 - JAW_HINGE_T)
      rx = THREE.MathUtils.lerp(1.65, 0.86, Math.pow(u, 1.18))
      ryTop = THREE.MathUtils.lerp(1.23, 0.86, u) + Math.sin(u * Math.PI) * 0.14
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
      t > 0.03 && t < 0.24 ? Math.pow(Math.sin(t * 94.0) * 0.5 + 0.5, 4.0) * 0.055 : 0

    for (let j = 0; j <= radialSegs; j++) {
      const frac = j / radialSegs
      const angle = frac * Math.PI * 2.0
      const sinA = Math.sin(angle)
      const cosA = Math.cos(angle)

      const ry = cosA >= 0 ? ryTop : ryBot
      let localY = cosA * ry
      // Lift the upper jaw lip edges gracefully along the mouth seam
      if (t < JAW_HINGE_T) {
        const lipLift = (1.0 - Math.abs(cosA)) * lipArch
        localY += lipLift
      }
      const localZ = sinA * rx

      if (cosA > 0.65) {
        const ridgeWeight = Math.pow((cosA - 0.65) / 0.35, 1.5)
        localY += dorsalFin * ridgeWeight + rostrumKnob * ridgeWeight
      }
      if (t < 0.24 && cosA > 0.18) {
        localY *= 0.9
      }

      const tThroat =
        THREE.MathUtils.smoothstep(t, 0.28, 0.38) *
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
  geo.setAttribute('aJawFollow', new THREE.Float32BufferAttribute(new Float32Array(spineTs.length), 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds an anatomically sculpted 3D U-shaped Lower Mandible scoop with curved chin lip,
 * fleshy concave coral tongue cushion, pleated throat underside, and seamless hinge fit.
 */
function buildLowerJawGeometry(): THREE.BufferGeometry {
  const lengthSegs = 36
  const radialSegs = 36

  const positions: number[] = []
  const uvs: number[] = []
  const spineTs: number[] = []
  const zeros: number[] = []
  const throatMasks: number[] = []
  const indices: number[] = []

  const tStart = 0.002
  const tEnd = JAW_HINGE_T + 0.032

  for (let i = 0; i <= lengthSegs; i++) {
    const s = i / lengthSegs
    const t = THREE.MathUtils.lerp(tStart, tEnd, s)
    const u = Math.min(1.0, t / JAW_HINGE_T)
    const tipCap = THREE.MathUtils.smoothstep(s, 0.0, 0.055)
    // Smoothly tuck the rear hinge tab strictly inside the torso so it never pokes through cheeks when open
    const rearTuck = 1.0 - THREE.MathUtils.smoothstep(t, JAW_HINGE_T - 0.02, tEnd) * 0.24
    const ease = Math.pow(Math.sin(u * Math.PI * 0.5), 0.64)

    // Slightly rounded lower chin tip (authentic humpback underbite silhouette!)
    const chinFlare = Math.sin(u * Math.PI) * 0.07
    const rx = (0.10 + ease * 1.52 + chinFlare) * tipCap * rearTuck
    const ryBot = (0.16 + Math.pow(u, 0.72) * 1.60) * tipCap * (0.94 + 0.06 * rearTuck)
    const lipArch = t < JAW_HINGE_T ? Math.sin(u * Math.PI) * 0.14 * tipCap : 0

    const x = whaleSpineX(t) - JAW_HINGE_X
    const cy = whaleSpineY(t) - JAW_HINGE_Y

    for (let j = 0; j <= radialSegs; j++) {
      const frac = j / radialSegs
      const angle = frac * Math.PI * 2.0
      const sinA = Math.sin(angle)
      const cosA = Math.cos(angle)

      let localY: number
      let localZ: number
      if (cosA <= 0) {
        // Outer curved mandible & pleated rorqual chin
        localY = cosA * ryBot + (1.0 + cosA) * lipArch
        localZ = sinA * rx
      } else {
        // Thick rounded lip margin dipping smoothly into a fleshy convex tongue cushion inside the jaw!
        const innerDip = Math.sin(cosA * Math.PI * 0.5)
        const tongueDome = Math.sin(s * Math.PI) * Math.pow(cosA, 2.2) * 0.24 * tipCap
        localY = lipArch * (1.0 - cosA) - innerDip * ryBot * 0.36 + tongueDome
        localZ = sinA * rx * (1.0 - cosA * 0.14)
      }

      const throatW =
        cosA < -0.22
          ? THREE.MathUtils.smoothstep(s, 0.12, 0.74) *
            (1.0 - THREE.MathUtils.smoothstep(s, 0.85, 1.0)) *
            THREE.MathUtils.smoothstep(-cosA, 0.22, 0.85)
          : 0

      positions.push(x, cy + localY, localZ)
      const vCoord = cosA > 0 ? 0.60 + cosA * 0.40 : (1.0 + cosA) * 0.58
      uvs.push(s, vCoord)
      spineTs.push(0.18) // Rigid skull/jaw bone (zero wave distortion!)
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
  geo.setAttribute('aJawFollow', new THREE.Float32BufferAttribute(zeros, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds realistic arched baleen filter racks curving cleanly inside BOTH sides of the upper lip!
 * Sized strictly inside the closed mandible when shut, and gently unfurling deeper as the mouth opens!
 */
function buildBaleenMouthGeometry(): THREE.BufferGeometry {
  const segs = 36
  const positions: number[] = []
  const uvs: number[] = []
  const spineTs: number[] = []
  const zeros: number[] = []
  const jawFollows: number[] = []
  const indices: number[] = []

  for (const side of [1, -1]) {
    const baseVertex = positions.length / 3
    for (let i = 0; i <= segs; i++) {
      const u = i / segs
      const t = 0.022 + u * (JAW_HINGE_T - 0.05)
      const x = whaleSpineX(t)
      const cy = whaleSpineY(t)
      const uJaw = t / JAW_HINGE_T
      const ease = Math.pow(Math.sin(uJaw * Math.PI * 0.5), 0.64)
      const lipArch = Math.sin(uJaw * Math.PI) * 0.14
      // Sit tucked neatly inside the upper lip margin (never pokes through closed chin!)
      const zWidth = (0.05 + ease * 1.24) * side
      const topY = cy + lipArch - 0.02
      const curtainLen = 0.14 + Math.sin(u * Math.PI) * 0.54
      const botY = topY - curtainLen

      positions.push(x, topY, zWidth)
      uvs.push(u, 1.0)
      spineTs.push(0.18)
      zeros.push(0)
      jawFollows.push(0)

      positions.push(x, botY, zWidth * 0.80)
      uvs.push(u, 0.0)
      spineTs.push(0.18)
      zeros.push(0)
      // Gently unfurls downward slightly with the opening jaw so baleen fills the gape dramatically
      jawFollows.push(0.16 * Math.sin(u * Math.PI))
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
  geo.setAttribute('aJawFollow', new THREE.Float32BufferAttribute(jawFollows, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Deep dark cavernous throat dome + stretchy buccal mouth-corner membranes connecting
 * upper lip to lower jaw near the hinge so the open mouth looks 100% organic from every angle!
 */
function buildThroatCavityGeometry(): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const spineTs: number[] = []
  const zeros: number[] = []
  const jawFollows: number[] = []
  const indices: number[] = []

  // 1. Deep dark cavernous inner throat vault safely tucked inside torso
  const dome = new THREE.SphereGeometry(1.22, 22, 16)
  dome.scale(0.82, 0.88, 0.96)
  dome.translate(JAW_HINGE_X - 0.18, JAW_HINGE_Y - 0.12, 0)
  const dPos = dome.attributes.position
  const dUv = dome.attributes.uv
  for (let i = 0; i < dPos.count; i++) {
    positions.push(dPos.getX(i), dPos.getY(i), dPos.getZ(i))
    uvs.push(dUv.getX(i), dUv.getY(i))
    spineTs.push(0.26)
    zeros.push(0)
    jawFollows.push(0)
  }
  const dIdx = dome.getIndex()
  if (dIdx) {
    for (let i = 0; i < dIdx.count; i++) {
      indices.push(dIdx.getX(i))
    }
  }
  dome.dispose()

  // 2. Stretchy left & right inner buccal corner membranes (glued to upper lip & rotating mandible!)
  const segsX = 10
  const segsY = 6
  for (const side of [1, -1]) {
    const baseV = positions.length / 3
    for (let ix = 0; ix <= segsX; ix++) {
      const fx = ix / segsX
      const t = THREE.MathUtils.lerp(JAW_HINGE_T - 0.085, JAW_HINGE_T - 0.004, fx)
      const uJaw = t / JAW_HINGE_T
      const ease = Math.pow(Math.sin(uJaw * Math.PI * 0.5), 0.64)
      const lipArch = Math.sin(uJaw * Math.PI) * 0.14
      const x = whaleSpineX(t)
      const cy = whaleSpineY(t) + lipArch - 0.03
      // Curve slightly inward along the cheek corner so it stays recessed inside the lips
      const z = (0.05 + ease * 1.32) * side * (0.95 - (1 - fx) * 0.04)

      for (let iy = 0; iy <= segsY; iy++) {
        const fy = iy / segsY // 0 = upper lip edge, 1 = lower jaw edge
        positions.push(x, cy - fy * 0.05, z * (1.0 - Math.sin(fy * Math.PI) * 0.08))
        uvs.push(fx, 0.35 + fy * 0.55)
        spineTs.push(0.24)
        zeros.push(0)
        // Smooth stretch from rigid upper lip (0) to articulated lower jaw (1)
        jawFollows.push(fy)
      }
    }

    for (let ix = 0; ix < segsX; ix++) {
      for (let iy = 0; iy < segsY; iy++) {
        const a = baseV + ix * (segsY + 1) + iy
        const b = baseV + (ix + 1) * (segsY + 1) + iy
        const c = b + 1
        const d = a + 1
        indices.push(a, b, d, b, c, d)
      }
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('aSpineT', new THREE.Float32BufferAttribute(spineTs, 1))
  geo.setAttribute('aWingT', new THREE.Float32BufferAttribute(zeros, 1))
  geo.setAttribute('aWingSide', new THREE.Float32BufferAttribute(zeros, 1))
  geo.setAttribute('aThroatMask', new THREE.Float32BufferAttribute(zeros, 1))
  geo.setAttribute('aJawFollow', new THREE.Float32BufferAttribute(jawFollows, 1))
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
  geo.setAttribute('aJawFollow', new THREE.BufferAttribute(zeros, 1))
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
  const baseY = whaleSpineY(shoulderT) - 0.36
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
  geo.setAttribute('aJawFollow', new THREE.Float32BufferAttribute(zeros, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/**
 * Shared grand planetary whale voyage curve with generous clearance above the seagrass floor
 * (y >= 0.4) and far outside EVERY celestial planet, moon, companion orb, and ring!
 */
export function buildWhaleCruiseCurve(): THREE.CatmullRomCurve3 {
  const pts = [
    new THREE.Vector3(-6.0, 0.5, 8.8),
    new THREE.Vector3(8.5, 2.2, 6.5),
    new THREE.Vector3(21.5, 3.8, -6.0),
    new THREE.Vector3(35.5, 3.4, -21.0),
    new THREE.Vector3(41.0, 7.6, -39.0),
    new THREE.Vector3(32.0, 15.2, -53.5),
    new THREE.Vector3(9.0, 19.2, -54.0),
    new THREE.Vector3(1.0, 12.6, -21.5),
    new THREE.Vector3(-3.0, 14.8, -49.5),
    new THREE.Vector3(-17.5, 18.8, -58.5),
    new THREE.Vector3(-39.5, 13.8, -52.5),
    new THREE.Vector3(-36.0, 5.4, -28.0),
    new THREE.Vector3(-26.5, 2.0, -10.5),
    new THREE.Vector3(-18.5, 0.5, 3.8),
  ]
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5)
}

interface CosmicWhaleProps {
  swimEnabled: boolean
  speedMultiplier: number
  breachTrigger: number
  feedTrigger: number
  whaleWorldPosRef: React.RefObject<THREE.Vector3>
  whaleForwardRef: React.RefObject<THREE.Vector3>
  feedingStateRef: React.RefObject<WhaleFeedingState>
  onWhaleClick?: (worldPos: THREE.Vector3) => void
}

export function CosmicWhale({
  swimEnabled,
  speedMultiplier,
  breachTrigger,
  feedTrigger,
  whaleWorldPosRef,
  whaleForwardRef,
  feedingStateRef,
  onWhaleClick,
}: CosmicWhaleProps) {
  const whaleRootRef = useRef<THREE.Group | null>(null)
  const lowerJawRef = useRef<THREE.Group | null>(null)
  const simTimeRef = useRef(0)
  const swimPhaseRef = useRef(0)
  const breachTimerRef = useRef(0)
  const manualLungeRef = useRef(0)
  const mouthOpenRef = useRef(0)
  const swallowPouchRef = useRef(0)
  const orbitTimeRef = useRef(0)
  const smoothBankRef = useRef(0)
  const smoothBendRef = useRef(0)

  const currentPosRef = useRef(new THREE.Vector3(-6.0, 0.5, 8.8))
  const currentDirRef = useRef(new THREE.Vector3(0.92, 0.14, -0.15).normalize())
  const prevDirRef = useRef(new THREE.Vector3(0.92, 0.14, -0.15).normalize())

  // Generous bounding clearance around EVERY planet, halo, companion orb & ring (full 12.6m whale + 9m wingspan!)
  const celestialObstacles = useMemo(
    () => [
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.oceanPlanet.center),
        minDist: CELESTIAL_LAYOUT.oceanPlanet.ringOuterRadius + 7.6,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.terracottaPlanet.center),
        minDist: CELESTIAL_LAYOUT.terracottaPlanet.haloOuterRadius + 7.6,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.crescentMoon.center),
        minDist: CELESTIAL_LAYOUT.crescentMoon.radius * 1.25 + 8.6,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.lowerCoralPlanet.center),
        minDist: CELESTIAL_LAYOUT.lowerCoralPlanet.ringOuterRadius + 7.6,
      },
      {
        center: new THREE.Vector3(...CELESTIAL_LAYOUT.farGasGiant.center),
        minDist: 9.25 + 7.8, // Accounts for 18.5-wide planetary ring
      },
    ],
    [],
  )
  const avoidVec = useMemo(() => new THREE.Vector3(), [])

  const bodyGeo = useMemo(() => buildWhaleBodyGeometry(), [])
  const lowerJawGeo = useMemo(() => buildLowerJawGeometry(), [])
  const baleenGeo = useMemo(() => buildBaleenMouthGeometry(), [])
  const throatGeo = useMemo(() => buildThroatCavityGeometry(), [])
  const flukeGeo = useMemo(() => buildHorizontalFlukeGeometry(), [])
  const rightWingGeo = useMemo(() => buildSideWingGeometry(1), [])
  const leftWingGeo = useMemo(() => buildSideWingGeometry(-1), [])
  const cruiseCurve = useMemo(() => buildWhaleCruiseCurve(), [])

  const makeMat = (partKind: number, doubleSide = false) =>
    new THREE.ShaderMaterial({
      uniforms: {
        uSimTime: { value: 0 },
        uSwimPhase: { value: 0 },
        uSwimEnabled: { value: 1 },
        uBreachPulse: { value: 0 },
        uCurveBend: { value: 0 },
        uMouthOpen: { value: 0 },
        uSwallowPouch: { value: 0 },
        uJawHinge: { value: new THREE.Vector2(JAW_HINGE_X, JAW_HINGE_Y) },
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
  const throatMat = useMemo(() => makeMat(5, true), [])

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
      throatGeo.dispose()
      flukeGeo.dispose()
      rightWingGeo.dispose()
      leftWingGeo.dispose()
      bodyMat.dispose()
      wingMat.dispose()
      flukeMat.dispose()
      baleenMat.dispose()
      jawMat.dispose()
      throatMat.dispose()
    }
  }, [
    bodyGeo,
    lowerJawGeo,
    baleenGeo,
    throatGeo,
    flukeGeo,
    rightWingGeo,
    leftWingGeo,
    bodyMat,
    wingMat,
    flukeMat,
    baleenMat,
    jawMat,
    throatMat,
  ])

  const cruisePos = useMemo(() => new THREE.Vector3(), [])
  const cruiseTan = useMemo(() => new THREE.Vector3(), [])
  const desiredDir = useMemo(() => new THREE.Vector3(), [])
  const toPrey = useMemo(() => new THREE.Vector3(), [])
  const turnCross = useMemo(() => new THREE.Vector3(), [])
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

  const eyeX = whaleSpineX(0.19)
  const eyeY = whaleSpineY(0.19) + 0.25

  // Helper to enforce strict 3D collision clearance against ALL planets, rings, seabed & tall kelp!
  const enforceSafeBounds = (p: THREE.Vector3) => {
    const minGroundY = Math.max(
      REEF_LAYOUT.reefCeilingY + 3.6,
      getGroundHeight(p.x, p.z) + 5.6,
    )
    if (p.y < minGroundY) {
      p.y = minGroundY
    }
    for (let k = 0; k < celestialObstacles.length; k++) {
      const obs = celestialObstacles[k]
      avoidVec.subVectors(p, obs.center)
      const dist = avoidVec.length()
      if (dist < obs.minDist) {
        if (dist < 0.001) avoidVec.set(0, 1, 0)
        else avoidVec.divideScalar(dist)
        p.copy(obs.center).addScaledVector(avoidVec, obs.minDist)
        // Re-check floor after pushing away from a low planet
        const floorAfter = Math.max(
          REEF_LAYOUT.reefCeilingY + 3.6,
          getGroundHeight(p.x, p.z) + 5.6,
        )
        if (p.y < floorAfter) p.y = floorAfter
      }
    }
  }

  useFrame((_, delta) => {
    const rawDt = Math.min(delta, 0.05)
    const dt = swimEnabled ? rawDt * speedMultiplier : 0
    simTimeRef.current += dt
    const t = simTimeRef.current

    if (breachTimerRef.current > 0) {
      breachTimerRef.current = Math.max(0, breachTimerRef.current - rawDt * 0.55)
    }
    if (manualLungeRef.current > 0) {
      manualLungeRef.current = Math.max(0, manualLungeRef.current - rawDt)
    }
    const breachEase = Math.sin(breachTimerRef.current * Math.PI)
    const feedState = feedingStateRef.current

    // Continuous fluke stroke phase accumulation (eliminates phase jitter during lunges or speed switches!)
    if (swimEnabled) {
      const strokeRate = 4.0 + breachEase * 1.6 + mouthOpenRef.current * 0.95
      swimPhaseRef.current += dt * strokeRate
    }

    // 1. Advance grand cosmic voyage path (scaled cleanly by 1x / 2.5x / 5x speed!)
    if (swimEnabled) {
      const lungeBoost = mouthOpenRef.current * 0.012 + breachEase * 0.02
      orbitTimeRef.current = (orbitTimeRef.current + dt * (0.042 + lungeBoost)) % 1
    }

    const u = orbitTimeRef.current
    cruiseCurve.getPointAt(u, cruisePos)
    cruiseCurve.getTangentAt(u, cruiseTan).normalize()
    // Subtle graceful hydrodynamic bobbing synced to fluke stroke
    cruisePos.y += Math.sin(t * 2.0) * 0.34 + breachEase * 1.4

    // 2. Smooth hunting deflection toward nearby fish shoals (without jerky snapping)
    let wantMouthOpen = 0.0
    if (feedState.hasPreyTarget && swimEnabled) {
      toPrey.subVectors(feedState.preyTargetPos, currentPosRef.current)
      const preyDist = toPrey.length()
      if (preyDist > 0.5 && preyDist < 18.0) {
        toPrey.divideScalar(preyDist)
        const aheadDot = toPrey.dot(currentDirRef.current)
        if (aheadDot > 0.16 || manualLungeRef.current > 0.1) {
          const chaseStrength = manualLungeRef.current > 0.1 ? 0.45 : 0.28
          cruisePos.lerp(
            feedState.preyTargetPos,
            chaseStrength * Math.min(1, 9.5 / Math.max(3.0, preyDist)),
          )
          if (preyDist < 13.5) {
            wantMouthOpen = THREE.MathUtils.clamp((13.5 - preyDist) / 4.6, 0.38, 1.0)
          }
        }
      }
    }

    if (manualLungeRef.current > 0.15) {
      wantMouthOpen = 1.0
    } else if (feedState.preyDensity >= 1) {
      wantMouthOpen = Math.max(wantMouthOpen, Math.min(1.0, 0.58 + feedState.preyDensity * 0.24))
    } else if (swimEnabled) {
      const cycle = (t % 5.0) / 5.0
      if (cycle > 0.42 && cycle < 0.82) {
        wantMouthOpen = Math.max(wantMouthOpen, Math.sin(((cycle - 0.42) / 0.4) * Math.PI) * 0.9)
      }
    }

    // Enforce strict 3D obstacle clearance on cruise goal BEFORE moving!
    enforceSafeBounds(cruisePos)

    // Smooth hydraulic jaw drop (opens ~48 deg cleanly)
    const jawDt = Math.max(rawDt, dt * 0.45)
    const jawRate = wantMouthOpen > mouthOpenRef.current ? 6.2 : 3.2
    mouthOpenRef.current += (wantMouthOpen - mouthOpenRef.current) * (1 - Math.exp(-jawRate * jawDt))

    if (lowerJawRef.current) {
      lowerJawRef.current.rotation.z = -mouthOpenRef.current * 0.86
    }

    const targetSwallow =
      feedState.lastEatAge >= 0 && feedState.lastEatAge < 1.4
        ? Math.sin((feedState.lastEatAge / 1.4) * Math.PI)
        : 0
    swallowPouchRef.current +=
      (targetSwallow - swallowPouchRef.current) * (1 - Math.exp(-6.0 * rawDt))

    // 3. Fluid Documentary Hydrodynamic Motion & Natural Banking into Turns!
    if (swimEnabled) {
      prevDirRef.current.copy(currentDirRef.current)

      const posAlpha = 1 - Math.exp(-3.6 * dt)
      currentPosRef.current.lerp(cruisePos, posAlpha)
      // Guarantee ZERO clipping on actual whale position every single frame!
      enforceSafeBounds(currentPosRef.current)

      desiredDir.subVectors(cruisePos, currentPosRef.current)
      if (desiredDir.lengthSq() > 0.15) {
        desiredDir.normalize()
      } else {
        desiredDir.copy(cruiseTan)
      }
      // Clamp vertical pitch so whale glides majestically without unnatural nose-dives
      desiredDir.y = THREE.MathUtils.clamp(desiredDir.y, -0.42, 0.48)
      desiredDir.normalize()

      currentDirRef.current.lerp(desiredDir, 1 - Math.exp(-3.4 * dt)).normalize()

      // Measure live yaw turn rate -> drives realistic inward banking roll & lateral spine flex!
      turnCross.crossVectors(prevDirRef.current, currentDirRef.current)
      const yawRate = dt > 0.0001 ? THREE.MathUtils.clamp(turnCross.y / dt, -1.2, 1.2) : 0
      const targetBank = THREE.MathUtils.clamp(yawRate * 0.42, -0.38, 0.38) - breachEase * 0.18
      const targetBend = THREE.MathUtils.clamp(-yawRate * 0.85, -0.95, 0.95)
      const bankAlpha = 1 - Math.exp(-4.5 * Math.max(rawDt, dt * 0.35))
      smoothBankRef.current += (targetBank - smoothBankRef.current) * bankAlpha
      smoothBendRef.current += (targetBend - smoothBendRef.current) * bankAlpha
    }

    rightAxis.crossVectors(currentDirRef.current, worldUp)
    if (rightAxis.lengthSq() < 0.0001) rightAxis.set(0, 0, 1)
    else rightAxis.normalize()
    upAxis.crossVectors(rightAxis, currentDirRef.current).normalize()

    basisMat.makeBasis(currentDirRef.current, upAxis, rightAxis)
    targetQuat.setFromRotationMatrix(basisMat)

    bankQuat.setFromAxisAngle(xAxis, smoothBankRef.current)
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
      feedState.lastEatAge += rawDt
      if (feedState.lastEatAge > 2.2) feedState.lastEatAge = -1
    }

    const swimVal = swimEnabled ? 1 : 0
    for (const mat of [bodyMat, wingMat, flukeMat, baleenMat, jawMat, throatMat]) {
      mat.uniforms.uSimTime.value = t
      mat.uniforms.uSwimPhase.value = swimPhaseRef.current
      mat.uniforms.uSwimEnabled.value = swimVal
      mat.uniforms.uBreachPulse.value = breachEase
      mat.uniforms.uMouthOpen.value = mouthOpenRef.current
      mat.uniforms.uSwallowPouch.value = swallowPouchRef.current
      mat.uniforms.uCurveBend.value = smoothBendRef.current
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
      {/* Main humpback torso + gracefully arched upper rostrum */}
      <mesh geometry={bodyGeo} material={bodyMat} />

      {/* Deep cavernous throat dome & flexible oral corner membrane behind jaw hinge */}
      <mesh geometry={throatGeo} material={throatMat} />

      {/* Anatomically shaded arched ivory Baleen Filter Racks inside upper jaw */}
      <mesh geometry={baleenGeo} material={baleenMat} />

      {/* Physically hinged 3D Lower Mandible Scoop + Pleated Chin + Wet Coral Tongue */}
      <group ref={lowerJawRef} position={[JAW_HINGE_X, JAW_HINGE_Y, 0]}>
        <mesh geometry={lowerJawGeo} material={jawMat} />
      </group>

      {/* Broad horizontal scalloped humpback tail flukes */}
      <mesh geometry={flukeGeo} material={flukeMat} />

      {/* Long tubercled humpback pectoral flippers */}
      <mesh geometry={rightWingGeo} material={wingMat} />
      <mesh geometry={leftWingGeo} material={wingMat} />

      {/* Realistic glossy whale eyes */}
      <group position={[eyeX, eyeY, 1.32]}>
        <mesh>
          <sphereGeometry args={[0.21, 20, 20]} />
          <meshBasicMaterial color="#09101f" />
        </mesh>
        <mesh position={[0.08, 0.07, 0.15]}>
          <sphereGeometry args={[0.068, 12, 12]} />
          <meshBasicMaterial color="#e8faff" />
        </mesh>
      </group>

      <group position={[eyeX, eyeY, -1.32]}>
        <mesh>
          <sphereGeometry args={[0.21, 20, 20]} />
          <meshBasicMaterial color="#09101f" />
        </mesh>
        <mesh position={[0.08, 0.07, -0.15]}>
          <sphereGeometry args={[0.068, 12, 12]} />
          <meshBasicMaterial color="#e8faff" />
        </mesh>
      </group>
    </group>
  )
}
