export type SkyMood = 'painterly-noon' | 'golden-hour' | 'lavender-twilight' | 'misty-dawn';

export type CameraPreset =
  | 'reference-canvas'
  | 'path-stroll'
  | 'hilltop-overview'
  | 'macro-bloom'
  | 'cinematic-orbit';

export interface MoodTheme {
  name: string;
  jpName: string;
  description: string;
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  skyTopColor: string;
  skyMidColor: string;
  skyHorizonColor: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  poppyGlow: number;
  butterflyColor: string;
}

export const MOOD_THEMES: Record<SkyMood, MoodTheme> = {
  'painterly-noon': {
    name: 'Alpine Sunlit Noon',
    jpName: '高原の陽光 • 清澄正午',
    description: 'Crisp sunlit alpine noon with deep azure sky, volumetric cumulus clouds, and vivid Himalayan blue poppies.',
    sunPosition: [32, 46, -28],
    sunColor: '#FFF8E8',
    sunIntensity: 2.15,
    ambientColor: '#B8D4EE',
    ambientIntensity: 1.05,
    skyTopColor: '#2B62A8',
    skyMidColor: '#7EB0DE',
    skyHorizonColor: '#DCE8F2',
    fogColor: '#C8DBEC',
    fogNear: 48,
    fogFar: 265,
    poppyGlow: 0.08,
    butterflyColor: '#4378BA',
  },
  'golden-hour': {
    name: 'Golden Sunlit Afternoon',
    jpName: '黄金色の午後 • 夕映え',
    description: 'Warm honey-amber sunlight raking across translucent poppy petals with long dramatic shadows.',
    sunPosition: [44, 15, -36],
    sunColor: '#FFC478',
    sunIntensity: 2.45,
    ambientColor: '#E8B892',
    ambientIntensity: 0.92,
    skyTopColor: '#3B5C8A',
    skyMidColor: '#D9946A',
    skyHorizonColor: '#FFCF96',
    fogColor: '#EAB588',
    fogNear: 38,
    fogFar: 245,
    poppyGlow: 0.22,
    butterflyColor: '#FFCB65',
  },
  'lavender-twilight': {
    name: 'Blue-Hour Dusk & Fireflies',
    jpName: '夕闇の青 • 蛍の舞',
    description: 'Atmospheric blue-hour twilight with deep indigo ridges, glowing fireflies, and luminous cobalt blossoms.',
    sunPosition: [14, 7, -48],
    sunColor: '#D69AC8',
    sunIntensity: 0.95,
    ambientColor: '#5B6E9A',
    ambientIntensity: 0.78,
    skyTopColor: '#0E1730',
    skyMidColor: '#2E365E',
    skyHorizonColor: '#8B7BA4',
    fogColor: '#3B3D60',
    fogNear: 28,
    fogFar: 210,
    poppyGlow: 0.55,
    butterflyColor: '#A5E6FF',
  },
  'misty-dawn': {
    name: 'Ethereal Dawn Dew',
    jpName: '朝露の夜明け • 淡彩霧',
    description: 'Soft rose-tinted alpine dawn with cool valley mist, dewy petals, and serene morning light.',
    sunPosition: [-36, 14, -32],
    sunColor: '#FFE5CF',
    sunIntensity: 1.65,
    ambientColor: '#B5CCD8',
    ambientIntensity: 1.0,
    skyTopColor: '#4D739B',
    skyMidColor: '#AEC5D8',
    skyHorizonColor: '#F7DFD6',
    fogColor: '#C5D5E0',
    fogNear: 32,
    fogFar: 225,
    poppyGlow: 0.14,
    butterflyColor: '#E6F0FA',
  },
};

export interface CameraPresetConfig {
  name: string;
  jpName: string;
  icon: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  description: string;
}

export const CAMERA_PRESETS: Record<CameraPreset, CameraPresetConfig> = {
  'reference-canvas': {
    name: 'Artwork Canvas View',
    jpName: '原画フレーム構図',
    icon: '🖼️',
    // Carefully calibrated to match the user's reference picture view:
    // Standing at the start of the wildflower path, looking slightly uphill between the two sentinel trees!
    position: [0.15, 3.8, 12.8],
    target: [0.3, 7.2, -32.0],
    fov: 46,
    description: 'Exact composition matching the original gouache artwork with sentinel trees and rolling hills.',
  },
  'path-stroll': {
    name: 'Winding Path Stroll',
    jpName: '花咲く小径の散策',
    icon: '🚶',
    position: [1.2, 1.35, 3.5],
    target: [0.4, 2.8, -18.0],
    fov: 54,
    description: 'Eye-level walk along the chalky earthen path submerged among towering cobalt poppies.',
  },
  'hilltop-overview': {
    name: 'Hilltop Vista',
    jpName: '緑風の丘陵パノラマ',
    icon: '⛰️',
    position: [-16.0, 16.5, 14.0],
    target: [4.0, 5.0, -22.0],
    fov: 52,
    description: 'Sweeping panoramic viewpoint over the undulating ridges, cobalt fields, and distant mist.',
  },
  'macro-bloom': {
    name: 'Poppy Bloom Macro',
    jpName: 'ポピー花弁接写',
    icon: '🔍',
    position: [-1.45, 1.25, 6.8],
    target: [-1.15, 1.32, 5.6],
    fov: 38,
    description: 'Intimate close-up focused on the velvety cobalt petals, dark stamens, and fluttering petals.',
  },
  'cinematic-orbit': {
    name: 'Cinematic Breeze Drift',
    jpName: 'そよ風の遊覧飛行',
    icon: '🕊️',
    position: [8.5, 9.2, 8.5],
    target: [0.0, 3.5, -8.0],
    fov: 50,
    description: 'Gentle slow orbital drift around the floral valley capturing dynamic wind and light.',
  },
};
