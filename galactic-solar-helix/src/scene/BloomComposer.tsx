import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

interface BloomComposerProps {
  enabled: boolean
}

export function BloomComposer({ enabled }: BloomComposerProps) {
  const { gl, scene, camera, size } = useThree()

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
    // Tuned for crisp FHD: planets stay razor sharp while Sgr A*, Fermi lobes, Sun & ribbons glow
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      0.66, // strength
      0.46, // radius
      0.28 // threshold
    )
    const outputPass = new OutputPass()

    comp.addPass(renderPass)
    comp.addPass(bloom)
    comp.addPass(outputPass)

    return { composer: comp, bloomPass: bloom }
  }, [gl, scene, camera])

  useEffect(() => {
    const pr = gl.getPixelRatio()
    composer.setPixelRatio(pr)
    composer.setSize(size.width, size.height)
    bloomPass.resolution.set(size.width * pr, size.height * pr)
  }, [composer, bloomPass, gl, size.width, size.height])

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
