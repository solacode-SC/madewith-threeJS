import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { createMountainRidgeShaderMaterial } from '../../core/meadowShaders';
import { MOOD_THEMES, type SkyMood } from '../../domain/meadowConfig';

interface DistantRidgeMountainsProps {
  skyMood: SkyMood;
}

export default function DistantRidgeMountains({ skyMood }: DistantRidgeMountainsProps) {
  // 3 depth-layered alpine & foothill ridge shaders with natural rock/forest & aerial perspective
  const layer1Mat = useMemo(
    () => createMountainRidgeShaderMaterial('#5B6C68', '#334E3C', 0.95),
    []
  );
  const layer2Mat = useMemo(
    () => createMountainRidgeShaderMaterial('#647488', '#3E5568', 1.15),
    []
  );
  const layer3Mat = useMemo(
    () => createMountainRidgeShaderMaterial('#7A8BA3', '#52657E', 1.35),
    []
  );

  useEffect(() => {
    const theme = MOOD_THEMES[skyMood];
    const sunDir = new THREE.Vector3(...theme.sunPosition).normalize();
    const fogDensity =
      skyMood === 'misty-dawn' ? 0.0085 : skyMood === 'lavender-twilight' ? 0.0082 : 0.0066;

    const mats = [layer1Mat, layer2Mat, layer3Mat];
    for (const mat of mats) {
      mat.uniforms.uSunDir.value.copy(sunDir);
      mat.uniforms.uSunColor.value.set(theme.sunColor);
      mat.uniforms.uAmbientColor.value.set(theme.ambientColor);
      mat.uniforms.uFogColor.value.set(theme.fogColor);
      mat.uniforms.uFogDensity.value = fogDensity;
    }
  }, [skyMood, layer1Mat, layer2Mat, layer3Mat]);

  // Build 3 sculpted ridged-noise alpine mountain ranges
  const ridges = useMemo(() => {
    const createRidgeGeometry = (
      width: number,
      depth: number,
      baseHeight: number,
      freq: number,
      amp: number,
      seed: number
    ) => {
      const geo = new THREE.PlaneGeometry(width, depth, 140, 36);
      geo.rotateX(-Math.PI * 0.5);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);

        // Ridged multi-octave alpine silhouettes (sharp natural peaks & valleys)
        const n1 = Math.sin(x * freq + seed) * Math.cos(z * freq * 0.5 + seed * 0.7);
        const ridge1 = 1.0 - Math.abs(Math.sin(x * freq * 1.35 + seed * 1.3));
        const ridge2 = 1.0 - Math.abs(Math.cos(x * freq * 2.8 + z * 0.04 + seed));
        const detail = Math.sin(x * freq * 6.2 + z * 0.12) * 0.12;

        const curve = (n1 * 0.45 + ridge1 * 0.75 + ridge2 * 0.32 + detail) * amp;
        const taper = Math.pow(Math.max(0, 1 - Math.abs(z / (depth * 0.5))), 1.35);
        pos.setY(i, baseHeight + curve * taper);
      }
      geo.computeVertexNormals();
      return geo;
    };

    return {
      geo1: createRidgeGeometry(320, 56, 16, 0.021, 11.5, 0.6),
      geo2: createRidgeGeometry(360, 62, 28, 0.016, 18.5, 2.1),
      geo3: createRidgeGeometry(420, 74, 42, 0.011, 28.0, 4.3),
    };
  }, []);

  return (
    <group name="DistantRidgeMountains">
      <mesh geometry={ridges.geo1} material={layer1Mat} position={[0, -2, -92]} />
      <mesh geometry={ridges.geo2} material={layer2Mat} position={[0, 2, -142]} />
      <mesh geometry={ridges.geo3} material={layer3Mat} position={[0, 6, -195]} />
    </group>
  );
}
