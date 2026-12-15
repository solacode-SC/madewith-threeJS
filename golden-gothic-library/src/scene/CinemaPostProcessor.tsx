import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { MOOD_THEMES, type MoodPresetId, type RenderStyleMode } from './palette'

/**
 * Makoto Shinkai / Violet Evergarden cinematic anime grading pass:
 * - Warm sunlit halation & cool twilight indigo shadows
 * - Optional crisp pixel-art or soft painterly mode
 * - Subtle lens vignette & micro-contrast polish
 */
const ANIME_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uPixelHeight: { value: 0.0 }, // 0 = full HD anime cinema, >0 = pixel art
    uTint: { value: new THREE.Vector3(1.03, 0.99, 0.96) },
    uShadowTint: { value: new THREE.Vector3(0.03, 0.02, 0.08) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uPixelHeight;
    uniform vec3 uTint;
    uniform vec3 uShadowTint;
    varying vec2 vUv;

    void main() {
      vec2 uv = vUv;
      if (uPixelHeight > 1.0) {
        float aspect = uResolution.x / max(1.0, uResolution.y);
        vec2 grid = vec2(floor(uPixelHeight * aspect), uPixelHeight);
        uv = (floor(vUv * grid) + 0.5) / grid;
      }

      vec3 col = texture2D(tDiffuse, uv).rgb;
      col = clamp(col, 0.0, 1.0);

      // Makoto Shinkai split-toning: cool twilight indigo shadows + warm honey-gold highlights
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col += uShadowTint * (1.0 - smoothstep(0.0, 0.38, lum));
      col *= uTint;

      // Safe S-curve contrast boost on tone-mapped [0,1] color for luminous anime richness
      vec3 scurve = col * col * (3.0 - 2.0 * col);
      col = mix(col, scurve, 0.26);

      // Soft cinematic lens vignette
      vec2 v = (vUv - 0.5) * vec2(1.0, 0.86);
      float vig = 1.0 - dot(v, v) * 0.34;
      col *= vig;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
}

interface CinemaPostProcessorProps {
  renderStyle: RenderStyleMode
  mood: MoodPresetId
}

export function CinemaPostProcessor({ renderStyle, mood }: CinemaPostProcessorProps) {
  const { gl, scene, camera, size } = useThree()
  const theme = MOOD_THEMES[mood]

  // Attach real Image-Based Lighting (RoomEnvironment PMREM) so brass, oak, stone & velvet gleam realistically!
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = envTex
    scene.environmentIntensity = 0.32
    return () => {
      scene.environment = null
      envTex.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])

  const { composer, bloomPass, gradePass } = useMemo(() => {
    const comp = new EffectComposer(gl)
    const rPass = new RenderPass(scene, camera)
    const bPass = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      0.34, // silky HDR anime sunlight glow without washing out detail
      0.56, // lush soft bloom radius
      0.86, // high threshold so only blazing sun, lamp, and rim edges bloom
    )
    const oPass = new OutputPass()
    const gPass = new ShaderPass(ANIME_GRADE_SHADER)

    // OutputPass runs BEFORE Anime Grade so ACES Filmic maps HDR cleanly to [0, 1] first!
    comp.addPass(rPass)
    comp.addPass(bPass)
    comp.addPass(oPass)
    comp.addPass(gPass)

    return { composer: comp, bloomPass: bPass, gradePass: gPass }
  }, [gl, scene, camera])

  useEffect(() => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    composer.setPixelRatio(dpr)
    composer.setSize(size.width, size.height)
    bloomPass.resolution.set(size.width * dpr, size.height * dpr)
    gradePass.uniforms.uResolution.value.set(size.width * dpr, size.height * dpr)
  }, [composer, bloomPass, gradePass, size.width, size.height])

  useEffect(() => {
    gradePass.uniforms.uTint.value.set(...theme.tintRgb)
    if (mood === 'moonlit-study') {
      gradePass.uniforms.uShadowTint.value.set(0.012, 0.022, 0.08)
      bloomPass.strength = 0.32
    } else if (mood === 'amber-dusk') {
      gradePass.uniforms.uShadowTint.value.set(0.03, 0.012, 0.055)
      bloomPass.strength = 0.38
    } else {
      gradePass.uniforms.uShadowTint.value.set(0.02, 0.014, 0.068)
      bloomPass.strength = 0.34
    }
  }, [theme, mood, gradePass, bloomPass])

  useEffect(() => {
    if (renderStyle === 'cinema') {
      gradePass.uniforms.uPixelHeight.value = 0.0
    } else if (renderStyle === 'crisp') {
      gradePass.uniforms.uPixelHeight.value = 460.0
    } else {
      gradePass.uniforms.uPixelHeight.value = 280.0
    }
  }, [renderStyle, gradePass])

  useEffect(() => {
    return () => {
      composer.dispose()
    }
  }, [composer])

  useFrame(() => {
    composer.render()
  }, 1)

  return null
}
