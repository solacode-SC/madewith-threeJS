import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { PIXEL_HEIGHT_BY_MODE, type PixelStyleMode } from './palette'

const POST_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const POST_FRAG = /* glsl */ `
  uniform sampler2D uSceneTex;
  uniform vec2 uResolution;
  uniform float uDitherAmount;
  uniform float uColorSteps;
  uniform float uPixelate;

  varying vec2 vUv;

  float bayer4x4(vec2 pixel) {
    int x = int(mod(pixel.x, 4.0));
    int y = int(mod(pixel.y, 4.0));
    int idx = y * 4 + x;

    float m = 0.0;
    if (idx == 0) m = 0.0;
    else if (idx == 1) m = 8.0;
    else if (idx == 2) m = 2.0;
    else if (idx == 3) m = 10.0;
    else if (idx == 4) m = 12.0;
    else if (idx == 5) m = 4.0;
    else if (idx == 6) m = 14.0;
    else if (idx == 7) m = 6.0;
    else if (idx == 8) m = 3.0;
    else if (idx == 9) m = 11.0;
    else if (idx == 10) m = 1.0;
    else if (idx == 11) m = 9.0;
    else if (idx == 12) m = 15.0;
    else if (idx == 13) m = 7.0;
    else if (idx == 14) m = 13.0;
    else m = 5.0;

    return (m + 0.5) / 16.0;
  }

  void main() {
    vec2 sampleUv = vUv;
    vec2 pixelCoord = floor(vUv * uResolution);

    if (uPixelate > 0.5) {
      sampleUv = (pixelCoord + 0.5) / uResolution;
    }

    vec3 col = texture2D(uSceneTex, sampleUv).rgb;

    if (uPixelate > 0.5) {
      float bayer = bayer4x4(pixelCoord) - 0.5;
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      float starProtect = 1.0 - smoothstep(0.86, 0.98, luma);
      vec3 dithered = col + (bayer * uDitherAmount * starProtect);
      col = floor(clamp(dithered, 0.0, 1.0) * uColorSteps + 0.5) / uColorSteps;
    } else {
      // Crisp cinematic underwater optical polish (delicate edge vignette + soft contrast)
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - smoothstep(0.22, 0.78, dot(centered, centered)) * 0.24;
      col *= vig;
    }

    gl_FragColor = vec4(col, 1.0);
  }
`

interface PixelDitherRendererProps {
  styleMode: PixelStyleMode
}

export function PixelDitherRenderer({ styleMode }: PixelDitherRendererProps) {
  const { gl, scene, camera, size } = useThree()

  const { renderTarget, postScene, postCamera, postMaterial } = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(1280, 720, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      samples: 4,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
    })

    const pScene = new THREE.Scene()
    const pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const pMat = new THREE.ShaderMaterial({
      uniforms: {
        uSceneTex: { value: rt.texture },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uDitherAmount: { value: 0.05 },
        uColorSteps: { value: 18.0 },
        uPixelate: { value: 0.0 },
      },
      vertexShader: POST_VERT,
      fragmentShader: POST_FRAG,
      depthTest: false,
      depthWrite: false,
    })

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pMat)
    pScene.add(quad)

    return {
      renderTarget: rt,
      postScene: pScene,
      postCamera: pCam,
      postMaterial: pMat,
    }
  }, [])

  useEffect(() => {
    const aspect = Math.max(0.25, size.width / Math.max(1, size.height))
    const targetH = PIXEL_HEIGHT_BY_MODE[styleMode]

    if (styleMode === 'smooth' || targetH === 0) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(64, Math.round(size.width * dpr))
      const h = Math.max(64, Math.round(size.height * dpr))
      renderTarget.samples = 4
      renderTarget.texture.minFilter = THREE.LinearFilter
      renderTarget.texture.magFilter = THREE.LinearFilter
      renderTarget.texture.needsUpdate = true
      renderTarget.setSize(w, h)
      postMaterial.uniforms.uResolution.value.set(w, h)
      postMaterial.uniforms.uPixelate.value = 0.0
    } else {
      const pixelH = targetH
      const pixelW = Math.max(64, Math.round(pixelH * aspect))
      renderTarget.samples = 0
      renderTarget.texture.minFilter = THREE.NearestFilter
      renderTarget.texture.magFilter = THREE.NearestFilter
      renderTarget.texture.needsUpdate = true
      renderTarget.setSize(pixelW, pixelH)
      postMaterial.uniforms.uResolution.value.set(pixelW, pixelH)
      postMaterial.uniforms.uPixelate.value = 1.0
      postMaterial.uniforms.uDitherAmount.value = styleMode === 'pixel' ? 0.052 : 0.036
      postMaterial.uniforms.uColorSteps.value = styleMode === 'pixel' ? 18.0 : 22.0
    }
  }, [size.width, size.height, styleMode, renderTarget, postMaterial])

  useEffect(() => {
    return () => {
      renderTarget.dispose()
      postMaterial.dispose()
    }
  }, [renderTarget, postMaterial])

  useFrame(() => {
    gl.setRenderTarget(renderTarget)
    gl.clear()
    gl.render(scene, camera)

    gl.setRenderTarget(null)
    gl.render(postScene, postCamera)
  }, 1)

  return null
}
