import { useMemo } from 'react'
import * as THREE from 'three'
import type { QualityTier } from './galacticMath'

interface DeepStarfieldProps {
  quality: QualityTier
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const DEEP_STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aSpike;
  attribute vec3 aColor;

  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vSpike;

  void main() {
    vColor = aColor;
    vSpike = aSpike;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float dist = max(10.0, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (340.0 / dist), 1.0, 14.0);
  }
`

const DEEP_STAR_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vSpike;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 54.0);
    float halo = exp(-d * 7.5) * 0.32;
    float spike = 0.0;
    if (vSpike > 0.5) {
      float sx = exp(-abs(uv.y) * 52.0) * exp(-abs(uv.x) * 9.0);
      float sy = exp(-abs(uv.x) * 52.0) * exp(-abs(uv.y) * 9.0);
      spike = (sx + sy) * 0.42 * vSpike;
    }

    float intensity = core * 1.15 + halo + spike;
    if (intensity < 0.01) discard;
    gl_FragColor = vec4(vColor * intensity, clamp(intensity, 0.0, 1.0));
  }
`

// Distant Deep-Field Background Galaxies (Andromeda M31 + Hubble Deep Field analogs)
const BG_GALAXY_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aTilt;
  attribute float aRot;
  attribute vec3 aColor;

  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vTilt;
  varying float vRot;

  void main() {
    vColor = aColor;
    vTilt = aTilt;
    vRot = aRot;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float dist = max(20.0, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (520.0 / dist), 3.0, 44.0);
  }
`

const BG_GALAXY_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vTilt;
  varying float vRot;

  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float c = cos(vRot);
    float s = sin(vRot);
    vec2 rp = mat2(c, -s, s, c) * p;
    rp.y *= vTilt;

    float r = length(rp);
    if (r > 1.0) discard;

    float ang = atan(rp.y, rp.x);
    float spiral = 0.72 + 0.28 * cos(ang * 2.0 - log(r + 0.08) * 5.2);
    float bulge = exp(-r * r * 26.0) * 1.15;
    float disk = exp(-r * 3.6) * spiral * 0.45;
    float alpha = (bulge + disk) * smoothstep(1.0, 0.45, r);
    if (alpha < 0.004) discard;

    vec3 col = mix(vColor, vec3(1.1, 0.96, 0.8), clamp(bulge * 0.85, 0.0, 1.0));
    gl_FragColor = vec4(col * alpha, clamp(alpha, 0.0, 0.85));
  }
`

export function DeepStarfield({ quality }: DeepStarfieldProps) {
  const uniforms = useMemo(
    () => ({
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    }),
    []
  )

  const starGeometry = useMemo(() => {
    const rand = mulberry32(424242)
    const count = quality === 'ultra' ? 12000 : 7000
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const spikes = new Float32Array(count)

    // Authentic blackbody stellar color temperatures (O, B, A, F, G, K, M)
    const spectralPalette = [
      new THREE.Color('#9bbaff'), // O/B
      new THREE.Color('#cadbff'), // B/A
      new THREE.Color('#f4f7ff'), // A
      new THREE.Color('#fff4e0'), // F
      new THREE.Color('#ffe2b5'), // G
      new THREE.Color('#ffc488'), // K
      new THREE.Color('#ff9d6b'), // M
    ]

    for (let i = 0; i < count; i++) {
      const r = 135 + rand() * 165
      const theta = rand() * Math.PI * 2
      const phi = Math.acos(2 * rand() - 1)

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.cos(phi)
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)

      // Realistic spectral frequency weighting (more F/G/K stars, fewer hot O/B)
      const spRoll = rand()
      const spIdx =
        spRoll < 0.08
          ? 0
          : spRoll < 0.2
            ? 1
            : spRoll < 0.36
              ? 2
              : spRoll < 0.56
                ? 3
                : spRoll < 0.76
                  ? 4
                  : spRoll < 0.91
                    ? 5
                    : 6
      const col = spectralPalette[spIdx]

      // Power-law apparent magnitude distribution
      const mag = Math.pow(rand(), 3.2)
      const brightness = 0.24 + mag * 0.88
      colors[i * 3] = col.r * brightness
      colors[i * 3 + 1] = col.g * brightness
      colors[i * 3 + 2] = col.b * brightness

      sizes[i] = 0.65 + mag * 2.9
      spikes[i] = mag > 0.86 ? 1.0 : 0.0
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aSpike', new THREE.BufferAttribute(spikes, 1))
    return geo
  }, [quality])

  const galaxyGeometry = useMemo(() => {
    const rand = mulberry32(888111)
    const count = 44
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const tilts = new Float32Array(count)
    const rots = new Float32Array(count)

    const cBlueSpiral = new THREE.Color('#7ca8e8')
    const cWarmEllip = new THREE.Color('#d8b082')
    const cLavender = new THREE.Color('#a496d8')
    const tmp = new THREE.Color()

    for (let i = 0; i < count; i++) {
      if (i === 0) {
        // Prominent distant Andromeda (M31) analog in upper sky
        positions[0] = 148
        positions[1] = 86
        positions[2] = -145
        colors[0] = 0.78
        colors[1] = 0.84
        colors[2] = 0.98
        sizes[0] = 14.5
        tilts[0] = 2.9
        rots[0] = 0.62
        continue
      }
      const r = 185 + rand() * 110
      const theta = rand() * Math.PI * 2
      const phi = Math.acos(2 * rand() - 1)
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.cos(phi)
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)

      const roll = rand()
      tmp.copy(roll < 0.45 ? cBlueSpiral : roll < 0.8 ? cWarmEllip : cLavender)
      const dim = 0.35 + rand() * 0.45
      colors[i * 3] = tmp.r * dim
      colors[i * 3 + 1] = tmp.g * dim
      colors[i * 3 + 2] = tmp.b * dim

      sizes[i] = 2.4 + Math.pow(rand(), 2.0) * 6.5
      tilts[i] = 1.2 + rand() * 2.4
      rots[i] = rand() * Math.PI
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    geo.setAttribute('aTilt', new THREE.BufferAttribute(tilts, 1))
    geo.setAttribute('aRot', new THREE.BufferAttribute(rots, 1))
    return geo
  }, [])

  return (
    <group name="deep-starfield">
      <points geometry={starGeometry} renderOrder={-2}>
        <shaderMaterial
          vertexShader={DEEP_STAR_VERT}
          fragmentShader={DEEP_STAR_FRAG}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <points geometry={galaxyGeometry} renderOrder={-1}>
        <shaderMaterial
          vertexShader={BG_GALAXY_VERT}
          fragmentShader={BG_GALAXY_FRAG}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  )
}
