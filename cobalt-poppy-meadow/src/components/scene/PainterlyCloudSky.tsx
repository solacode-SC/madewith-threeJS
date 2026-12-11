import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createPainterlySkyMaterial } from '../../core/meadowShaders';
import { MOOD_THEMES, type SkyMood } from '../../domain/meadowConfig';

interface PainterlyCloudSkyProps {
  skyMood: SkyMood;
}

export default function PainterlyCloudSky({ skyMood }: PainterlyCloudSkyProps) {
  const skyMat = useMemo(() => createPainterlySkyMaterial(), []);

  useEffect(() => {
    const theme = MOOD_THEMES[skyMood];
    skyMat.uniforms.uSunDir.value.set(...theme.sunPosition).normalize();
    skyMat.uniforms.uSunColor.value.set(theme.sunColor);
    skyMat.uniforms.uTopColor.value.set(theme.skyTopColor);
    skyMat.uniforms.uMidColor.value.set(theme.skyMidColor);
    skyMat.uniforms.uHorizonColor.value.set(theme.skyHorizonColor);

    if (skyMood === 'golden-hour') {
      skyMat.uniforms.uCloudWhite.value.set('#FFE4BE');
      skyMat.uniforms.uCloudGrey.value.set('#BA8672');
    } else if (skyMood === 'lavender-twilight') {
      skyMat.uniforms.uCloudWhite.value.set('#BAAFD8');
      skyMat.uniforms.uCloudGrey.value.set('#3E3B5C');
    } else if (skyMood === 'misty-dawn') {
      skyMat.uniforms.uCloudWhite.value.set('#FFF2EA');
      skyMat.uniforms.uCloudGrey.value.set('#9FB4C8');
    } else {
      skyMat.uniforms.uCloudWhite.value.set('#FFFFFF');
      skyMat.uniforms.uCloudGrey.value.set('#9CB2C9');
    }
  }, [skyMood, skyMat]);

  useFrame((state) => {
    skyMat.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh material={skyMat} name="PainterlySkyDome">
      <sphereGeometry args={[320, 32, 24]} />
    </mesh>
  );
}
