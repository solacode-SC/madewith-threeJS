import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

interface BloomComposerProps {
  enabled: boolean
}

const CINEMATIC_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.28 },
    uChromatic: { value: 0.0007 },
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
    uniform float uVignette;
    uniform float uChromatic;
    varying vec2 vUv;

    void main() {
      vec2 center = vUv - 0.5;
      float dist2 = dot(center, center);

      // Ultra-subtle optical edge-only chromatic dispersion (zero blur at center!)
      vec2 shift = center * dist2 * uChromatic * 4.0;
      float r = texture2D(tDiffuse, vUv + shift).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - shift).b;
      vec3 col = vec3(r, g, b);

      // Gentle telescope optical vignette
      float vig = 1.0 - smoothstep(0.18, 0.72, dist2) * uVignette;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
}

export function BloomComposer({ enabled }: BloomComposerProps) {
  const { gl, scene, camera, size, viewport } = useThree()

  const { composer, bloomPass } = useMemo(() => {
    const pixelRatio = gl.getPixelRatio()
    const rt = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(size.width * pixelRatio)),
      Math.max(1, Math.floor(size.height * pixelRatio)),
      {
        type: THREE.HalfFloatType,
        samples: 4,
      }
    )
    const comp = new EffectComposer(gl, rt)
    comp.setPixelRatio(pixelRatio)

    const renderPass = new RenderPass(scene, camera)
    // High HDR threshold (0.76) keeps 2K planets, clouds & Cassini rings razor sharp
    // while true HDR sources (Sun, Sgr A* photon ring, hot stars, ribbons) bloom silkily
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      0.56, // strength
      0.48, // radius
      0.76 // HDR threshold
    )
    const gradePass = new ShaderPass(CINEMATIC_GRADE_SHADER)
    const outputPass = new OutputPass()

    comp.addPass(renderPass)
    comp.addPass(bloom)
    comp.addPass(gradePass)
    comp.addPass(outputPass)

    return { composer: comp, bloomPass: bloom }
  }, [gl, scene, camera])

  useEffect(() => {
    const pr = gl.getPixelRatio()
    composer.setPixelRatio(pr)
    composer.setSize(size.width, size.height)
    bloomPass.resolution.set(
      Math.max(1, Math.floor(size.width * pr)),
      Math.max(1, Math.floor(size.height * pr))
    )
  }, [composer, bloomPass, gl, size.width, size.height, viewport.dpr])

  useEffect(() => {
    return () => {
      composer.dispose()
    }
  }, [composer])

  useFrame(() => {
    if (enabled) {
      composer.render()
    } else {
      gl.render(scene, camera)
    }
  }, 1)

  return null
}
