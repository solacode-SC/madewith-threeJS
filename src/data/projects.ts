export interface ControlItem {
  keys: string
  action: string
}

export interface SketchCallout {
  id: string
  title: string
  jpNote: string
  detail: string
  x: number
  y: number
}

export interface ProjectHighlight {
  label: string
  value: string
}

export interface ProjectWorld {
  id: string
  slug:
    | 'blue-medina-road'
    | 'coastal-house'
    | 'island-world'
    | 'palm-village-maze'
    | 'santorini-sea-maze'
    | 'sunlit-adobe-maze'
    | 'maple-valley-city'
    | 'sky-biplane-village'
    | 'cobalt-poppy-meadow'
    | 'starlit-dither-tree'
    | 'cosmic-whale-reef'
    | 'galactic-solar-helix'
    | 'nostalgic-past-hallway'
    | 'golden-gothic-library'
    | 'night-garden-lamp'
    | 'crane-and-plum-lamp'
    | 'painted-floral-kitchen'
    | 'ruby-salon-lamp'
    | 'dragon-boat-river'
    | 'miniature-parlour'
  worldUrl: string
  screenshotUrl: string
  categoryJp: string
  categoryEn: string
  sheetTitle: string
  fullTitle: string
  shortSummary: string
  pillLeft: string
  pillRight: string
  toolBadges: [string, string, string]
  tags: string[]
  highlights: [ProjectHighlight, ProjectHighlight, ProjectHighlight]
  conceptHeadlineJp: string
  conceptHeadlineEn: string
  conceptLead: string
  featureBracketHeadline: string
  featureStory: string[]
  protagonist: {
    name: string
    titleJp: string
    role: string
    badgeColor: string
    accentColor: string
    trait: string
  }
  landmarks: string[]
  controls: ControlItem[]
  sketchCallouts: SketchCallout[]
  palette: {
    accentBar: string
    portalOuterRing: string
    portalSkyTop: string
    portalSkyBottom: string
    portalGround: string
    portalHighlight: string
    inkAccent: string
  }
}

const PROJECT_WORLDS_CHRONOLOGICAL: ProjectWorld[] = [
  {
    id: '01',
    slug: 'blue-medina-road',
    worldUrl: '/worlds/blue-medina-road/',
    screenshotUrl: '/screenshots/blue-medina-road.png',
    categoryJp: '// 幻想階段グラフィック • 01',
    categoryEn: 'FANTASY SKY STAIRWAY',
    sheetTitle: 'Azure Medina',
    fullTitle: 'Lumina & the Azure Steps',
    shortSummary:
      'Ascend a hand-painted 90-meter Chefchaouen cobalt stairway engineered with geometry-batched 60fps draw calls, 136 impasto steps, white amphora bouquets, and fast chibi sky-flight.',
    pillLeft: '60 FPS Batched',
    pillRight: '136 Steps',
    toolBadges: ['Three.js', 'R3F', 'Batched'],
    tags: ['Character Flight', 'Geometry Batching', 'Procedural Textures', 'Atmosphere Modes'],
    highlights: [
      { label: 'Performance', value: 'Batched 60 FPS' },
      { label: 'Protagonist', value: 'Lumina (Azure Eyes)' },
      { label: 'Atmospheres', value: 'Noon • Golden • Starlit' },
    ],
    conceptHeadlineJp: '蒼い迷宮の136階段 vs 宙を舞う少女ルミナ！！',
    conceptHeadlineEn: 'Levitating Chibi Sky-Wanderer × 90-Meter Cobalt Stairway',
    conceptLead:
      'Soar effortlessly along unobstructed impasto cobalt alleys at locked 60fps, collect 15 floating sky stars, and switch live between three lighting atmospheres.',
    featureBracketHeadline: 'CHEFCHAOUEN × SKY FLIGHT',
    featureStory: [
      'Inspired by the hand-painted cobalt alleys of Chefchaouen, this 90-meter ascending sky road features 136 impasto oil-textured steps, open keyhole arches, and 5 architectural landmarks merged into high-speed batched geometries.',
      'Soar effortlessly as Lumina — sculpted with sparkling sapphire anime eyes, expressive blinking lashes, layered espresso bob hair with a bouncy ahoge curl, oversized sage tunic, coral backpack, and sheathed katana.',
      'Experience snappy critically-damped sky flight with Shift fast-boost wind ribbons, camera-facing wave emotes (F), and 15 collectible Lumina Sky Stars.',
    ],
    protagonist: {
      name: 'Lumina',
      titleJp: '空飛ぶちび少女',
      role: 'Sky-Step Wanderer',
      badgeColor: '#2563EB',
      accentColor: '#3B82F6',
      trait: 'Sparkling Azure Eyes & Fast Sky Flight',
    },
    landmarks: [
      "The Painter's Steps",
      'Whispering Lantern Arch',
      'Courtyard of the Sky Fountain',
      'Bridge of Levitating Amphoras',
      'Celestial Belvedere Summit',
    ],
    controls: [
      { keys: 'WASD / Arrows', action: 'Fast glide along the winding cobalt stairs' },
      { keys: 'Shift / F', action: 'Fast Sky Boost • Smile & Wave to camera' },
      { keys: 'Space / C', action: 'Ascend higher or swoop closer to steps' },
      { keys: 'Click Step', action: 'High-speed auto-pilot flight to any point' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#2563EB',
      portalOuterRing: '#1E3A8A',
      portalSkyTop: '#1D4ED8',
      portalSkyBottom: '#60A5FA',
      portalGround: '#93C5FD',
      portalHighlight: '#3B82F6',
      inkAccent: '#2563EB',
    },
  },
  {
    id: '02',
    slug: 'coastal-house',
    worldUrl: '/worlds/coastal-house/',
    screenshotUrl: '/screenshots/coastal-house.png',
    categoryJp: '// 海辺の建築ジオラマ • 02',
    categoryEn: 'COASTAL CAFE DIORAMA',
    sheetTitle: 'Sumomalo Coast',
    fullTitle: 'Sumomalo Coffee & Wandering Ronin',
    shortSummary:
      'A tactile Mediterranean espresso house diorama featuring pastel-blue stucco, terracotta barrel tiles, a custom GLSL turquoise wave shader, and a wandering bamboo-hat Ronin.',
    pillLeft: 'Custom GLSL',
    pillRight: '360° Diorama',
    toolBadges: ['Three.js', 'GLSL', 'R3F'],
    tags: ['Coastal / Ocean', 'Custom Shaders', 'Interactive Diorama', 'Character Walk'],
    highlights: [
      { label: 'Water Shader', value: 'Custom GLSL Waves' },
      { label: 'Protagonist', value: 'Kasa Ronin' },
      { label: 'Interactivity', value: '360° Walk & Hinged Door' },
    ],
    conceptHeadlineJp: '地中海の珈琲スタンド vs 旅するちび浪人！！',
    conceptHeadlineEn: 'Pastel-Blue Coastal Espresso House × Bamboo-Hat Chibi Samurai',
    conceptLead:
      'Stroll freely around all four sides of a sunlit coastal roastery with interactive doors, bistro seating, and golden-hour lighting.',
    featureBracketHeadline: 'SUMOMALO COFFEE × COASTAL SHADER',
    featureStory: [
      'A tactile Mediterranean coastal diorama featuring hand-troweled pastel-blue stucco bump textures, an iconic stepped parapet roofline, terracotta barrel-tile canopy, and a glowing 3D cafe interior.',
      'Guide the Chibi Wandering Ronin — wearing a wide woven bamboo kasa hat with a springy green leaf sprout on top, sage-green kimono, pleated hakama, and diagonal katana.',
      'Includes a custom GLSL turquoise Mediterranean wave shader with seawall foam, interactive hinged front door, and Sunny Noon / Golden Sunset lighting toggle.',
    ],
    protagonist: {
      name: 'Kasa Ronin',
      titleJp: '竹笠のちび浪人',
      role: 'Coastal Promenade Stroller',
      badgeColor: '#0D9488',
      accentColor: '#14B8A6',
      trait: 'Woven Bamboo Hat & Leaf Sprout',
    },
    landmarks: [
      'Sumomalo Coffee Arched Shopfront',
      'Terracotta Canopy & Hinged Teal Door',
      'Side Bistro Patio & Citrus Planters',
      'Ocean-Facing Limestone Seawall Bench',
      'Stepped Parapet Roof & Chimney',
    ],
    controls: [
      { keys: 'WASD / Arrows', action: 'Walk freely around all 4 sides of the house' },
      { keys: 'Click Ground', action: 'Click-to-walk on the limestone promenade' },
      { keys: 'Click Door', action: 'Open and close the cafe entrance door' },
      { keys: 'Sun Toggle', action: 'Switch between Sunny Noon & Golden Hour' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#0D9488',
      portalOuterRing: '#0F4C5C',
      portalSkyTop: '#0284C7',
      portalSkyBottom: '#38BDF8',
      portalGround: '#FDE68A',
      portalHighlight: '#14B8A6',
      inkAccent: '#0D9488',
    },
  },
  {
    id: '03',
    slug: 'island-world',
    worldUrl: '/worlds/island-world/',
    screenshotUrl: '/screenshots/island-world.png',
    categoryJp: '// 孤島アンビエント • 03',
    categoryEn: 'OCEAN SANCTUARY',
    sheetTitle: 'Isolated Atoll',
    fullTitle: 'ISOLATED — Quiet Place Between Sea & Sky',
    shortSummary:
      'A meditative architectural vignette floating on a tranquil teal ocean, with smooth camera choreography between the timber cabin, swaying palms, and moored wooden boat.',
    pillLeft: 'WebGL PostFX',
    pillRight: '3 Camera Presets',
    toolBadges: ['Three.js', 'R3F', 'PostFX'],
    tags: ['Coastal / Ocean', 'Atmospheric Lighting', 'Cinematic Camera', 'Minimalist'],
    highlights: [
      { label: 'Camera System', value: '3 Curated Presets' },
      { label: 'Environment', value: 'Animated Ocean & Palms' },
      { label: 'Atmosphere', value: 'Ambient Dust & Bloom' },
    ],
    conceptHeadlineJp: '海と空の狭間の孤島 × 静寂のジオラマ世界！！',
    conceptHeadlineEn: 'Drifting Wooden Boat & Island Cabin × Shimmering Horizon Ocean',
    conceptLead:
      'Glide between curated camera angles or orbit freely around a quiet coastal shelter surrounded by endless turquoise water.',
    featureBracketHeadline: 'ISOLATED CABIN × CINEMATIC CAMERA',
    featureStory: [
      'Designed as a meditative architectural vignette floating between sea and sky, combining sculpted coastal rocks, swaying island palms, a warm timber cabin, and a moored wooden boat.',
      'Interactive raycast hover highlights and smooth camera choreography glide effortlessly between the Cabin, Palm Grove, and Boat vantage points.',
      'Enhanced with atmospheric dust motes, multi-layered ocean water reflections, and bloom/vignette post-processing.',
    ],
    protagonist: {
      name: 'Sanctuary Atoll',
      titleJp: '孤島の小舟と小屋',
      role: 'Cinematic Vantage World',
      badgeColor: '#0284C7',
      accentColor: '#38BDF8',
      trait: 'Raycast Object Focus & Orbit Camera',
    },
    landmarks: [
      'Timber Island Cabin',
      'Swaying Tropical Palm Grove',
      'Moored Wooden Rowboat',
      'Sculpted Basalt Coastal Rocks',
    ],
    controls: [
      { keys: 'Click Object', action: 'Focus camera on Cabin, Palms, or Boat' },
      { keys: 'Mouse Drag', action: 'Free 360° orbital inspection' },
      { keys: 'Scroll Wheel', action: 'Smooth dolly zoom in and out' },
      { keys: 'Preset Pills', action: 'Switch curated cinematic camera angles' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#0284C7',
      portalOuterRing: '#1E293B',
      portalSkyTop: '#0F172A',
      portalSkyBottom: '#0284C7',
      portalGround: '#86EFAC',
      portalHighlight: '#38BDF8',
      inkAccent: '#0284C7',
    },
  },
  {
    id: '04',
    slug: 'palm-village-maze',
    worldUrl: '/worlds/palm-village-maze/',
    screenshotUrl: '/screenshots/palm-village-maze.png',
    categoryJp: '// 古代迷宮グラフィック • 04',
    categoryEn: 'MESOPOTAMIAN ALLEY MAZE',
    sheetTitle: 'Palm Labyrinth',
    fullTitle: 'Hana & the Palm Village Maze',
    shortSummary:
      'Explore a sunlit mud-brick date-palm village engineered with geometry-batched draw calls, BFS click-to-walk pathfinding, cascading bougainvillea, and hidden relics.',
    pillLeft: '60 FPS Batched',
    pillRight: '15 Draw Calls',
    toolBadges: ['Three.js', 'R3F', 'BFS'],
    tags: ['3D Maze', 'Geometry Batching', 'Pathfinding', 'Character Walk'],
    highlights: [
      { label: 'Performance', value: '~15 Merged Draw Calls' },
      { label: 'Protagonist', value: 'Hana (Yellow Coat)' },
      { label: 'Navigation', value: 'BFS Pathfinding + Minimap' },
    ],
    conceptHeadlineJp: '古代ナツメヤシの泥煉瓦迷宮 vs 黄色いコートのハナ！！',
    conceptHeadlineEn: 'Sunlit Ancient Mud-Brick Alleyways × Yellow-Raincoat Chibi Explorer',
    conceptLead:
      'Navigate dappled palm shadows and pointed stone archways at locked 60fps with O(1) spatial collision and automated pathfinding.',
    featureBracketHeadline: 'PALM VILLAGE × GEOMETRY BATCHING',
    featureStory: [
      'Recreates a sunlit ancient date-palm village with weathered mud-brick walls, exposed brick patches, protruding roof timber rondels, pointed stone archways, and cascading purple bougainvillea.',
      'Explore as Hana — sculpted with a porcelain-cream face, happy closed arc eyes, bell-shaped jet-black bob hair, and a flared golden-yellow raincoat.',
      'Engineered for ultra-smooth 60fps performance: all static village walls, doors, vines, pomegranate berries, and palm trunks are geometry-batched into ~15 merged BufferGeometry draw calls.',
    ],
    protagonist: {
      name: 'Hana',
      titleJp: '黄色いコートのハナ',
      role: 'Palm Alleyway Pathfinder',
      badgeColor: '#D97706',
      accentColor: '#F59E0B',
      trait: 'Golden Raincoat & BFS Guide Thread',
    },
    landmarks: [
      'Timber-Framed Palm Gate',
      'Bougainvillea & Pomegranate Vine Arch',
      'Date-Palm Oasis Courtyard',
      'Ancient Mud-Brick Rondel Corridor',
    ],
    controls: [
      { keys: 'WASD / Arrows', action: 'Navigate mud-brick maze corridors' },
      { keys: 'Click Floor / Map', action: 'BFS auto-pathfind to any alley or zone' },
      { keys: 'Camera & Sun HUD', action: 'Cycle sun moods, guide thread & wave emote' },
      { keys: 'Relic Hunt', action: 'Discover hidden village zones & golden relics' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#D97706',
      portalOuterRing: '#78350F',
      portalSkyTop: '#B45309',
      portalSkyBottom: '#FBBF24',
      portalGround: '#A3E635',
      portalHighlight: '#F59E0B',
      inkAccent: '#B45309',
    },
  },
  {
    id: '05',
    slug: 'santorini-sea-maze',
    worldUrl: '/worlds/santorini-sea-maze/',
    screenshotUrl: '/screenshots/santorini-sea-maze.png',
    categoryJp: '// 白亜の海岸迷宮 • 05',
    categoryEn: 'CYCLADIC SEA LABYRINTH',
    sheetTitle: 'Santorini Sea',
    fullTitle: 'Midori & the Santorini Sea Maze',
    shortSummary:
      'A sprawling 9×9 whitewashed Cycladic coastal city with glowing turquoise water channels, 16 landmarks, cel-shaded character physics, and 5 dynamic camera modes.',
    pillLeft: '9×9 Sea City',
    pillRight: '16 Landmarks',
    toolBadges: ['Three.js', 'R3F', 'GLSL'],
    tags: ['3D Maze', 'Coastal / Ocean', '5 Camera Modes', 'Cel-Shaded Character'],
    highlights: [
      { label: 'World Grid', value: '9×9 Grid • 16 Landmarks' },
      { label: 'Protagonist', value: 'Midori (Jump-Twirl)' },
      { label: 'Camera Rig', value: '5 Interactive Angles' },
    ],
    conceptHeadlineJp: '白亜とターコイズの海岸迷宮 vs ライム髪のミドリ！！',
    conceptHeadlineEn: '9×9 Cycladic Whitewashed Sea City × Lime Wolf-Cut Explorer',
    conceptLead:
      'Sprint and jump-twirl through glowing aquamarine stepped streets framed by blue domes, spinning windmills, and the Aegean sea.',
    featureBracketHeadline: 'SANTORINI DOMES × 5 CAMERA MODES',
    featureStory: [
      'A sprawling 9×9 Cycladic coastal maze combining granular whitewashed stucco walls, glowing aquamarine-turquoise stepped roads & reflection pools, blue domes, a spinning windmill, lighthouse, and bobbing sailboats.',
      'Play as Midori — crafted with layered apple-lime wolf-cut hair, sparkling emerald eyes, oversized green turtleneck sweater, pleated black skirt, and cel-shaded ink outlines.',
      'Features 16 discoverable landmarks, BFS click-to-walk pathfinding, Jump-Twirl & Wave animations, and 5 dynamic cameras including Postcard Vista and 1st-Person POV.',
    ],
    protagonist: {
      name: 'Midori',
      titleJp: 'ライム髪のミドリ',
      role: 'Cycladic Maze Sprinter',
      badgeColor: '#0284C7',
      accentColor: '#10B981',
      trait: 'Cel-Shaded Rig & Jump-Twirl Physics',
    },
    landmarks: [
      'Blue Dome Caldera Overlook',
      'Spinning Cycladic Windmill Plaza',
      'Turquoise Reflection Pool Steps',
      'Aegean Harbor Pier & Lighthouse',
      'Dragon Palm Amphora Courtyard',
    ],
    controls: [
      { keys: 'WASD + Shift', action: 'Walk and sprint across turquoise stepped alleys' },
      { keys: 'Space / Jump UI', action: 'Perform Midori Jump-Twirl & Wave emotes' },
      { keys: '5 Camera Modes', action: 'Follow, Postcard Vista, Vibe Director, Panorama, POV' },
      { keys: '16 Landmark Map', action: 'Auto-tour or teleport across the 9×9 coastal grid' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#0284C7',
      portalOuterRing: '#0C4A6E',
      portalSkyTop: '#0284C7',
      portalSkyBottom: '#2DD4BF',
      portalGround: '#F8FAFC',
      portalHighlight: '#0EA5E9',
      inkAccent: '#0284C7',
    },
  },
  {
    id: '06',
    slug: 'sunlit-adobe-maze',
    worldUrl: '/worlds/sunlit-adobe-maze/',
    screenshotUrl: '/screenshots/sunlit-adobe-maze.png',
    categoryJp: '// 木漏れ日の室内回廊 • 06',
    categoryEn: 'MASHRABIYA ARCH LABYRINTH',
    sheetTitle: 'Sunlit Adobe',
    fullTitle: 'Mina & the Sunlit Mashrabiya Labyrinth',
    shortSummary:
      'An enclosed cedar-rafter and ochre adobe labyrinth where carved wooden Mashrabiya lattice screens cast geometric diamond sunbeams across woven kilim carpets.',
    pillLeft: '7×7 Interior',
    pillRight: '3 Camera Modes',
    toolBadges: ['Three.js', 'R3F', 'BFS'],
    tags: ['3D Maze', 'Atmospheric Lighting', 'Collision Camera', 'Interior Architecture'],
    highlights: [
      { label: 'Lighting', value: 'Mashrabiya Sunbeams' },
      { label: 'Protagonist', value: 'Mina (Red A-Line Coat)' },
      { label: 'Camera Rig', value: 'Spring-Arm • POV • Arch' },
    ],
    conceptHeadlineJp: '木漏れ日のマシュラビーヤ回廊 vs 赤いコートのミナ！！',
    conceptHeadlineEn: 'Roofed Cedar-Beam & Lattice Sunlight Maze × Red-Coat Chibi Explorer',
    conceptLead:
      'Follow the golden sun-thread through pointed Persian archways, fringed kilim rugs, and carved lattice light projections.',
    featureBracketHeadline: 'MASHRABIYA LATTICE × SUNBEAM SHADER',
    featureStory: [
      'A completely roofed timber-beam and ochre mud-plaster labyrinth enclosed beneath weathered cedar rafters, pointed Persian archways, woven kilim carpets with 3D fringes, and pierced-brass lanterns.',
      '4-tier carved wooden Mashrabiya lattice window screens cast intricate geometric diamond sunbeams across recessed sills, terracotta water jars, and patterned rugs.',
      'Follow Mina in her bright red 7-button A-line coat using a wall-collision spring-arm camera, true 1st-Person POV, or the Watercolor Archway framing angle.',
    ],
    protagonist: {
      name: 'Mina',
      titleJp: '赤いコートのミナ',
      role: 'Sunbeam Corridor Explorer',
      badgeColor: '#C2410C',
      accentColor: '#EA580C',
      trait: 'Wall-Aware Spring Camera & Sun-Thread',
    },
    landmarks: [
      'Carved Mashrabiya Sunbeam Gallery',
      'Woven Kilim Carpet Hallway',
      'Pierced-Brass Lantern Rotunda',
      'Terracotta Amphora Alcove',
    ],
    controls: [
      { keys: 'WASD / Arrows', action: 'Smooth circle-vs-AABB sliding movement' },
      { keys: '3 Camera Angles', action: 'Spring-Arm Follow, 1st-Person POV & Watercolor Arch' },
      { keys: '7×7 Parchment Map', action: 'Click any cell for Golden Sun-Thread BFS guide' },
      { keys: 'Sun Mood Toggle', action: 'Shift lattice sunbeam warmth and shadow angle' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#C2410C',
      portalOuterRing: '#7C2D12',
      portalSkyTop: '#9A3412',
      portalSkyBottom: '#F59E0B',
      portalGround: '#FDE68A',
      portalHighlight: '#EA580C',
      inkAccent: '#C2410C',
    },
  },
  {
    id: '07',
    slug: 'maple-valley-city',
    worldUrl: '/worlds/maple-valley-city/',
    screenshotUrl: '/screenshots/maple-valley-city.png',
    categoryJp: '// 水墨と水彩の紅葉山里 • 07',
    categoryEn: 'SHANSHUI WATERCOLOR CITY',
    sheetTitle: 'Maple Valley',
    fullTitle: 'Kaede & the Maple Brush Valley',
    shortSummary:
      'A sprawling 11×11 East Asian shanshui mountain city surrounded by lush green meadows with grazing Sika deer, fluffy sheep & cranes — featuring detailed Kumiko-lattice houses, a straight-gaze smiling anime explorer with smart obstacle steering, and 3 studio Guzheng & flute songs.',
    pillLeft: '11×11 City & Meadow',
    pillRight: '3 Studio Songs',
    toolBadges: ['Three.js', 'GLSL', 'WebAudio'],
    tags: ['Watercolor / Brush', 'Green Meadow & Animals', 'Anime Character', 'Batched 60 FPS'],
    highlights: [
      { label: 'Protagonist', value: 'Kaede (Big Anime Smile)' },
      { label: 'Outskirts', value: 'Green Meadow & Animals' },
      { label: 'Soundtrack', value: '3 Guzheng & Flute Songs' },
    ],
    conceptHeadlineJp: '水彩筆致の紅葉山里 × 緑の牧場と笑顔の少女カエデ！！',
    conceptHeadlineEn: 'Painterly Shanshui Mountain City × Lush Green Pastures & Smiling Anime Explorer',
    conceptLead:
      'Stroll with Kaede through detailed Kumiko-windowed houses and out into lush green meadows teeming with grazing Sika deer, fluffy sheep, and cranes — with smart obstacle steering and 3 studio songs.',
    featureBracketHeadline: 'SHANSHUI BRUSHWORK × GREEN MEADOW SANCTUARY',
    featureStory: [
      'Upgraded Shanshui architecture featuring catenary-curved dark-slate tiled roofs, exposed eave rafter tails, golden upturned ridge finials, glowing Kumiko rice-paper lattice windows, cedar balconies, and vermilion silk lanterns.',
      'Play as Kaede — sculpted with a straight, confident anime posture, sparkling amber-gold eyes, a big cheerful smile, hime-cut straight locks with a maple kanzashi hairpin, and smart look-ahead obstacle steering that smoothly changes direction around trees and houses.',
      'Step outside the 11×11 city gates into expansive, crystal-clear green meadow pastures with 3D swaying grass, wildflowers, a turquoise spring pond, and animated Spotted Sika Deer, Fluffy Meadow Sheep, Red-Crowned Cranes, and hopping Bunnies.',
    ],
    protagonist: {
      name: 'Kaede',
      titleJp: '紅葉羽織の笑顔少女カエデ',
      role: 'Shanshui & Meadow Anime Explorer',
      badgeColor: '#E25B2B',
      accentColor: '#F78E44',
      trait: 'Big Anime Smile & Smart Obstacle Steering',
    },
    landmarks: [
      'Persimmon Maple Square & Detailed Hero House',
      'Southern Green Meadow Sanctuary (Deer, Sheep & Cranes)',
      'Stepped Whitewashed Arch Breezeway & Cedar Balcony',
      'Ancient Sage Pine Cliff Terrace & Ochre Lodge',
      'Celadon Peak Belvedere & Cloud-Brush Tea Pavilion',
    ],
    controls: [
      { keys: 'WASD / Click World', action: 'Flexible walk with automatic tree & obstacle steering' },
      { keys: 'Green Meadow Walk', action: 'Click outside the city to visit grazing Deer, Sheep & Cranes' },
      { keys: 'Music Pill (M / N)', action: 'Play/pause & switch between 3 Guzheng & Flute songs' },
      { keys: '5 Camera Modes (V)', action: 'Road View, From Up, Painting Vista, Cloud Orbit, POV' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#E25B2B',
      portalOuterRing: '#4E3C30',
      portalSkyTop: '#B5C0A6',
      portalSkyBottom: '#F5E9D4',
      portalGround: '#F48B95',
      portalHighlight: '#F78E44',
      inkAccent: '#C84B20',
    },
  },
  {
    id: '08',
    slug: 'sky-biplane-village',
    worldUrl: '/worlds/sky-biplane-village/',
    screenshotUrl: '/screenshots/sky-biplane-village.png',
    categoryJp: '// 手描き複葉機と大牧場渓谷 • 08',
    categoryEn: '3X ANIME SKY, RIVER & VILLAGE FLIGHT',
    sheetTitle: 'Sky Biplane',
    fullTitle: 'Sora & the Meadow Sky Biplane (3x Valley Edition)',
    shortSummary:
      'Pilot a fast vintage open-cockpit biplane in full-view anime cinema framing over a 3x expanded pastoral village of 32 detailed homesteads, a sparkling animated river with 4 arched bridges, articulated strolling & bridge-crossing villagers, and Morning, Noon, Evening & Starry Night modes.',
    pillLeft: '3x Village & River',
    pillRight: '6 Anime Cameras',
    toolBadges: ['Three.js', 'GLSL', 'WebAudio'],
    tags: ['Fast Biplane Flight', 'Animated River & 4 Bridges', 'Morning / Evening / Night', 'Anime Full View'],
    highlights: [
      { label: 'World Scale', value: '3x Village • 32 Homesteads' },
      { label: 'River & Bridges', value: 'GLSL River + 4 Arched Bridges' },
      { label: 'Time Modes', value: 'Morning • Noon • Evening • Night' },
    ],
    conceptHeadlineJp: '3倍広大な牧場村と煌めく大河・4つの太鼓橋を翔ける複葉機ソラ！！',
    conceptHeadlineEn: 'Fast Anime Full-View Biplane × 3x Village, Animated River Bridges & Day/Night Modes',
    conceptLead:
      'Soar at high speed with dual wingtip vortex ribbons across a 3x larger valley featuring an animated river, 4 arched bridges, articulated waving villagers, rowboats, and live Morning, Evening & Starry Night modes.',
    featureBracketHeadline: 'ANIME FULL VIEW × 3X VILLAGE & RIVER BRIDGES',
    featureStory: [
      'Fly Sora’s vintage open-cockpit biplane with optimized Fast & Turbo Anime speed presets, dynamic speed-FOV zoom, articulated pilot head & fluttering silk scarf, triple sky ribbons (center contrail + dual wingtip trails), and night navigation lights.',
      'Explore a 3x expanded valley with 32 richly detailed fenced homesteads (window shutters, flower boxes, stone wells, vegetable gardens, golden haystacks, chimney smoke, and glowing streetlamps) connected across a custom GLSL animated river by 4 iconic arched bridges.',
      'Watch articulated villagers walk the country lanes, climb up and over the 4 river bridges while waving at your biplane, and row wooden skiffs along the sparkling currents — across Morning Mist, High Noon, Crimson Evening, and Starry Night with twinkling stars, full moon, lantern halos, and river fireflies.',
    ],
    protagonist: {
      name: 'Aviator Sora',
      titleJp: '複葉機の飛行士ソラ',
      role: 'High-Speed Anime Sky Pilot',
      badgeColor: '#467E3E',
      accentColor: '#76B046',
      trait: 'Dual Wingtip Ribbons & Fast Anime Flight',
    },
    landmarks: [
      'Grand Village Stone & Timber Arch Bridge',
      'Riverside Watermill, Red Bridge & Rowboats',
      'Eastern Riverbank Terrace & Sunrise Windmill',
      'Northern Truss Bridge & Highland Orchards',
      'Southern Stone Arch Bridge & Cider Market',
    ],
    controls: [
      { keys: 'WASD / G (Speed)', action: 'Fast banking flight & Relaxed / Fast / Turbo speed presets' },
      { keys: 'Morning / Evening / Night (L)', action: 'Switch Morning Mist, Noon, Crimson Evening & Starry Night' },
      { keys: 'Click Village / Map', action: 'Bank and fly over 32 homesteads & 4 river bridges' },
      { keys: '6 Camera Modes (V)', action: 'Anime Full View, Illustration, Overlook, Chase, Wingtip, Cockpit' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#467E3E',
      portalOuterRing: '#243B22',
      portalSkyTop: '#CBE6D8',
      portalSkyBottom: '#F6F7E4',
      portalGround: '#8EC652',
      portalHighlight: '#76B046',
      inkAccent: '#3A6B33',
    },
  },
  {
    id: '09',
    slug: 'cobalt-poppy-meadow',
    worldUrl: '/worlds/cobalt-poppy-meadow/',
    screenshotUrl: '/screenshots/cobalt-poppy-meadow.png',
    categoryJp: '// 原風景の自然 • 蒼碧のポピー花野 • 09',
    categoryEn: 'PAINTERLY WILDFLOWER SANCTUARY',
    sheetTitle: 'Cobalt Poppy Meadow',
    fullTitle: 'Cobalt Poppy Meadow — Pure Nature Wildflower Sanctuary',
    shortSummary:
      'Immerse in a pristine hand-painted wildflower sanctuary with zero houses or humans. Over 7,950 instanced cobalt poppies, crimson poppies, cornflowers, and chamomiles sway in real-time GPU wind across rolling sage hills framed by iconic indigo sentinel trees.',
    pillLeft: '7,950+ Flora Instances',
    pillRight: 'Pure Nature • 60 FPS',
    toolBadges: ['Three.js', 'GPU Wind', 'WebAudio'],
    tags: ['Pure Untouched Nature', 'Zero Buildings/NPCs', 'InstancedMesh Flora', 'Gouache Landscape', 'Generative Soundscape'],
    highlights: [
      { label: 'Flora Instances', value: '7,950+ in 5 Draw Calls' },
      { label: 'Wind Physics', value: '0ms CPU Vertex Displacement' },
      { label: 'Lighting Moods', value: 'Painterly Noon • Golden • Twilight • Dawn' },
    ],
    conceptHeadlineJp: '人工物ゼロの純粋なる自然美！蒼碧のポピーと群青の巨木が彩る絵画世界！！',
    conceptHeadlineEn: 'Pure Untouched Nature Sanctuary × 7,950+ Wind-Animated Poppies & Indigo Sentinel Trees',
    conceptLead:
      'A serene fine-art landscape crafted strictly without human structures or inhabitants. Wander along a sunlit chalky path surrounded by thousands of velvety blue and scarlet poppies with authentic gouache lighting and synthesized meadow audio.',
    featureBracketHeadline: 'GOUACHE FINE ART × REAL-TIME GPU NATURE SIMULATION',
    featureStory: [
      'Authentic fine-art fidelity: Faithfully reproduces the aesthetic, palette, and composition of the hand-painted gouache artwork — featuring towering cobalt blue poppies (Meconopsis), striking crimson poppy accents, radiating sky-blue cornflowers, and ivory chamomile daisies.',
      'Extreme rendering optimization: 7,950+ wildflowers and tall grass stems batched into just 5 InstancedMesh draw calls, animated smoothly via custom GPU vertex shader wind dynamics with zero CPU recalculation overhead at a locked 60+ FPS.',
      'Generative nature soundscape: 100% synthesized Web Audio engine delivering organic mountain wind breezes, delicate grass and petal rustles, distant meadow warblers, and calming pentatonic harp chimes.',
      'Five cinematic camera views: Seamlessly switch between the exact Artwork Canvas View matching the reference painting, a peaceful eye-level Winding Path Stroll with WASD controls, Hilltop Vista, Macro Bloom close-up, and slow Cinematic Breeze Flight.',
    ],
    protagonist: {
      name: 'Wild Nature',
      titleJp: '大自然の息吹',
      role: 'Untouched Botanical Sanctuary',
      badgeColor: '#1E40AF',
      accentColor: '#3B82F6',
      trait: '7,950+ Wildflowers & Rustling Grasses in GPU Wind',
    },
    landmarks: [
      'Left Ridge Branching Sentinel Tree',
      'Right Hilltop Ultramarine Sentinel Tree',
      'Winding Chalk Sandstone Path',
      'Tiered Sage & Celadon Rolling Saddle Ridges',
      'Distant Periwinkle Atmospheric Mountain Range',
    ],
    controls: [
      { keys: 'WASD / Arrow Keys', action: 'Stroll along the winding earthen path among the flowers' },
      { keys: 'Click & Drag', action: 'Orbit and look around in full 360-degree freedom' },
      { keys: 'Camera View Presets', action: 'Canvas View, Path Stroll, Hilltop Vista, Macro Bloom, Breeze Drift' },
      { keys: 'Atmosphere Moods', action: 'Switch Noon Gouache, Golden Hour, Lavender Dusk, Misty Dawn' },
      { keys: 'Breeze & Sound Controls', action: 'Adjust meadow wind velocity and generative birdsong volume' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#1E40AF',
      portalOuterRing: '#172554',
      portalSkyTop: '#CAD7E6',
      portalSkyBottom: '#F5F5EC',
      portalGround: '#8FA87B',
      portalHighlight: '#3B82F6',
      inkAccent: '#1E3A8A',
    },
  },
  {
    id: '10',
    slug: 'starlit-dither-tree',
    worldUrl: '/worlds/starlit-dither-tree/',
    screenshotUrl: '/screenshots/starlit-dither-tree.png',
    categoryJp: '// 1ビット月夜と紅月の竜 • 10',
    categoryEn: '1-BIT DITHERED NOCTURNE',
    sheetTitle: 'Starlit Dither Tree',
    fullTitle: 'Starlit Dither Tree & the Blood-Moon Dragon',
    shortSummary:
      'Explore a living 1-bit Bayer-dithered nocturnal lake archipelago rendered in midnight navy, moonlight cream, and blazing crimson—featuring a sculpted tree, 3 satellite islands, jumping fish, a 3D cratered blood moon, a 5x mountain, a fire-breathing dragon, and a breaching lake monster.',
    pillLeft: '4×4 Bayer Dither',
    pillRight: 'Dragon & Leviathan',
    toolBadges: ['Three.js', 'GLSL', 'Bayer 1-Bit'],
    tags: ['1-Bit Bayer Dithering', 'Planar Lake Reflection', '3D Blood Moon', 'Flying Dragon', 'Lake Monster'],
    highlights: [
      { label: 'Rendering', value: 'Custom 4×4 Bayer + Red Channel' },
      { label: 'Water', value: 'Live Planar Scanline Reflection' },
      { label: 'Living Loop', value: '3-Round Dragon Roar × Leviathan' },
    ],
    conceptHeadlineJp: '1ビットの月夜に舞う紅月の竜と湖底の巨獣！！',
    conceptHeadlineEn: '1-Bit Bayer-Dithered Nocturnal Lake × Blood-Moon Dragon & Breaching Leviathan',
    conceptLead:
      'Turn a solitary 1-bit pixel-art tree into a vast 360-degree Three.js archipelago where a winged dragon circles three times before perching atop a towering mountain to roar crimson fire toward a 3D blood moon as a giant sea monster erupts from the lake.',
    featureBracketHeadline: '1-BIT BAYER SHADER × LIVING NOCTURNAL ARCHIPELAGO',
    featureStory: [
      'Engineered with a custom multi-pass WebGL pipeline that renders the entire 3D world onto a virtual pixel grid (1-Bit, Crisp, or Ultra), applying 4×4 ordered Bayer dithering to sculpted foliage, alpine cliffs, and the 3D cratered blood moon while keeping stars and horizontal water scanlines razor-sharp.',
      'Orbit freely across four handcrafted lake islands—the iconic leaning Hero Tree with root mushrooms and a lantern-lit mooring pier, a draping Weeping Willow islet, a Twin Pine crag, and a Wind-Swept Bonsai island—surrounded by flapping night birds, falling leaves, rocking rowboat, lotuses, and jumping fish.',
      'Every three flight rounds, the articulated 3D dragon ascends to the summit of the distant 5× mountain, spreads its bat-wings, and blasts a roaring red fire jet toward the rotating 3D blood-red moon—awakening a 12-segment fanged Lake Monster that breaches violently out of the shimmering crimson water.',
    ],
    protagonist: {
      name: 'Blood-Moon Dragon',
      titleJp: '紅月の翼竜',
      role: 'Nocturnal Sky Sovereign',
      badgeColor: '#E02424',
      accentColor: '#EEF2E3',
      trait: 'Hinged Bat-Wings, Red Fire Breath & 3-Round Summit Ritual',
    },
    landmarks: [
      'Solitary Starlit Hero Tree & Lantern Pier',
      'Weeping Willow, Twin Pine & Bonsai Islands',
      'Colossal 5× Alpine Mountain & Summit Perch',
      'Rotating 3D Cratered Blood-Red Moon',
      'Abyssal Lake Monster Breach Zone',
    ],
    controls: [
      { keys: 'Mouse Move', action: 'Smooth real-time 3D parallax across stars, tree & water' },
      { keys: 'Drag / Scroll', action: 'Full 360-degree orbit & wide zoom out to the mountain peak' },
      { keys: 'Click Lake', action: 'Spawn expanding 1-bit concentric ripple rings on the water' },
      { keys: 'View Presets', action: 'Switch Hero, Islands, Mountain, Shore, Orbit, and Lake views' },
      { keys: 'Fire Roar / Dither', action: 'Trigger dragon fire & monster breach or switch 1-Bit / Crisp / Ultra' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#E02424',
      portalOuterRing: '#232A3D',
      portalSkyTop: '#1A2030',
      portalSkyBottom: '#232A3D',
      portalGround: '#2D374E',
      portalHighlight: '#EEF2E3',
      inkAccent: '#E02424',
    },
  },
  {
    id: '11',
    slug: 'cosmic-whale-reef',
    worldUrl: '/worlds/cosmic-whale-reef/',
    screenshotUrl: '/screenshots/cosmic-whale-reef.png',
    categoryJp: '// 星海クジラと珊瑚の宇宙 • 11',
    categoryEn: 'LIVING ASTRAL OCEAN',
    sheetTitle: 'Cosmic Whale Reef',
    fullTitle: 'Astral Humpback & the Seagrass Cosmos',
    shortSummary:
      'Dive into a realistic bioluminescent cosmic ocean where an articulated humpback whale actively hunts, opens its baleen jaws, and gulps schools of 420 shimmering fish above a lush 14,400-blade swaying seagrass meadow, underwater caustics, and distant ringed planets.',
    pillLeft: 'Lunge-Feeding Whale',
    pillRight: '14,400+ Seagrass Blades',
    toolBadges: ['Three.js', 'GLSL Caustics', 'HD + Pixel'],
    tags: ['Lunge-Feeding Whale', 'Ocean Seagrass Meadow', '420 Schooling Fish', 'Distant Planets', 'HD & Pixel Modes'],
    highlights: [
      { label: 'Whale AI', value: 'Hinged Jaw & Fish Gulp' },
      { label: 'Ocean Floor', value: '14,400+ Swaying Seagrass' },
      { label: 'Atmosphere', value: 'Caustics • God-Rays • Planets' },
    ],
    conceptHeadlineJp: '星海のクジラが魚群を捕食し、海草の草原が揺れる宇宙の海！！',
    conceptHeadlineEn: 'Realistic Lunge-Feeding Humpback × Swaying Seagrass Seabed & Distant Ringed Planets',
    conceptLead:
      'Watch a realistic articulated humpback whale open its baleen jaws and gulp shimmering pelagic fish schools above a sun-dappled ocean seagrass meadow beneath distant ringed worlds.',
    featureBracketHeadline: 'LUNGE-FEEDING WHALE AI × REALISTIC SEAGRASS OCEAN FLOOR',
    featureStory: [
      'Upgrades the articulated 3D humpback whale with an animated hinged lower jaw, expanding rorqual throat pleats, interior baleen filter curtains, underwater caustic skin ripples, and autonomous hunting AI that steers toward bait-balls, opens wide, and swallows fish with live bubble bursts.',
      'Sculpts an expansive rippled-sand ocean seabed carpeted with 3,600 instanced multi-blade Posidonia seagrass tufts (~14,400 individual blades swaying in synchronized ocean swell waves), tall giant kelp fronds, reef corals, rocks, bioluminescent anemones, and slanting volumetric god-rays.',
      'Pushes the ringed ocean world, golden crescent moon, terracotta planet, and lavender gas giant into monumental deep-cosmic distance, rendered by default in crisp MSAA HD Realistic mode with optional Crisp and Pixel-Dithered modes.',
    ],
    protagonist: {
      name: 'Astral Humpback',
      titleJp: '星海のザトウクジラ',
      role: 'Lunge-Feeding Ocean Voyager',
      badgeColor: '#0E7490',
      accentColor: '#5EEAD4',
      trait: 'Articulated Baleen Jaw, Fish Predation & Star Breach',
    },
    landmarks: [
      'Articulated Lunge-Feeding Humpback Whale & Baleen Jaws',
      '420 Iridescent Schooling Fish with Suction & Evasion AI',
      '14,400-Blade Swaying Ocean Seagrass Meadow & Sand Caustics',
      'Volumetric Underwater God-Rays & Giant Kelp Reef',
      'Distant Ringed Ocean World, Crescent Moon & Gas Giant',
    ],
    controls: [
      { keys: 'Drag / Scroll', action: 'Full 360-degree orbit & zoom from seagrass floor to distant planets' },
      { keys: 'Feeding Cam', action: 'Track right beside the whale’s opening jaws as it gulps fish' },
      { keys: 'Lunge & Feed', action: 'Trigger an immediate open-jaw feeding lunge & bubble splash' },
      { keys: 'View Presets', action: 'Switch Cosmic Vista, Follow Whale, Feeding Cam, Seagrass Floor & Orbit' },
      { keys: 'Render Style', action: 'Toggle HD Realistic (default), Crisp, or Pixel 4×4 Bayer dithering' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#7E4BB8',
      portalOuterRing: '#2A1848',
      portalSkyTop: '#B774E8',
      portalSkyBottom: '#6E429A',
      portalGround: '#1F4D3A',
      portalHighlight: '#FAE686',
      inkAccent: '#6E429A',
    },
  },
  {
    id: '12',
    slug: 'galactic-solar-helix',
    worldUrl: '/worlds/galactic-solar-helix/',
    screenshotUrl: '/screenshots/galactic-solar-helix.png',
    categoryJp: '// 銀河螺旋太陽系といて座A* • 12',
    categoryEn: 'GALACTIC HELIX OBSERVATORY',
    sheetTitle: 'Galactic Solar Helix',
    fullTitle: 'Helios & the Sagittarius A* Vortex',
    shortSummary:
      'Witness the Solar System hurtling at 232 km/s along the Orion-Cygnus Spur around a true 3D raymarched Sagittarius A* black hole, surrounded by 86,000+ multi-spectral barred-spiral stars, dark dust lanes, H-II nebulae, Fermi/eROSITA bubbles, Asteroid & Kuiper belts, and 8 Keplerian 2K PBR planets.',
    pillLeft: '86,000+ Stars',
    pillRight: 'Raymarched Sgr A*',
    toolBadges: ['Three.js', 'Raymarch GLSL', 'HDR Bloom'],
    tags: ['3D Black Hole Raymarch', 'Barred Spiral & Dust', 'Fermi & eROSITA', 'Keplerian 2K Planets', 'HDR PostFX'],
    highlights: [
      { label: 'Galactic Core', value: 'Raymarched Sgr A* + Fermi/eROSITA' },
      { label: 'Milky Way', value: '86k Stars · Bar · Dust · H-II' },
      { label: 'Solar System', value: 'Keplerian 2K PBR · Moons · Belts' },
    ],
    conceptHeadlineJp: 'いて座A*の巨大ブラックホールと黄金の螺旋を描く太陽系！！',
    conceptHeadlineEn: 'Raymarched Sagittarius A* & Barred Milky Way × Keplerian Helical Solar System',
    conceptLead:
      'Experience how the Sun and all 8 Keplerian planets truly travel through the barred-spiral Milky Way—oscillating across the galactic plane on a steady 60.2° ecliptic inside a dual-shell heliosphere.',
    featureBracketHeadline: '3D RELATIVISTIC BLACK HOLE × PHOTOREALISTIC MILKY WAY',
    featureStory: [
      'Renders Sagittarius A* via true 3D Schwarzschild/Kerr null-geodesic raymarching—bending the far accretion disk over and under the event horizon from every camera angle with Doppler beaming, gravitational redshift, photon rings, and turbulent Fermi/eROSITA bubbles.',
      'Constructs an astrophysically accurate SBbc barred-spiral Milky Way with an angled 27° galactic bar, 4 logarithmic spiral arms, the Orion-Cygnus Spur, 86,000+ blackbody-colored stars, dark absorbing interstellar dust lanes, pink H-II star-forming nebulae, 42 globular clusters, and the Magellanic Clouds.',
      'Simulates Helios (with Eddington limb darkening, granulation, sunspots, and 3D prominence loops) and 8 Keplerian elliptical 2K PBR planets—including Earth night-side city lights, directional Rayleigh/sunset scattering, analytic Saturn ring shadows, Galilean & Saturnian moons, and the Asteroid & Kuiper belts.',
    ],
    protagonist: {
      name: 'Helios Vortex',
      titleJp: '螺旋太陽系',
      role: 'Galactic Spiral Voyager',
      badgeColor: '#D97706',
      accentColor: '#FBBF24',
      trait: '232 km/s Undulating Galactic Orbit & 60.2° Keplerian Helix',
    },
    landmarks: [
      '3D Raymarched Sagittarius A* Event Horizon & Photon Ring',
      'Turbulent Fermi Gamma-Ray & Outer eROSITA X-Ray Bubbles',
      '86,000-Star Barred Milky Way, Dark Dust Lanes & H-II Nebulae',
      'Earth Night City Lights, Saturn Shadowed Rings & Galilean Moons',
      'Main Asteroid Belt, Kuiper Belt & Dual-Shell Heliosphere',
    ],
    controls: [
      { keys: 'Drag / Scroll', action: 'Full 360-degree damped orbit & zoom around the galaxy' },
      { keys: 'Camera Presets', action: 'Cinema Film, Galactic Hero, Solar Vortex, Sgr A*, Wave Edge & Top' },
      { keys: 'Warp & Quality', action: 'Pause or warp orbital time (0.5×–5×) and toggle Ultra HD / High' },
      { keys: 'Click Bodies', action: 'Inspect Sagittarius A*, Sun, or any planet for live Keplerian telemetry' },
      { keys: 'Layer Toggles', action: 'Toggle Nebulae/Dust, Fermi, Wave, Heliosphere, Belts, Helix, Labels & Bloom' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#EA580C',
      portalOuterRing: '#0A0D16',
      portalSkyTop: '#05070E',
      portalSkyBottom: '#1A1108',
      portalGround: '#0F2E1E',
      portalHighlight: '#FBBF24',
      inkAccent: '#EA580C',
    },
  },
  {
    id: '13',
    slug: 'nostalgic-past-hallway',
    worldUrl: '/worlds/nostalgic-past-hallway/',
    screenshotUrl: '/screenshots/nostalgic-past-hallway.png',
    categoryJp: '// 追憶の陽光廊下ピクセル • 13',
    categoryEn: 'NOSTALGIC PIXEL CORRIDOR',
    sheetTitle: 'Sunlit Past Hallway',
    fullTitle: 'Echoes of the Sunlit Hallway',
    shortSummary:
      'Walk down a rose-plum twilight school corridor where diagonal golden sunbeams turn wooden floorboards into glowing lime-green wildflower meadows, complete with a perched crow, taped crayon drawings, wooden alphabet blocks, and a retro pixel-art post-processing shader.',
    pillLeft: 'Pixel GLSL',
    pillRight: '10 Sunlit Pools',
    toolBadges: ['Three.js', 'Pixel GLSL', 'R3F'],
    tags: ['Pixel Art Shader', 'Volumetric Sunbeams', 'Instanced Meadows', 'Interactive Relics', 'Atmosphere Modes'],
    highlights: [
      { label: 'Visual Style', value: 'Pixel Art • Crisp • Smooth HD' },
      { label: 'Botanicals', value: '2,200+ Swaying Blades & Flowers' },
      { label: 'Atmospheres', value: 'Sunset Rose • Golden • Twilight' },
    ],
    conceptHeadlineJp: '過去へは簡単に戻れるけれど、もう誰もそこにはいない。',
    conceptHeadlineEn: 'Rose-Plum Twilight School Corridor × Sunlit Wildflower Floor Pools',
    conceptLead:
      'Stroll down an abandoned nostalgic hallway bathed in afternoon light—where every sunlit window casts a living chartreuse meadow across the floorboards toward a radiant doorway at the vanishing point.',
    featureBracketHeadline: 'VOLUMETRIC SUNBEAMS × BAYER PIXEL-ART 3D',
    featureStory: [
      'Constructs a 73-meter repeating Japanese-style school corridor in warm dusty rose-plum and dark mahogany trim, featuring procedural horizontal wood paneling, gridded acoustic ceiling tiles with recessed circular fixtures, dark classroom doors, and radiant sunlit windows.',
      'A custom GLSL floor shader blends horizontal floorboards seamlessly into ten organic sunlit meadow pools—sprouting over 2,200 GPU-swaying instanced grass blades, four-petal plum wildflowers, and slender crimson stalks with interactive golden pollen ripples on click.',
      'Finished with volumetric diagonal sunbeams, floating bokeh dust orbs, 4-point pixel sparkles, an interactive perched crow, taped crayon drawings, an alphabet block, and a custom nearest-neighbor Bayer-dithered pixel-art post-processor with three mood palettes.',
    ],
    protagonist: {
      name: 'Hallway Crow',
      titleJp: '夕暮れのカラス',
      role: 'Keeper of Quiet Memories',
      badgeColor: '#9B596D',
      accentColor: '#C6EB4C',
      trait: 'Perched by the Classroom Door & Watches the Empty Corridor',
    },
    landmarks: [
      'Ten Sunlit Chartreuse Wildflower Floor Pools',
      'Volumetric Golden Afternoon Window Sunbeams',
      'Interactive Perched Crow & Classroom Doors',
      'Taped Crayon Drawings, Chalk Doodles & Alphabet Block',
      'Radiant Vanishing-Point Memory Doorway',
    ],
    controls: [
      { keys: 'WASD / Scroll', action: 'Walk forward or backward along the sunlit corridor' },
      { keys: 'Drag / Mouse', action: 'Look around the hallway and enjoy subtle parallax' },
      { keys: 'Click Grass / Props', action: 'Send golden pollen ripples or wake the crow & memories' },
      { keys: 'Render & Mood', action: 'Switch Pixel Art / Crisp / Smooth HD & 3 twilight palettes' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#9B596D',
      portalOuterRing: '#3D1D2E',
      portalSkyTop: '#9B596D',
      portalSkyBottom: '#F6CA6E',
      portalGround: '#9CD135',
      portalHighlight: '#C6EB4C',
      inkAccent: '#9B596D',
    },
  },
  {
    id: '14',
    slug: 'golden-gothic-library',
    worldUrl: '/worlds/golden-gothic-library/',
    screenshotUrl: '/screenshots/golden-gothic-library.png',
    categoryJp: '// 黄金夕陽のゴシック大図書館 • 14',
    categoryEn: 'GOTHIC SUNSET SANCTUARY',
    sheetTitle: 'Golden Gothic Library',
    fullTitle: 'Sanctuary of Golden Pages',
    shortSummary:
      'Step inside a towering 360-degree Gothic cathedral library where blazing sunset light pours through a pointed tracery arch onto 3,200+ instanced books, creeping sunlit ivy, a seated reader at her glowing desk lamp, mezzanine galleries, and a spiral staircase.',
    pillLeft: '3,200+ Books',
    pillRight: '360° Cathedral',
    toolBadges: ['Three.js', 'Pixel GLSL', 'R3F'],
    tags: ['Pixel Art Shader', 'Gothic Architecture', 'Instanced Books', '360° Interior', 'Atmosphere Modes'],
    highlights: [
      { label: 'Library Scale', value: '3,200+ Instanced Volumes & Mezzanine' },
      { label: 'Visual Style', value: 'Pixel Art • Crisp • Smooth HD' },
      { label: 'Atmospheres', value: 'Golden Sunset • Amber Dusk • Moonlit' },
    ],
    conceptHeadlineJp: '黄金の夕陽が差し込むゴシック尖頭アーチと三千冊の静寂！！',
    conceptHeadlineEn: 'Soaring Gothic Lancet Tracery × 360° Sunlit Cathedral Library',
    conceptLead:
      'Explore a two-story vaulted library sanctuary bathed in chiaroscuro sunset light—walk freely around the reader’s desk, look up at the glowing autumn canopy, or turn 180° toward the grand arched oak doors and rose window.',
    featureBracketHeadline: 'CHIAROSCURO SUNSET × 360° GOTHIC LIBRARY',
    featureStory: [
      'Carves a true extruded pointed Gothic arch window with lancet mullions, trefoil sub-arches, and rose crown tracery opening onto a backlit golden-amber autumn canopy and pale luminous sky.',
      'Lines all four walls and two mezzanine tiers with over 3,200 GPU-instanced antique books, rolling wooden ladders, creeping sunlit ivy clusters, vaulted ceiling ribs, wrought-iron candle chandeliers, and a spiral iron staircase.',
      'Centers on an intimate sunlit reading vignette—an animated reader seated in a winged velvet armchair beside an interactive glowing brass banker’s lamp, a rim-lit wooden chair, and a custom GLSL hardwood floor glittering with golden sunset reflections.',
    ],
    protagonist: {
      name: 'The Sunset Reader',
      titleJp: '夕陽の読書家',
      role: 'Keeper of Golden Pages',
      badgeColor: '#F5983B',
      accentColor: '#FFEAB3',
      trait: 'Reads Quietly Beneath the Pointed Gothic Arch',
    },
    landmarks: [
      'Soaring Pointed Gothic Window & Backlit Autumn Canopy',
      'Seated Reader, Winged Armchair & Interactive Desk Lamp',
      '3,200+ Instanced Volumes & Sunlit Creeping Ivy Shelves',
      'Two-Story Mezzanine Gallery & Spiral Iron Staircase',
      'Grand Arched Oak Entrance Doors & Rose Oculus Window',
    ],
    controls: [
      { keys: 'WASD / Scroll', action: 'Walk freely anywhere across the cathedral library floor' },
      { keys: 'Drag 360° / Q-E', action: 'Turn a full 360° to inspect every shelf, balcony, and door' },
      { keys: 'Click Lamp / Floor', action: 'Toggle desk lamp & chandeliers or send golden ripples' },
      { keys: 'Render & Mood', action: 'Switch Pixel Art / Crisp / Smooth HD & 3 lighting moods' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#E87D2F',
      portalOuterRing: '#251E38',
      portalSkyTop: '#D8F4FF',
      portalSkyBottom: '#FFAD45',
      portalGround: '#3F375C',
      portalHighlight: '#FFEAB3',
      inkAccent: '#E87D2F',
    },
  },
  {
    id: '15',
    slug: 'night-garden-lamp',
    worldUrl: '/worlds/night-garden-lamp/',
    screenshotUrl: '/screenshots/night-garden-lamp.png',
    categoryJp: '// 夜の庭園ビーズ刺繍ランプ • 15',
    categoryEn: 'ANTIQUE STUDIO CRAFT',
    sheetTitle: 'Night Garden Lamp',
    fullTitle: 'The Night Garden Beaded Silk Lamp',
    shortSummary:
      'An interactive, 100% procedural antique table lamp with a six-lobed embroidered silk dome, silver openwork lace, 132 physics-driven glass bead fringe strands, a verdigris bronze lotus stem, green marble foot, and a tactile Verlet pull-chain switch with WebAudio.',
    pillLeft: '132 Bead Strands',
    pillRight: 'Pull-Chain Physics',
    toolBadges: ['Three.js', 'Procedural PBR', 'WebAudio'],
    tags: ['Procedural Textures', 'Pendulum Physics', 'Verlet Chain', 'Silk & Glass PBR', 'AgX Bloom'],
    highlights: [
      { label: 'Beaded Fringe', value: '132 Damped Pendulums · 4 InstancedMeshes' },
      { label: 'Procedural Maps', value: '2K Embroidered Silk, Lace, Marble & Patina' },
      { label: 'Tactile Controls', value: 'Pull Tassel (L) · Brush Beads · Dimmer & Kelvin' },
    ],
    conceptHeadlineJp: '刺繍シルクと揺れるガラスビーズが灯る、夜の庭園テーブルランプ！！',
    conceptHeadlineEn: 'Backlit Embroidered Silk Dome × Interactive Physics Glass Fringe',
    conceptLead:
      'Pull the indigo silk tassel or press L to switch the filament on with a brass detent click, brush across 132 glass bead strands to hear delicate crystal tinkles, tune dimmer and Kelvin warmth, or open Exploded View.',
    featureBracketHeadline: 'STUDIO PHOTOREALISM × TACTILE PHYSICS',
    featureStory: [
      'Constructs a six-lobed scalloped silk dome from analytic parametric profiles with 2048 px procedural apricot-to-plum-to-indigo dye gradients, thousands of individual directional iris and swallow satin stitches, silver couching outlines, and backlit thickness-driven glow.',
      'Frames the shade with raised woven silver braids, six double-helical rib cords, an alpha-tested metallic openwork lace band, and 132 instanced bead strands simulated at 120 Hz with lower-bead curvature lag and neighbour repulsion.',
      'Rests on a lathe-turned verdigris bronze stem with a two-tier 16-petal lotus knop and veined green marble foot, paired with a Verlet-simulated ball pull chain, evening/daylight room cross-fade, AgX bloom, and WebAudio synthesis.',
    ],
    protagonist: {
      name: 'Night Garden Lamp',
      titleJp: '夜の庭園ランプ',
      role: 'Heirloom Beaded Luminaire',
      badgeColor: '#E8A36A',
      accentColor: '#7FA6FF',
      trait: 'Glows Warmly at 2700 K & Chimes When Brushed',
    },
    landmarks: [
      'Six-Lobed Embroidered Silk Dome (Irises & Swallows)',
      '132-Strand Scalloped Cobalt & Moonstone Glass Fringe',
      'Openwork Antique Silver Filigree Lace & Twisted Rib Cords',
      'Verdigris Bronze Lotus Knop Stem & Veined Green Marble Foot',
      'Interactive Verlet Pull Chain, Indigo Tassel & Exploded View',
    ],
    controls: [
      { keys: 'Pull / Click Tassel / L', action: 'Snap the antique switch on/off with thermal filament glow' },
      { keys: 'Brush Fringe', action: 'Sweep mouse or finger across beads for physics swing & glass tinkles' },
      { keys: 'Drag / Scroll', action: 'Orbit 360° & zoom closely into silk weave, stitches, and beads' },
      { keys: 'Controls Panel', action: 'Adjust dimmer, 2200–4000 K warmth, breeze, room mode & exploded view' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#E8A36A',
      portalOuterRing: '#1E2A5A',
      portalSkyTop: '#1E2A5A',
      portalSkyBottom: '#E8A36A',
      portalGround: '#1F3B34',
      portalHighlight: '#F4C488',
      inkAccent: '#6B3A63',
    },
  },
  {
    id: '16',
    slug: 'crane-and-plum-lamp',
    worldUrl: '/worlds/crane-and-plum-lamp/',
    screenshotUrl: '/screenshots/crane-and-plum-lamp.png',
    categoryJp: '// 鶴と梅の灯火と伝統書斎 • 16',
    categoryEn: 'TRADITIONAL CHINESE LAMP ROOM',
    sheetTitle: 'Crane & Plum Lamp',
    fullTitle: 'Crane & Plum — Traditional Chinese Study Room',
    shortSummary:
      'An interactive, 100% procedural Chinese study room built around the Crane & Plum porcelain double-gourd table lamp: featuring a live antique bronze mirror, four ink-wash artworks, a moonlit ice-crack lattice window, coffered crane ceiling, red Chinese knot tassel, and a draggable European wall plug with a 64-segment Verlet cord.',
    pillLeft: 'Live Mirror & Plug',
    pillRight: '360° Chinese Study',
    toolBadges: ['Three.js', 'Reflector', 'Verlet Cord'],
    tags: ['Live Mirror Reflector', 'Procedural Ink Art', 'Verlet Power Cord', 'Ice-Crack Lattice', 'Embroidered Silk'],
    highlights: [
      { label: 'Hero Luminaire', value: 'Cobalt Double-Gourd Porcelain & Embroidered Cranes' },
      { label: 'Interactive Power', value: 'Draggable Ceramic Plug · 64-Seg Verlet Cord (P)' },
      { label: 'Enclosed Study', value: 'Live Bronze Mirror · Shan Shui · Moonlit Lattice' },
    ],
    conceptHeadlineJp: '白磁の瓢箪ランプと月光格子窓、生きた銅鏡が映す静謐な書斎！！',
    conceptHeadlineEn: 'Embroidered Crane & Plum Silk Lamp × Live Bronze Mirror & Moonlit Chinese Study',
    conceptLead:
      'Drag the ivory ceramic plug straight out of the polished brass wall socket (or press P), pull or brush the red Chinese knot tassel (L), inspect live reflections in the bronze mirror, and switch between moonlit Evening and warm Daylight.',
    featureBracketHeadline: 'PROCEDURAL CRAFT × LIVE MIRROR & VERLET POWER',
    featureStory: [
      'Crafted from pure procedural geometry and canvas textures with zero external assets or fonts: a four-footed carved rosewood stand, 168-segment cobalt pine-and-cloud porcelain double gourd with fine crackle, gently incurved embroidered silk shade with two red-crowned cranes and blossoming plum branch, celadon braid, gold key-fret band, and carved jade bi-disc finial.',
      'Set inside a fully enclosed 3.6 × 3.6 × 2.8 m traditional study with dark timber planks, a cloud-scroll wool rug, carved rosewood altar table, two curled silk scrolls, a wide right-wall Shan Shui ink landscape, a real 3D ice-crack lattice window casting moonlight across the floor, and a 3D coffered ceiling with circling cranes.',
      'Features a working 70 cm round aged-bronze Reflector mirror framed in carved cloud scrolls and a clearly visible 90 mm polished brass European wall socket with a 1.2 m braided red-and-gold Verlet cord that collides with the table, walls, floor, and lamp.',
    ],
    protagonist: {
      name: 'Crane & Plum Lamp',
      titleJp: '鶴梅瓢箪ランプ',
      role: 'Porcelain & Silk Study Luminaire',
      badgeColor: '#C89E52',
      accentColor: '#7EA8B8',
      trait: 'Reflects Live in Bronze Mirror & Unplugs from the Wall',
    },
    landmarks: [
      'Cobalt Double-Gourd Porcelain Base & Embroidered Crane Silk Shade',
      'Working 70 cm Round Aged-Bronze Mirror with Carved Cloud Scrolls',
      'Polished Brass Wall Socket, Ceramic Plug & 64-Segment Verlet Cord',
      'Moonlit 3D Ice-Crack Lattice Window & Right-Wall Shan Shui Landscape',
      'Coffered Rosewood Ceiling with Painted Circling-Cranes Roundel',
    ],
    controls: [
      { keys: 'Drag Plug / P', action: 'Pull past resistance to unplug ceramic plug or snap back in' },
      { keys: 'Pull Tassel / L', action: 'Switch lamp on/off with thermal glow or brush the silk tassel' },
      { keys: '6 Camera Presets', action: 'Glide smoothly between Whole Room, Lamp, Shade, Socket, Mirror & Ceiling' },
      { keys: 'Controls Panel', action: 'Adjust dimmer, 2200–4000 K warmth, Evening/Daylight, Quality & PNG export' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#C89E52',
      portalOuterRing: '#2A1A14',
      portalSkyTop: '#24384E',
      portalSkyBottom: '#D8B272',
      portalGround: '#3E2318',
      portalHighlight: '#F0D59C',
      inkAccent: '#9E2A2F',
    },
  },
  {
    id: '17',
    slug: 'painted-floral-kitchen',
    worldUrl: '/worlds/painted-floral-kitchen/',
    screenshotUrl: '/screenshots/painted-floral-kitchen.png',
    categoryJp: '// 手描き花柄のキッチン家具と流水 • 17',
    categoryEn: 'INTERACTIVE PAINTED KITCHEN',
    sheetTitle: 'Painted Floral Kitchen',
    fullTitle: 'The Painted Floral Kitchen — Joinery, Water & Props',
    shortSummary:
      'A photorealistic, 100% procedural shabby-chic hand-painted floral kitchen with 7 opening arched doors, 5 full wooden drawers, an interactive antique brass tap with flowing/splashing/draining water, under-sink plumbing valves, swaying trailing ferns, and full 3D drag-and-drop item placement with undo/redo and persistence.',
    pillLeft: '12 Doors & Drawers',
    pillRight: 'Live Water & Props',
    toolBadges: ['Three.js', 'Procedural Art', 'WebAudio'],
    tags: ['Hand-Painted Floral', 'Live Tap Water', 'Drag & Drop Props', 'Bevelled Joinery', 'WebAudio'],
    highlights: [
      { label: 'Bespoke Folk Art', value: '7 Procedural Impasto Floral Doors & Distressed Wood' },
      { label: 'Living Plumbing', value: 'Tap Flow/Temp · Basin Fill/Drain · Under-Sink Valves' },
      { label: 'Full Placement', value: 'Move, Stack, Water Plants, Add/Bin & Undo/Redo' },
    ],
    conceptHeadlineJp: '手描き花柄のアンティーク家具と流れる水道、動かせる器たちのキッチン！！',
    conceptHeadlineEn: 'Hand-Painted Distressed Floral Cabinetry × Real-Time Tap Water & Tactile Props',
    conceptLead:
      'Swing open all 7 arched floral doors and 5 full wooden drawers, turn on the antique brass tap to fill vessels or the stone basin (even watering potted plants to darken their soil), and arrange 40+ procedural props across shelves, trays, and drawers.',
    featureBracketHeadline: 'BEVELLED JOINERY × IMPACTO FLORAL ART & PHYSICAL WATER',
    featureStory: [
      'Built strictly from layout.json coordinates with bevelled 2 mm joinery throughout, unique seeded distressed wood paint finishes, and 1024×2048 procedural folk-art canvas paintings (sunflowers, dahlias, gerberas, roses, zinnias, and daisies) paired with raised impasto normal maps.',
      'Every door rotates smoothly on real antique-brass butt hinges (0–108°) with momentum, magnetic catch, interior cabinet lighting, and door-yielding trailing fern fronds; every drawer is a full 5-sided wooden box carrying items inside it.',
      'Features a dynamic gravity-thinning tap stream that breaks into droplets at low flow, splashes and ripples in the inset stone basin, fills to the overflow slot with the stopper in, shuts off via clickable under-sink valves, fills jugs placed under the spout, and persists every open angle and item placement in localStorage.',
    ],
    protagonist: {
      name: 'Painted Floral Kitchen',
      titleJp: '手描き花柄キッチン',
      role: 'Living Miniature Craft Interior',
      badgeColor: '#D8A296',
      accentColor: '#E0A94F',
      trait: 'Open Every Door, Run Real Water & Rearrange Every Prop',
    },
    landmarks: [
      '7 Hand-Painted Botanical Arched Doors & 5 Full Wooden Drawers',
      'Mottled Stone Counter, Inset Basin, Stopper & Gooseneck Brass Tap',
      'Hidden Under-Sink U-Trap Plumbing & Clickable Hot/Cold Shut-Off Valves',
      'Trailing Instanced Ferns, Copper Jug, Carved Tray & 40+ Movable Props',
      'Green/Red Ghost 3D Placement, Stacking, Plant Watering & Undo/Redo',
    ],
    controls: [
      { keys: 'Click / Drag Doors', action: 'Swing doors (0–108°) & slide drawers freely with WebAudio' },
      { keys: 'Tap Lever / W', action: 'Control water flow, cold–hot steam, stopper & under-sink valves' },
      { keys: 'Drag Props / Q-E', action: 'Move, rotate & stack items; fill jugs under tap & water plants' },
      { keys: '6 Camera Views', action: 'Glide to Photo, Sink, Upper, Under Sink, Drawers & Artwork views' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#D8A296',
      portalOuterRing: '#4C382D',
      portalSkyTop: '#ABC5C4',
      portalSkyBottom: '#E9E4DA',
      portalGround: '#D28E4C',
      portalHighlight: '#E0A94F',
      inkAccent: '#A3664A',
    },
  },
  {
    id: '18',
    slug: 'ruby-salon-lamp',
    worldUrl: '/worlds/ruby-salon-lamp/',
    screenshotUrl: '/screenshots/ruby-salon-lamp.png',
    categoryJp: '// パリ洋館サロンのルビーガラスランプ • 18',
    categoryEn: 'EUROPEAN HAUSSMANN SALON',
    sheetTitle: 'Ruby Salon Lamp',
    fullTitle: 'Ruby Glass Lamp — Parisian Haussmann Drawing Room',
    shortSummary:
      'Step inside a sunlit European Haussmann salon showcasing a museum-grade swirled ruby glass table lamp with patinated acanthus brass and raised 3D embroidered sage silk—framed by French chevron parquet, an Aubusson rug, tall Parisian balcony windows, a crackling Carrara marble fireplace with live mirror, and a crystal chandelier.',
    pillLeft: 'Swirled Ruby Glass',
    pillRight: 'Parisian Salon',
    toolBadges: ['Three.js', 'Live Mirror', 'Custom GLSL'],
    tags: ['Swirled Ruby Glass', '3D Silk Embroidery', 'Haussmann Boiserie', 'Crackling Fireplace', '360° Free Walk'],
    highlights: [
      { label: 'Hero Luminaire', value: '15-Lobe Ruby Glass · 3D Satin-Stitch Silk' },
      { label: 'European Salon', value: 'Chevron Parquet · Fireplace · Live Mirror' },
      { label: 'Interactions', value: 'Lamp (L) · Fire (F) · Chandelier (C) · Plug (P)' },
    ],
    conceptHeadlineJp: 'パリのオスマン様式サロンに灯る、ルビーガラスと立体刺繍シルクのランプ！！',
    conceptHeadlineEn: 'Swirled Ruby Glass & 3D Embroidered Silk Lamp × Classic Parisian Haussmann Salon',
    conceptLead:
      'Admire the translucent sage-silk glow and swirled ruby glass centerpiece atop a Louis XVI green-marble console table, walk 360° across chevron oak parquet, toggle the crackling marble fireplace or crystal chandelier, and dim Parisian daylight from golden morning to midnight.',
    featureBracketHeadline: 'EUROPEAN BOISERIE ARCHITECTURE × HEIRLOOM LUMINAIRE CRAFT',
    featureStory: [
      'Preserves every handcrafted detail of the Ruby Glass Table Lamp—a 15-lobed transmissive swirled ruby glass vessel, patinated brass acanthus base, scalloped 12-petal drip cup, tilted sage silk shade with custom translucent bulb-hotspot GLSL, raised 3D embroidered flowers and corded vines, and beaded copper rim trim.',
      'Surrounds the lamp with a complete classical Parisian drawing room: Point de Hongrie French chevron oak parquet, a woven Aubusson salon rug, full 3D boiserie wall panels, multi-stepped plaster crown cornices, a sculpted ceiling rose with a 6-arm cut-crystal chandelier, and tall French balcony windows opening onto a sunlit Haussmann avenue.',
      'Features a carved Carrara marble fireplace with crackling live flames and a real-time Reflector gilded baroque overmantel mirror, a Louis XVI walnut-and-marble console stocked with antique French books and crystal decanter, a tufted burgundy velvet bergère armchair, and smooth 360° WASD/Arrow room exploration.',
    ],
    protagonist: {
      name: 'Ruby Glass Lamp',
      titleJp: 'ルビーガラスの卓上ランプ',
      role: 'Heirloom European Luminaire',
      badgeColor: '#8D1524',
      accentColor: '#D9AD5C',
      trait: 'Swirled Transmissive Ruby Glass & 3D Embroidered Sage Silk',
    },
    landmarks: [
      'Swirled 15-Lobe Ruby Glass & Raised 3D Embroidered Sage Silk Lamp',
      'Louis XVI Walnut & Verde Antico Marble Console with Antique Books & Decanter',
      'Carved Carrara Marble Fireplace with Crackling Flames & Live Reflector Mirror',
      'Tall French Balcony Windows, Velvet Drapes & Sunlit Parisian Avenue Vista',
      'Point de Hongrie Chevron Oak Parquet, Aubusson Rug & Cut-Crystal Chandelier',
    ],
    controls: [
      { keys: 'Drag / WASD / Arrows', action: 'Full 360° orbit & smooth walking across the Parisian salon' },
      { keys: 'Click Lamp / L', action: 'Toggle Ruby Lamp with smooth thermal filament fade & dimmer' },
      { keys: 'Fire (F) · Chandelier (C)', action: 'Toggle crackling hearth flames, crystal chandelier & wall plug (P)' },
      { keys: 'Daylight & 7 Views', action: 'Sweep Midnight → Morning & glide to Hero, Salon, Fireplace or Embroidery' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#8D1524',
      portalOuterRing: '#2A1812',
      portalSkyTop: '#8BA8C4',
      portalSkyBottom: '#E6D6BC',
      portalGround: '#6B4E36',
      portalHighlight: '#D9AD5C',
      inkAccent: '#8D1524',
    },
  },
  {
    id: '19',
    slug: 'dragon-boat-river',
    worldUrl: '/worlds/dragon-boat-river/',
    screenshotUrl: '/screenshots/dragon-boat-river.png',
    categoryJp: '// 水墨端午・賽龍舟と蹴鞠の絵巻 • 19',
    categoryEn: 'SONG-DYNASTY INK-WASH SCROLL',
    sheetTitle: 'Dragon Boat River',
    fullTitle: 'Dragon Boat River — Living Shan Shui Festival Scroll',
    shortSummary:
      'Drift through an animated Song-dynasty Chinese ink-wash river scroll painted entirely in WebGL shaders and calligraphy brushwork—featuring three racing imperial dragon boats with 4-phase biomechanical rowers, a live Cuju kickball match shooting through a golden ring, cranes, blooming plum blossoms, and Morning, Dusk & Lantern Night atmospheres.',
    pillLeft: 'Living Shan Shui',
    pillRight: 'WebGL Ink & Reflections',
    toolBadges: ['WebGL GLSL', 'Shan Shui Ink', '2-Bone IK'],
    tags: ['Chinese Ink-Wash', 'Dragon Boat Race', 'Cuju Kickball', 'Water Reflections', 'Dusk & Lantern Night'],
    highlights: [
      { label: 'Artistry', value: '2560px Karst Peaks · Live Reflections' },
      { label: 'Characters', value: '4-Phase Rowing · Cuju Goal · Family' },
      { label: 'Atmospheres', value: 'Morning Mist · Golden Dusk · Lantern Night' },
    ],
    conceptHeadlineJp: '霧の山水を駆ける賽龍舟と、川辺に舞う蹴鞠・梅花の動く水墨絵巻！！',
    conceptHeadlineEn: 'Animated Song-Dynasty Shan Shui Ink Scroll × Dragon Boat Race & Cuju Festival',
    conceptLead:
      'Press the calligraphy name plaques for a roaring dragon-boat Sprint, a golden-arc Cuju goal shot through the Fengliuyan ring, or a drifting plum-blossom petal shower—and shift seamlessly from Morning Mist to Golden Dusk and Lantern Night.',
    featureBracketHeadline: 'WEBGL SHAN SHUI REFLECTIONS × EXPRESSIVE 2-BONE IK CHARACTERS',
    featureStory: [
      'Renders a 2560×1440 procedural Song-dynasty Shan Shui karst mountain landscape with hemp-fiber cun brushwork, misty hilltop pagoda, layered valley fog, and a real-time WebGL river shader reflecting every swaying willow, dragon boat, lantern, and character with animated wave ripples and fine silk weave.',
      'Rebuilds every festival figure with expressive blinking portraits, fluttering silk headband and sash ribbons, layered cross-collar Hanfu tunics, 4-phase biomechanical dragon-boat rowing with rhythmic war-drummer strikes, athletic Cuju players launching golden-trail volleys through the rippling net ring, a bamboo-raft fisherman with an animated drying cormorant, and a mother and pinwheel-waving child cheering on the mossy rocks.',
      'Includes three handcrafted ink-scroll atmospheres—Morning Mist, Golden Dusk, and Moonlit Lantern Night with glowing boat/plum-tree lanterns and rising Kongming sky lanterns—paired with optional synthesized pentatonic chimes and war-drum audio.',
    ],
    protagonist: {
      name: 'Dragon Boat Crews',
      titleJp: '端午の龍舟と蹴鞠',
      role: 'Living Silk-Scroll Festival',
      badgeColor: '#9A2C1E',
      accentColor: '#DFB654',
      trait: '4-Phase Rowing, Cuju Goal Shots & Lantern Night',
    },
    landmarks: [
      'Three Racing Imperial Dragon Boats with Articulated Crew & Drummers',
      'Willow-Bank Cuju Kickball Pitch & Rippling Fengliuyan Golden Goal Ring',
      'Gnarled Plum Blossom Tree, Hanging Crimson Lanterns & Blooming Lotuses',
      'Misty Karst Peaks, Hilltop 3-Tier Pagoda & Bamboo-Raft Cormorant Fisherman',
      'Foreground Mossy Rocks with Fanning Mother, Pinwheel Child & Soaring Cranes',
    ],
    controls: [
      { keys: '赛龙舟 Sprint Plaque', action: 'Accelerate all 3 dragon boats with double-time drums & chanting rowers' },
      { keys: '蹴鞠 Shoot Plaque', action: 'Launch a golden-trail Cuju volley straight through the rippling goal ring' },
      { keys: '祈福 Petals Plaque', action: 'Release a sweeping plum-blossom petal shower across the river' },
      { keys: 'Morning / Dusk / Night', action: 'Shift silk scroll lighting, glowing lanterns & rising sky lanterns' },
      { keys: 'Click River / Drag', action: 'Spawn concentric ink-water ripples & pan horizontally across the scroll' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#9A2C1E',
      portalOuterRing: '#262B26',
      portalSkyTop: '#D8D6C4',
      portalSkyBottom: '#E6E3D2',
      portalGround: '#6F7752',
      portalHighlight: '#DFB654',
      inkAccent: '#8E2418',
    },
  },
  {
    id: '20',
    slug: 'miniature-parlour',
    worldUrl: '/worlds/miniature-parlour/',
    screenshotUrl: '/screenshots/miniature-parlour.png',
    categoryJp: '// ヴィクトリア朝のミニチュア客間 • 20',
    categoryEn: 'PAPERCRAFT MINIATURE DIORAMA',
    sheetTitle: 'Miniature Parlour',
    fullTitle: 'Miniature Parlour — Victorian Dollhouse Room Box',
    shortSummary:
      'Orbit a studio-photographed 3D miniature Victorian papercraft parlour with hand-painted coral-rose wallpaper, carved mahogany fireplace, arched corner shelves, rose-chintz & striped cabriole loveseats, painted tole tea table, tea service, live flickering hearth fire, Candlelit Evening mode, tap-to-inspect collector plaques, and an exploded Take Apart view.',
    pillLeft: 'Miniature Diorama',
    pillRight: 'Progressive Studio AO',
    toolBadges: ['Three.js', 'Progressive Softbox', 'Procedural Paper'],
    tags: ['Victorian Miniature', 'Papercraft Dollhouse', 'Exploded View', 'Tap to Inspect', 'Fireplace'],
    highlights: [
      { label: 'Lighting', value: 'Progressive Studio Softbox · 3 Moods' },
      { label: 'Craft', value: '18 Inspectable Handcrafted Pieces' },
      { label: 'Interaction', value: 'Exploded View · Live Fire · Turntable' },
    ],
    conceptHeadlineJp: '薔薇の壁紙と暖炉が息づく、手で触れられるヴィクトリア朝ミニチュア客間！！',
    conceptHeadlineEn: 'Handcrafted Victorian Papercraft Parlour × Progressive Studio Softbox & Exploded View',
    conceptLead:
      'Orbit 360° around an archival-card dollhouse room box photographed under progressive studio softbox lighting—tap any of the 18 miniature pieces to inspect its craftsmanship, light the hearth fire, shift to Golden Tea or Candlelit Evening, or slide Take Apart to explode the entire diorama.',
    featureBracketHeadline: 'PROGRESSIVE STUDIO SOFT SHADOWS × 18 INSPECTABLE MINIATURE PIECES',
    featureStory: [
      'Generates every Victorian surface procedurally on Canvas2D—seamless coral-rose botanical wallpaper, chintz and Regency-stripe upholstery, woven pink rose Aubusson rug with cream fringe, dark-green painted floral toleware, linen and cotton-paper bump maps, a celadon chrysanthemum plate, and antique cabinet portraits.',
      'Uses a progressive 4-light studio softbox and sky-dome accumulator that resolves velvety photographic contact shadows and dark ambient-occlusion creases at rest—then sleeps completely at 0% CPU/GPU until you move, switch moods, or light the fireplace.',
      'Lets you tap any of the 18 handcrafted pieces (loveseats, pierced side chair, scalloped tole tea table, bone-china tea service with sponge cake, carved wreath fireplace, mantel portraits, corner shelves, blue coffee pot, and miniature rosebuds) to fly in for a close-up collector view, or slide Take Apart to separate every layer cleanly in 3D space.',
    ],
    protagonist: {
      name: 'Victorian Parlour',
      titleJp: '薔薇壁紙のミニチュア客間',
      role: 'Heirloom Dollhouse Room Box',
      badgeColor: '#7D3527',
      accentColor: '#E39A86',
      trait: 'Progressive Studio Photography & Exploded View',
    },
    landmarks: [
      'Carved Fluted Mahogany Fireplace with Painted Tole Arch, Glowing Embers & Live Fire',
      'Coral-Rose Wallpapered Room Box with Twin Arched Corner Cupboards & Card Easel Struts',
      'Rose-Chintz Camelback Loveseat, Regency-Stripe Settee & Pierced Side Chair on Cabriole Legs',
      'Scalloped Painted-Tole Tea Table with Bone-China Tea Service, Iced Sponge Cake & Gilt Cups',
      'Mantel Botanical Plate, Silver & Bronze Cabinet Portraits, Taper Candle & Miniature Rosebuds',
    ],
    controls: [
      { keys: 'Click / Tap Piece', action: 'Glide in to inspect any of the 18 miniature pieces with collector notes' },
      { keys: 'Take Apart Slider / E', action: 'Smoothly explode all 18 room pieces apart in 3D space' },
      { keys: 'Light Fire / F', action: 'Kindle volumetric fireplace flames, glowing ember bed & rising sparks' },
      { keys: 'Mood Button / M', action: 'Switch between Studio Day, Golden Tea & Candlelit Evening' },
      { keys: 'Drag / Scroll / R', action: '360° orbit, zoom, gentle turntable spin & Esc for whole room' },
    ],
    sketchCallouts: [],
    palette: {
      accentBar: '#7D3527',
      portalOuterRing: '#462018',
      portalSkyTop: '#F6F2E8',
      portalSkyBottom: '#E8C2B2',
      portalGround: '#93503D',
      portalHighlight: '#E39A86',
      inkAccent: '#7D3527',
    },
  },
]

// Display newest projects first on the showcase page
export const PROJECT_WORLDS: ProjectWorld[] = [...PROJECT_WORLDS_CHRONOLOGICAL].reverse()
