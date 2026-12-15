import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import {
  MOOD_THEMES,
  PIXEL_HEIGHT_BY_MODE,
  type MoodPresetId,
  type RenderStyleMode,
} from './palette'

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
  uniform float uPixelMode; // 1.0 = pixel art, 0.0 = smooth HD
  uniform vec3 uTint;

  varying vec2 vUv;

  float bayer4x4(vec2 p) {
    int x = int(mod(p.x, 4.0));
    int y = int(mod(p.y, 4.0));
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
    return (m + 0.5) / 16.0 - 0.5;
  }

  void main() {
    vec2 uv = vUv;
    vec2 pixelCoord = floor(vUv * uResolution);

    if (uPixelMode > 0.5) {
      uv = (pixelCoord + 0.5) / uResolution;
    }

    vec3 col = texture2D(uSceneTex, uv).rgb;

    // Soft warm sunlight bloom on bright windows, grass highlights, and vanishing doorway
    vec2 texel = 1.0 / uResolution;
    vec3 bloom = vec3(0.0);
    float r = uPixelMode > 0.5 ? 1.8 : 3.6;
    bloom += max(vec3(0.0), texture2D(uSceneTex, uv + texel * vec2( r,  0.0)).rgb - 0.85);
    bloom += max(vec3(0.0), texture2D(uSceneTex, uv + texel * vec2(-r,  0.0)).rgb - 0.85);
    bloom += max(vec3(0.0), texture2D(uSceneTex, uv + texel * vec2( 0.0,  r)).rgb - 0.85);
    bloom += max(vec3(0.0), texture2D(uSceneTex, uv + texel * vec2( 0.0, -r)).rgb - 0.85);
    bloom += max(vec3(0.0), texture2D(uSceneTex, uv + texel * vec2( r,  r) * 0.7).rgb - 0.85);
    bloom += max(vec3(0.0), texture2D(uSceneTex, uv + texel * vec2(-r, -r) * 0.7).rgb - 0.85);
    bloom += max(vec3(0.0), texture2D(uSceneTex, uv + texel * vec2( r, -r) * 0.7).rgb - 0.85);
    bloom += max(vec3(0.0), texture2D(uSceneTex, uv + texel * vec2(-r,  r) * 0.7).rgb - 0.85);
    bloom *= 0.09;

    col += bloom * vec3(1.08, 0.98, 0.88);

    // Convert linear WebGLRenderTarget color to display sRGB so dusty rose-plum hues stay luminous
    col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));

    // Subtle nostalgic palette quantization + ordered Bayer micro-dithering in pixel modes
    if (uPixelMode > 0.5) {
      float levels = 36.0;
      float dither = bayer4x4(pixelCoord) * (0.55 / levels);
      col = floor(clamp(col + dither, 0.0, 1.0) * levels + 0.5) / levels;
    }

    // Apply warm sunset color grading & gentle nostalgic corner vignette
    col *= uTint;
    vec2 vig = (vUv - 0.5) * vec2(0.95, 0.82);
    float vignette = 1.0 - dot(vig, vig) * 0.22;
    col *= vignette;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`

interface PixelPostProcessorProps {
  renderStyle: RenderStyleMode
  mood: MoodPresetId
}

export function PixelPostProcessor({ renderStyle, mood }: PixelPostProcessorProps) {
  const { gl, scene, camera, size } = useThree()
  const theme = MOOD_THEMES[mood]

  const { target, postScene, postCamera, postMat } = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(320, 200, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
    })

    const pScene = new THREE.Scene()
    const pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const pMat = new THREE.ShaderMaterial({
      uniforms: {
        uSceneTex: { value: rt.texture },
        uResolution: { value: new THREE.Vector2(320, 200) },
        uPixelMode: { value: 1.0 },
        uTint: { value: new THREE.Vector3(...theme.tintRgb) },
      },
      vertexShader: POST_VERT,
      fragmentShader: POST_FRAG,
      depthTest: false,
      depthWrite: false,
    })

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pMat)
    pScene.add(quad)

    return { target: rt, postScene: pScene, postCamera: pCam, postMat: pMat }
  }, [])

  useEffect(() => {
    postMat.uniforms.uTint.value.set(...theme.tintRgb)
  }, [theme, postMat])

  useEffect(() => {
    const aspect = Math.max(0.25, size.width / Math.max(1, size.height))
    const pixelH = PIXEL_HEIGHT_BY_MODE[renderStyle]
    const isPixel = pixelH > 0

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = isPixel ? Math.max(96, Math.round(pixelH * aspect)) : Math.max(1, Math.round(size.width * dpr))
    const h = isPixel ? pixelH : Math.max(1, Math.round(size.height * dpr))

    target.texture.minFilter = isPixel ? THREE.NearestFilter : THREE.LinearFilter
    target.texture.magFilter = isPixel ? THREE.NearestFilter : THREE.LinearFilter
    target.texture.needsUpdate = true
    target.setSize(w, h)

    postMat.uniforms.uResolution.value.set(w, h)
    postMat.uniforms.uPixelMode.value = isPixel ? 1.0 : 0.0
  }, [size.width, size.height, renderStyle, target, postMat])

  useEffect(() => {
    return () => {
      target.dispose()
      postMat.dispose()
    }
  }, [target, postMat])

  useFrame(() => {
    gl.setRenderTarget(target)
    gl.clear()
    gl.render(scene, camera)

    gl.setRenderTarget(null)
    gl.render(postScene, postCamera)
  }, 1)

  return null
}
