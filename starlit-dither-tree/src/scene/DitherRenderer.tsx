import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { PALETTE, PIXEL_HEIGHT_BY_MODE, type PixelResolutionMode } from './palette'

const DITHER_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const DITHER_FRAG = /* glsl */ `
  uniform sampler2D uSceneTex;
  uniform vec2 uResolution;
  uniform vec3 uBgColor;
  uniform vec3 uFgColor;

  varying vec2 vUv;

  // Classic 4x4 ordered Bayer dithering matrix (exact pixel-art checkerboard & dots)
  float bayer4x4(vec2 pixel) {
    int x = int(mod(pixel.x, 4.0));
    int y = int(mod(pixel.y, 4.0));
    int index = y * 4 + x;

    float m = 0.0;
    if (index == 0)  m = 0.0;
    else if (index == 1)  m = 8.0;
    else if (index == 2)  m = 2.0;
    else if (index == 3)  m = 10.0;
    else if (index == 4)  m = 12.0;
    else if (index == 5)  m = 4.0;
    else if (index == 6)  m = 14.0;
    else if (index == 7)  m = 6.0;
    else if (index == 8)  m = 3.0;
    else if (index == 9)  m = 11.0;
    else if (index == 10) m = 1.0;
    else if (index == 11) m = 9.0;
    else if (index == 12) m = 15.0;
    else if (index == 13) m = 7.0;
    else if (index == 14) m = 13.0;
    else m = 5.0;

    return (m + 0.5) / 16.0;
  }

  void main() {
    // Snap UV to exact virtual pixel center for razor-sharp nearest-neighbor pixel art
    vec2 pixelCoord = floor(vUv * uResolution);
    vec2 snappedUV = (pixelCoord + 0.5) / uResolution;

    vec4 sampleData = texture2D(uSceneTex, snappedUV);
    float lum = sampleData.r;
    float sharpMask = sampleData.g;

    float bit;
    vec3 color;

    if (sharpMask > 0.35 && sharpMask < 0.65) {
      // Blazing red dragon fire & red fire water reflections (Bayer-dithered crimson/scarlet!)
      float threshold = bayer4x4(pixelCoord);
      bit = step(threshold, lum);
      vec3 crimson = vec3(0.88, 0.14, 0.15);
      vec3 hotRed  = vec3(1.0, 0.33, 0.16);
      vec3 fireCol = mix(crimson, hotRed, step(0.78, lum));
      color = mix(uBgColor, fireCol, bit);
    } else if (sharpMask >= 0.65) {
      // Stars, fireflies, shoreline rim, and horizontal water reflection lines stay 100% crisp
      bit = step(0.45, lum);
      color = mix(uBgColor, uFgColor, bit);
    } else {
      // Tree canopy, trunk, mountain, dragon, and islands get 4x4 ordered Bayer dithering
      float threshold = bayer4x4(pixelCoord);
      bit = step(threshold, lum);
      color = mix(uBgColor, uFgColor, bit);
    }

    gl_FragColor = vec4(color, 1.0);
  }
`

interface DitherRendererProps {
  resolutionMode: PixelResolutionMode
  windEnabled: boolean
  lakeRef: React.RefObject<THREE.Mesh | null>
  lakeMaterialRef: React.RefObject<THREE.ShaderMaterial | null>
  rippleStateRef: React.RefObject<{ origin: THREE.Vector3; age: number }>
  dragonPosRef: React.RefObject<THREE.Vector3>
}

export function DitherRenderer({
  resolutionMode,
  windEnabled,
  lakeRef,
  lakeMaterialRef,
  rippleStateRef,
  dragonPosRef,
}: DitherRendererProps) {
  const { gl, scene, camera, size } = useThree()

  const { mainTarget, reflTarget, postScene, postCamera, postMaterial, reflCamera } =
    useMemo(() => {
      const rtOpts: THREE.RenderTargetOptions = {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
        depthBuffer: true,
        stencilBuffer: false,
        generateMipmaps: false,
      }

      const mTarget = new THREE.WebGLRenderTarget(256, 156, rtOpts)
      const rTarget = new THREE.WebGLRenderTarget(256, 156, rtOpts)

      const pScene = new THREE.Scene()
      const pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
      const pMat = new THREE.ShaderMaterial({
        uniforms: {
          uSceneTex: { value: mTarget.texture },
          uResolution: { value: new THREE.Vector2(256, 156) },
          uBgColor: { value: new THREE.Vector3(...PALETTE.bgRgb) },
          uFgColor: { value: new THREE.Vector3(...PALETTE.fgRgb) },
        },
        vertexShader: DITHER_VERT,
        fragmentShader: DITHER_FRAG,
        depthTest: false,
        depthWrite: false,
      })

      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pMat)
      pScene.add(quad)

      const rCam = new THREE.PerspectiveCamera(42, 1, 0.1, 240)

      return {
        mainTarget: mTarget,
        reflTarget: rTarget,
        postScene: pScene,
        postCamera: pCam,
        postMaterial: pMat,
        reflCamera: rCam,
      }
    }, [])

  // Resize virtual pixel render targets whenever viewport or resolution mode changes
  useEffect(() => {
    const aspect = Math.max(0.25, size.width / Math.max(1, size.height))
    const pixelH = PIXEL_HEIGHT_BY_MODE[resolutionMode]
    const pixelW = Math.max(64, Math.round(pixelH * aspect))

    mainTarget.setSize(pixelW, pixelH)
    reflTarget.setSize(pixelW, pixelH)
    postMaterial.uniforms.uResolution.value.set(pixelW, pixelH)

    if (lakeMaterialRef.current) {
      lakeMaterialRef.current.uniforms.uResolution.value.set(pixelW, pixelH)
    }
  }, [size.width, size.height, resolutionMode, mainTarget, reflTarget, postMaterial, lakeMaterialRef])

  useEffect(() => {
    return () => {
      mainTarget.dispose()
      reflTarget.dispose()
      postMaterial.dispose()
    }
  }, [mainTarget, reflTarget, postMaterial])

  const tempForward = useMemo(() => new THREE.Vector3(), [])
  const tempLookTarget = useMemo(() => new THREE.Vector3(), [])
  const clearColor = useMemo(() => new THREE.Color(0, 0, 0), [])

  // Master render loop (priority 1 takes over default R3F render)
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const elapsed = clock.getElapsedTime()

    // Advance click-ripple timer
    if (rippleStateRef.current.age >= 0) {
      rippleStateRef.current.age += dt
      if (rippleStateRef.current.age > 3.0) {
        rippleStateRef.current.age = -1
      }
    }

    // Sync planar reflection camera across y = 0
    if (camera instanceof THREE.PerspectiveCamera) {
      reflCamera.fov = camera.fov
      reflCamera.aspect = camera.aspect
      reflCamera.near = camera.near
      reflCamera.far = camera.far
      reflCamera.updateProjectionMatrix()
    }

    camera.getWorldDirection(tempForward)
    reflCamera.position.set(camera.position.x, -camera.position.y, camera.position.z)
    tempLookTarget.set(
      camera.position.x + tempForward.x * 10,
      -(camera.position.y + tempForward.y * 10),
      camera.position.z + tempForward.z * 10,
    )
    reflCamera.up.set(0, 1, 0)
    reflCamera.lookAt(tempLookTarget)
    reflCamera.updateMatrixWorld()

    // Update lake uniforms
    const lakeMat = lakeMaterialRef.current
    if (lakeMat) {
      lakeMat.uniforms.uReflectionTex.value = reflTarget.texture
      lakeMat.uniforms.uTime.value = elapsed
      lakeMat.uniforms.uWindEnabled.value = windEnabled ? 1.0 : 0.0
      lakeMat.uniforms.uRippleOrigin.value.copy(rippleStateRef.current.origin)
      lakeMat.uniforms.uRippleAge.value = rippleStateRef.current.age
      lakeMat.uniforms.uDragonPos.value.copy(dragonPosRef.current)
    }

    gl.setClearColor(clearColor, 1)

    // Pass 1: Render mirrored reflection (with lake hidden)
    const lakeMesh = lakeRef.current
    if (lakeMesh) lakeMesh.visible = false
    gl.setRenderTarget(reflTarget)
    gl.clear()
    gl.render(scene, reflCamera)
    if (lakeMesh) lakeMesh.visible = true

    // Pass 2: Render main scene into virtual pixel-grid render target
    gl.setRenderTarget(mainTarget)
    gl.clear()
    gl.render(scene, camera)

    // Pass 3: Render 1-bit Bayer dithered pixel art to the canvas
    gl.setRenderTarget(null)
    gl.render(postScene, postCamera)
  }, 1)

  return null
}
