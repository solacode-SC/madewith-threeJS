import { useMemo } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'

const LAKE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec4 vClipPos;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vClipPos = projectionMatrix * viewMatrix * worldPos;
    gl_Position = vClipPos;
  }
`

const LAKE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uReflectionTex;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uWindEnabled;
  uniform vec3 uRippleOrigin;
  uniform float uRippleAge;
  uniform vec3 uDragonPos;

  varying vec3 vWorldPos;
  varying vec4 vClipPos;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise1D(float x) {
    float i = floor(x);
    float f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    float a = fract(sin(i * 127.1) * 43758.5453);
    float b = fract(sin((i + 1.0) * 127.1) * 43758.5453);
    return mix(a, b, f);
  }

  void main() {
    // Screen-space UV in [0, 1]
    vec2 ndc = vClipPos.xy / vClipPos.w;
    vec2 screenUV = ndc * 0.5 + 0.5;

    // Virtual pixel row on the quantized low-res render target
    float row = floor(gl_FragCoord.y);
    float col = floor(gl_FragCoord.x);

    float animT = uTime * mix(0.15, 1.0, uWindEnabled);

    // Horizontal scanline wave displacement (stronger further from shoreline)
    float distFromCenter = length(vWorldPos.xz);
    float rippleAmp = (0.005 + 0.009 * smoothstep(0.4, 5.5, distFromCenter)) * mix(0.4, 1.0, uWindEnabled);
    float waveOffset =
      sin(row * 0.9 + animT * 1.65) * rippleAmp +
      sin(row * 2.15 - animT * 1.15) * rippleAmp * 0.45;

    // Sample planar reflection (vertical mirror: 1.0 - screenUV.y)
    vec2 reflUV = vec2(clamp(screenUV.x + waveOffset, 0.001, 0.999), clamp(1.0 - screenUV.y, 0.001, 0.999));
    vec4 refl = texture2D(uReflectionTex, reflUV);

    // Keep reflected tree/shoreline silhouettes (B > 0.5) as well as bright star glints & red fire
    float reflLum = refl.r;
    float isReflectedFire = step(0.35, refl.g) * step(refl.g, 0.65) * step(0.12, reflLum);
    float isReflectedForm = max(max(step(0.5, refl.b), step(0.7, reflLum)), isReflectedFire);

    // Authentic 1-bit horizontal scanline bands:
    // Alternate lit horizontal ripple rows with dark water troughs, just like the artwork
    float isScanRow = step(0.5, mod(row, 2.0));

    // Break reflection lines into authentic horizontal cream dashes & pixel dots
    float rowSeed = row * 17.31;
    float dashWave1 = noise1D(col * 0.14 + rowSeed + animT * 0.55);
    float dashWave2 = noise1D(col * 0.36 - rowSeed * 0.5 - animT * 0.38);
    float dashPattern = dashWave1 * 0.65 + dashWave2 * 0.35;

    // Brighter parts of the tree reflection produce longer continuous dashes;
    // darker dithered edges break into sparse dots
    float threshold = mix(0.64, 0.22, clamp(reflLum, 0.0, 1.0));
    float reflDash = isReflectedForm * isScanRow * step(threshold, dashPattern);

    // Subtle secondary faint shimmer dots on the occasional off-row near very bright reflections
    float faintSpark =
      isReflectedForm *
      (1.0 - isScanRow) *
      step(0.86, reflLum) *
      step(0.92, hash12(vec2(floor(col * 0.5), row + floor(animT * 1.5))));

    // Scattered horizontal ambient water gleam streaks across the dark lake
    // (echoing the floating horizontal dashes on the left & right of the reference)
    float streakRow = step(0.955, hash12(vec2(13.7, row)));
    float streakSeg = noise1D(col * 0.09 + row * 7.1 + animT * 0.18);
    float farEnough = smoothstep(2.2, 4.0, abs(vWorldPos.x)) * smoothstep(14.0, 4.5, distFromCenter);
    float ambientStreak = streakRow * step(0.76, streakSeg) * farEnough * isScanRow;

    // Interactive expanding pixel ripple ring where user clicked on the water
    float clickRipple = 0.0;
    if (uRippleAge >= 0.0 && uRippleAge < 2.8) {
      float rDist = length(vWorldPos.xz - uRippleOrigin.xz);
      float ringRadius = uRippleAge * 2.1;
      float ringWidth = 0.14;
      float ring = 1.0 - smoothstep(0.0, ringWidth, abs(rDist - ringRadius));
      float fade = 1.0 - smoothstep(1.2, 2.8, uRippleAge);
      clickRipple = step(0.45, ring * fade) * isScanRow;
    }

    // Spontaneous ambient nature ripples (falling leaf / fish-kiss rings on the calm lake)
    float ambCycleA = mod(animT * 0.42, 4.5);
    float ambDistA = length(vWorldPos.xz - vec2(-2.7, 2.1));
    float ambRingA = (1.0 - smoothstep(0.0, 0.11, abs(ambDistA - ambCycleA * 0.95))) * (1.0 - smoothstep(1.1, 2.6, ambCycleA));

    float ambCycleB = mod(animT * 0.38 + 2.3, 5.2);
    float ambDistB = length(vWorldPos.xz - vec2(3.1, 1.8));
    float ambRingB = (1.0 - smoothstep(0.0, 0.11, abs(ambDistB - ambCycleB * 0.9))) * (1.0 - smoothstep(1.2, 2.8, ambCycleB));

    float ambientRipples = step(0.55, max(ambRingA, ambRingB)) * isScanRow;

    // Soft rhythmic lapping ripples hugging the hero island AND the 3 satellite islands
    float eHero = length(vWorldPos.xz / vec2(1.75, 1.08));
    float eWillow = length((vWorldPos.xz - vec2(-6.4, -2.8)) / vec2(1.85, 1.32));
    float ePine = length((vWorldPos.xz - vec2(6.6, -2.0)) / vec2(1.65, 1.25));
    float eBonsai = length((vWorldPos.xz - vec2(-2.4, -8.6)) / vec2(2.05, 1.32));
    float minShore = min(min(eHero, eWillow), min(ePine, eBonsai));

    float shoreWave = sin(minShore * 15.0 - animT * 2.2);
    float shoreBand = smoothstep(0.94, 1.06, minShore) * smoothstep(1.65, 1.15, minShore);
    float shoreLap = step(0.78, shoreWave) * shoreBand * isScanRow * step(0.38, dashWave1);

    // Shimmering BLOOD-RED moonlight glitter track stretching from the huge Red Moon (-16.5, -36.0) across the lake!
    vec2 toMoon = normalize(vec2(-16.5, -36.0));
    float alongMoon = dot(vWorldPos.xz, toMoon);
    float perpMoon = abs(vWorldPos.x * (-toMoon.y) + vWorldPos.z * toMoon.x);
    float moonTrack = smoothstep(5.4, 0.35, perpMoon) * smoothstep(-4.0, 8.0, alongMoon) * smoothstep(56.0, 20.0, alongMoon);
    float moonGlintNoise = noise1D(col * 0.22 + row * 9.3 + animT * 1.35);
    float moonShimmer = moonTrack * step(0.58, moonGlintNoise) * isScanRow;

    // Gentle twinkling starlight micro-glints across the dark water troughs
    float starSparkCell = hash12(vec2(floor(col * 0.35), floor(row * 0.5) + floor(animT * 1.8) * 0.01));
    float starGlint = step(0.992, starSparkCell) * (1.0 - isReflectedForm) * smoothstep(2.0, 6.0, distFromCenter);

    // Real-time dragon wing-downdraft wake when the dragon swoops low over the lake
    float dragonWake = 0.0;
    if (uDragonPos.y < 5.2) {
      float dHoriz = length(vWorldPos.xz - uDragonPos.xz);
      float lowStrength = 1.0 - smoothstep(1.8, 5.2, uDragonPos.y);
      float wakeRing = sin(dHoriz * 5.2 - animT * 6.5);
      float wakeMask = smoothstep(3.2, 0.4, dHoriz) * lowStrength;
      dragonWake = step(0.72, wakeRing * wakeMask) * isScanRow;
    }

    // Subtle flowing water current glints across open water
    float currentWave = sin(vWorldPos.z * 2.1 + vWorldPos.x * 0.35 + animT * 0.85);
    float currentGlint = step(0.95, currentWave) * step(0.84, dashWave2) * isScanRow * smoothstep(2.2, 5.0, distFromCenter);

    float waterBit = clamp(
      reflDash + faintSpark + ambientStreak + clickRipple + ambientRipples + shoreLap + starGlint + dragonWake + currentGlint,
      0.0,
      1.0
    );

    // Fade distant horizon cleanly into midnight navy (pushed far out so moon & far mountain reflect cleanly!)
    float horizonFade = 1.0 - smoothstep(54.0, 92.0, distFromCenter);
    waterBit *= horizonFade;

    // Reflected red moon, red moonlight glitter path, or red dragon fire -> output G = 0.5 (blazing RED water reflection!)
    float redMoonOrFire = max(isReflectedFire * reflDash, moonShimmer * 0.92) * horizonFade;
    if (redMoonOrFire > 0.45) {
      float redLum = max(clamp(reflLum * 1.15, 0.55, 1.0) * isReflectedFire, moonShimmer * 0.82);
      gl_FragColor = vec4(clamp(redLum, 0.48, 1.0), 0.5, 0.0, 1.0);
    } else {
      // Output R = 0/1 bit, G = 1.0 (sharp 1-bit bypass so scanlines stay crisp!)
      gl_FragColor = vec4(waterBit, 1.0, 0.0, 1.0);
    }
  }
`

interface LakeReflectionProps {
  lakeRef: React.RefObject<THREE.Mesh | null>
  materialRef: React.RefObject<THREE.ShaderMaterial | null>
  onWaterClick: (point: THREE.Vector3) => void
}

export function LakeReflection({
  lakeRef,
  materialRef,
  onWaterClick,
}: LakeReflectionProps) {
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uReflectionTex: { value: null },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(240, 156) },
        uWindEnabled: { value: 1.0 },
        uRippleOrigin: { value: new THREE.Vector3(0, 0, 0) },
        uRippleAge: { value: -1.0 },
        uDragonPos: { value: new THREE.Vector3(0, 99, 0) },
      },
      vertexShader: LAKE_VERTEX_SHADER,
      fragmentShader: LAKE_FRAGMENT_SHADER,
    })
  }, [])

  materialRef.current = material

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    // Only trigger ripple on quick tap/click on the lake surface
    if (e.delta <= 6) {
      onWaterClick(e.point.clone())
    }
  }

  return (
    <mesh
      ref={lakeRef}
      name="starlit-lake"
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      material={material}
      onPointerDown={handlePointerDown}
    >
      <planeGeometry args={[200, 200, 1, 1]} />
    </mesh>
  )
}
