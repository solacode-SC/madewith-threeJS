import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createMeadowTerrainShaderMaterial } from '../../core/meadowShaders';
import { MOOD_THEMES, type SkyMood } from '../../domain/meadowConfig';
import { getMeadowHeight } from '../../domain/meadowLayout';

interface MeadowTerrainProps {
  skyMood: SkyMood;
}

export default function MeadowTerrain({ skyMood }: MeadowTerrainProps) {
  const terrainShaderMat = useMemo(() => createMeadowTerrainShaderMaterial(), []);

  // 1. Procedural Sculpted Rolling Hill Mesh
  const terrainGeo = useMemo(() => {
    // 240m wide, 260m deep, 180x180 segments for crisp hill contours
    const width = 240;
    const depth = 260;
    const segX = 180;
    const segZ = 180;

    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI * 0.5);

    // Center terrain around Z = -60 so it extends from +20 to -140
    geo.translate(0, 0, -60);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getMeadowHeight(x, z));
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Update lighting and atmosphere colors
  useEffect(() => {
    const theme = MOOD_THEMES[skyMood];
    terrainShaderMat.uniforms.uSunDir.value.set(...theme.sunPosition).normalize();
    terrainShaderMat.uniforms.uSunColor.value.set(theme.sunColor);
    terrainShaderMat.uniforms.uAmbientColor.value.set(theme.ambientColor);
    terrainShaderMat.uniforms.uFogColor.value.set(theme.fogColor);
    terrainShaderMat.uniforms.uFogDensity.value =
      skyMood === 'misty-dawn' ? 0.0085 : skyMood === 'lavender-twilight' ? 0.008 : 0.0064;

    if (skyMood === 'golden-hour') {
      terrainShaderMat.uniforms.uSageGreen.value.set('#5C6834');
      terrainShaderMat.uniforms.uCeladon.value.set('#808A42');
      terrainShaderMat.uniforms.uChartreuse.value.set('#A69648');
      terrainShaderMat.uniforms.uOliveDeep.value.set('#36401E');
      terrainShaderMat.uniforms.uChalkPath.value.set('#DFC7A2');
      terrainShaderMat.uniforms.uChalkPathEdge.value.set('#A68C68');
    } else if (skyMood === 'lavender-twilight') {
      terrainShaderMat.uniforms.uSageGreen.value.set('#2A3A3A');
      terrainShaderMat.uniforms.uCeladon.value.set('#384B4A');
      terrainShaderMat.uniforms.uChartreuse.value.set('#435356');
      terrainShaderMat.uniforms.uOliveDeep.value.set('#192428');
      terrainShaderMat.uniforms.uChalkPath.value.set('#85869C');
      terrainShaderMat.uniforms.uChalkPathEdge.value.set('#5B5D72');
    } else if (skyMood === 'misty-dawn') {
      terrainShaderMat.uniforms.uSageGreen.value.set('#46643C');
      terrainShaderMat.uniforms.uCeladon.value.set('#688450');
      terrainShaderMat.uniforms.uChartreuse.value.set('#849B5C');
      terrainShaderMat.uniforms.uOliveDeep.value.set('#2A4024');
      terrainShaderMat.uniforms.uChalkPath.value.set('#D6CFC2');
      terrainShaderMat.uniforms.uChalkPathEdge.value.set('#968E7E');
    } else {
      // Crisp Sunlit Alpine Meadow Noon
      terrainShaderMat.uniforms.uSageGreen.value.set('#4A6B37');
      terrainShaderMat.uniforms.uCeladon.value.set('#6E8E49');
      terrainShaderMat.uniforms.uChartreuse.value.set('#8CA654');
      terrainShaderMat.uniforms.uOliveDeep.value.set('#2B4421');
      terrainShaderMat.uniforms.uChalkPath.value.set('#D8CEB9');
      terrainShaderMat.uniforms.uChalkPathEdge.value.set('#9A8E76');
    }
  }, [skyMood, terrainShaderMat]);

  useFrame((state) => {
    terrainShaderMat.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh
      geometry={terrainGeo}
      material={terrainShaderMat}
      receiveShadow
      name="MeadowTerrain"
    />
  );
}
