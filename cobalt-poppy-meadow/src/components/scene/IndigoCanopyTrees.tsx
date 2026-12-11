import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createIndigoCanopyShaderMaterial,
  createRealisticLeafClusterMaterial,
  createTrunkShaderMaterial,
} from '../../core/meadowShaders';
import {
  createLeafClusterCardGeometry,
  createPainterlyCanopyPuffGeometry,
  createPainterlyTrunkGeometry,
} from '../../core/treeGeometries';
import { MOOD_THEMES, type SkyMood } from '../../domain/meadowConfig';
import { NATURE_TREES, getMeadowHeight, pseudoRandom } from '../../domain/meadowLayout';

interface IndigoCanopyTreesProps {
  skyMood: SkyMood;
}

export default function IndigoCanopyTrees({ skyMood }: IndigoCanopyTreesProps) {
  const leafInstancesRef = useRef<THREE.InstancedMesh>(null);

  // 1. Shaded Inner Core Canopy Materials (gives dense depth inside tree crowns)
  const deepIndigoMat = useMemo(() => createIndigoCanopyShaderMaterial('#132944'), []);
  const navyCobaltMat = useMemo(() => createIndigoCanopyShaderMaterial('#173352'), []);
  const ultramarineMat = useMemo(() => createIndigoCanopyShaderMaterial('#1C3C5E'), []);
  const sageOliveMat = useMemo(() => createIndigoCanopyShaderMaterial('#243E28'), []);

  // 2. Photorealistic Outer Instanced Leaf-Spray Material (dappled sunlit foliage)
  const leafClusterMat = useMemo(
    () => createRealisticLeafClusterMaterial('#1E4658', '#4A7F76', '#0A1A26'),
    []
  );

  // 3. Furrowed Natural Bark Shader
  const trunkMat = useMemo(() => createTrunkShaderMaterial(), []);

  // 4. Reusable Geometries
  const puffGeos = useMemo(
    () => [
      createPainterlyCanopyPuffGeometry(1.0, 10),
      createPainterlyCanopyPuffGeometry(1.0, 25),
      createPainterlyCanopyPuffGeometry(1.0, 42),
      createPainterlyCanopyPuffGeometry(1.0, 77),
    ],
    []
  );
  const leafCardGeo = useMemo(() => createLeafClusterCardGeometry(1.25), []);

  const leftSentinelTrunkGeo = useMemo(() => createPainterlyTrunkGeometry(5.2, 0.3, true), []);
  const rightSentinelTrunkGeo = useMemo(() => createPainterlyTrunkGeometry(5.8, 0.31, false), []);
  const standardTrunkGeo = useMemo(() => createPainterlyTrunkGeometry(3.2, 0.21, false), []);

  // Precompute all tree crown lobe specs and instanced leaf cluster transforms
  const { treeSpecs, leafTransforms } = useMemo(() => {
    const specs: {
      pos: [number, number, number];
      scale: number;
      trunkGeo: THREE.BufferGeometry;
      foliageMat: THREE.ShaderMaterial;
      lobes: { offset: [number, number, number]; scale: [number, number, number]; geoIdx: number }[];
    }[] = [];

    const leaves: {
      x: number;
      y: number;
      z: number;
      scale: number;
      rx: number;
      ry: number;
      rz: number;
      color: THREE.Color;
    }[] = [];

    let seed = 700;

    NATURE_TREES.forEach((t, idx) => {
      const terrainY = getMeadowHeight(t.x, t.z);

      let foliageMat = deepIndigoMat;
      let leafTintHex = '#234C6B';
      if (t.colorType === 'navy-cobalt') {
        foliageMat = navyCobaltMat;
        leafTintHex = '#285678';
      } else if (t.colorType === 'ultramarine') {
        foliageMat = ultramarineMat;
        leafTintHex = '#2E6284';
      } else if (t.colorType === 'sage-olive') {
        foliageMat = sageOliveMat;
        leafTintHex = '#3E6B42';
      }

      const isLeftSentinel = Boolean(t.isSentinel && t.x < 0);
      const isRightSentinel = Boolean(t.isSentinel && t.x > 0);
      const trunkGeo = isLeftSentinel
        ? leftSentinelTrunkGeo
        : isRightSentinel
        ? rightSentinelTrunkGeo
        : standardTrunkGeo;

      const lobes: { offset: [number, number, number]; scale: [number, number, number]; geoIdx: number }[] = [];

      if (isLeftSentinel) {
        lobes.push(
          { offset: [0.1, t.trunkHeight * 0.96, 0.0], scale: [1.9, 1.7, 1.9], geoIdx: 0 },
          { offset: [-0.2, t.trunkHeight * 1.24, 0.1], scale: [1.7, 1.6, 1.7], geoIdx: 1 },
          { offset: [0.3, t.trunkHeight * 1.48, -0.1], scale: [1.35, 1.35, 1.35], geoIdx: 2 },
          { offset: [-1.35, t.trunkHeight * 0.92, 0.35], scale: [1.6, 1.45, 1.55], geoIdx: 3 },
          { offset: [-2.0, t.trunkHeight * 1.04, 0.45], scale: [1.2, 1.15, 1.2], geoIdx: 0 },
          { offset: [1.15, t.trunkHeight * 1.02, -0.25], scale: [1.45, 1.35, 1.4], geoIdx: 1 },
          { offset: [0.15, t.trunkHeight * 1.1, -0.75], scale: [1.35, 1.25, 1.3], geoIdx: 3 }
        );
      } else if (isRightSentinel) {
        lobes.push(
          { offset: [0.0, t.trunkHeight * 0.88, 0.0], scale: [1.85, 1.7, 1.85], geoIdx: 0 },
          { offset: [0.1, t.trunkHeight * 1.18, 0.05], scale: [1.95, 1.85, 1.95], geoIdx: 1 },
          { offset: [-0.05, t.trunkHeight * 1.48, -0.05], scale: [1.6, 1.65, 1.6], geoIdx: 2 },
          { offset: [0.05, t.trunkHeight * 1.72, 0.0], scale: [1.2, 1.25, 1.2], geoIdx: 3 },
          { offset: [0.95, t.trunkHeight * 1.05, 0.25], scale: [1.45, 1.35, 1.4], geoIdx: 0 },
          { offset: [-0.9, t.trunkHeight * 1.1, -0.28], scale: [1.4, 1.3, 1.35], geoIdx: 2 }
        );
      } else {
        lobes.push(
          { offset: [0, t.trunkHeight * 0.92, 0], scale: [1.4, 1.25, 1.4], geoIdx: idx % 4 },
          { offset: [0.28, t.trunkHeight * 1.14, 0.1], scale: [1.1, 1.05, 1.1], geoIdx: (idx + 1) % 4 },
          { offset: [-0.32, t.trunkHeight * 0.96, -0.18], scale: [1.05, 0.95, 1.05], geoIdx: (idx + 2) % 4 }
        );
      }

      specs.push({
        pos: [t.x, terrainY - 0.18, t.z],
        scale: t.scale,
        trunkGeo,
        foliageMat,
        lobes,
      });

      // Populate lush volumetric leaf-cluster cards around each lobe perimeter
      const clustersPerLobe = t.isSentinel ? 38 : 14;
      const baseTint = new THREE.Color(leafTintHex);

      for (const lobe of lobes) {
        for (let c = 0; c < clustersPerLobe; c++) {
          seed++;
          const theta = pseudoRandom(seed * 1.31) * Math.PI * 2;
          const phi = Math.acos(2.0 * pseudoRandom(seed * 1.73) - 1.0);
          const radial = 0.72 + pseudoRandom(seed * 2.19) * 0.56;

          const lx = (lobe.offset[0] + Math.sin(phi) * Math.cos(theta) * lobe.scale[0] * radial) * t.scale;
          const ly = (lobe.offset[1] + Math.cos(phi) * lobe.scale[1] * radial) * t.scale;
          const lz = (lobe.offset[2] + Math.sin(phi) * Math.sin(theta) * lobe.scale[2] * radial) * t.scale;

          const cardScale = (t.isSentinel ? 1.05 : 0.85) * t.scale * (0.72 + pseudoRandom(seed * 2.91) * 0.65);

          // Natural tonal variation from shaded interior to sunlit crown tops
          const topBoost = THREE.MathUtils.clamp((Math.cos(phi) + 1.0) * 0.5, 0.0, 1.0);
          const col = baseTint.clone().multiplyScalar(0.75 + topBoost * 0.48 + (pseudoRandom(seed * 3.7) - 0.5) * 0.16);

          leaves.push({
            x: t.x + lx,
            y: terrainY - 0.18 + ly,
            z: t.z + lz,
            scale: cardScale,
            rx: (pseudoRandom(seed * 4.1) - 0.5) * Math.PI,
            ry: pseudoRandom(seed * 4.7) * Math.PI * 2,
            rz: (pseudoRandom(seed * 5.3) - 0.5) * Math.PI,
            color: col,
          });
        }
      }
    });

    return { treeSpecs: specs, leafTransforms: leaves };
  }, [
    deepIndigoMat,
    navyCobaltMat,
    ultramarineMat,
    sageOliveMat,
    leftSentinelTrunkGeo,
    rightSentinelTrunkGeo,
    standardTrunkGeo,
  ]);

  // Populate instanced leaf-cluster matrices once
  useEffect(() => {
    const mesh = leafInstancesRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();

    leafTransforms.forEach((lf, i) => {
      dummy.position.set(lf.x, lf.y, lf.z);
      dummy.rotation.set(lf.rx, lf.ry, lf.rz);
      dummy.scale.set(lf.scale, lf.scale, lf.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, lf.color);
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [leafTransforms]);

  // Synchronize atmosphere, sun direction, and aerial perspective fog across materials
  useEffect(() => {
    const theme = MOOD_THEMES[skyMood];
    const sunDir = new THREE.Vector3(...theme.sunPosition).normalize();
    const sunCol = new THREE.Color(theme.sunColor);
    const ambCol = new THREE.Color(theme.ambientColor);
    const fogCol = new THREE.Color(theme.fogColor);
    const fogDensity =
      skyMood === 'misty-dawn' ? 0.0085 : skyMood === 'lavender-twilight' ? 0.008 : 0.0064;

    const allMaterials = [deepIndigoMat, navyCobaltMat, ultramarineMat, sageOliveMat, leafClusterMat, trunkMat];
    for (const mat of allMaterials) {
      mat.uniforms.uSunDir.value.copy(sunDir);
      mat.uniforms.uSunColor.value.copy(sunCol);
      mat.uniforms.uAmbientColor.value.copy(ambCol);
      mat.uniforms.uFogColor.value.copy(fogCol);
      mat.uniforms.uFogDensity.value = fogDensity;
    }

    if (skyMood === 'golden-hour') {
      trunkMat.uniforms.uTrunkBase.value.set('#D8C8B2');
      leafClusterMat.uniforms.uSunlitLeaf.value.set('#A89552');
    } else if (skyMood === 'lavender-twilight') {
      trunkMat.uniforms.uTrunkBase.value.set('#848296');
      leafClusterMat.uniforms.uSunlitLeaf.value.set('#5C689C');
    } else {
      trunkMat.uniforms.uTrunkBase.value.set('#C8BEB0');
      leafClusterMat.uniforms.uSunlitLeaf.value.set('#4D8A78');
    }
  }, [skyMood, deepIndigoMat, navyCobaltMat, ultramarineMat, sageOliveMat, leafClusterMat, trunkMat]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    deepIndigoMat.uniforms.uTime.value = t;
    navyCobaltMat.uniforms.uTime.value = t;
    ultramarineMat.uniforms.uTime.value = t;
    sageOliveMat.uniforms.uTime.value = t;
    leafClusterMat.uniforms.uTime.value = t;
  });

  return (
    <group name="IndigoCanopyTrees">
      {treeSpecs.map((tree, idx) => (
        <group key={`tree-${idx}`} position={tree.pos} scale={tree.scale}>
          <mesh geometry={tree.trunkGeo} material={trunkMat} castShadow receiveShadow />
          {tree.lobes.map((lobe, lIdx) => (
            <mesh
              key={`lobe-${lIdx}`}
              position={lobe.offset}
              scale={lobe.scale}
              geometry={puffGeos[lobe.geoIdx]}
              material={tree.foliageMat}
              castShadow
              receiveShadow
            />
          ))}
        </group>
      ))}

      {/* Volumetric Instanced Leaf-Cluster Sprays across all trees (1 draw call) */}
      <instancedMesh
        ref={leafInstancesRef}
        args={[leafCardGeo, leafClusterMat, leafTransforms.length]}
        castShadow
        receiveShadow
      />
    </group>
  );
}
