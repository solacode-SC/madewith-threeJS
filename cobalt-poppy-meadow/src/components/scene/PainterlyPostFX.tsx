import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';

export default function PainterlyPostFX() {
  return (
    <EffectComposer multisampling={0}>
      <Bloom
        intensity={0.22}
        luminanceThreshold={0.92}
        luminanceSmoothing={0.32}
        mipmapBlur
      />
      <Vignette eskil={false} offset={0.32} darkness={0.18} />
    </EffectComposer>
  );
}
