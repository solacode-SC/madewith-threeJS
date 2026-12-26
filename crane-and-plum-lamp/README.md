# Crane & Plum — Interactive Chinese Lamp Room

An interactive, 100% procedural Three.js web scene of an original Chinese table lamp (**Crane & Plum**) standing on a carved rosewood altar table inside a fully enclosed traditional study (`3.6 m × 3.6 m × 2.8 m`), complete with a working real-time bronze mirror, Chinese ink-wash artwork, a moonlit ice-crack lattice window, and a live European wall socket & Verlet power cord.

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Controls

- **Pull Switch (`L`)**: Click or pull down the brass ball chain & red Chinese knot tassel, use the panel button, or press `L`. Moving the pointer across the tassel gently brushes it with a subtle silk swish.
- **Wall Plug & Cord (`P`)**: Drag the ivory ceramic plug straight out of the polished brass wall socket (past a tactile pull resistance threshold) to unplug and drop or drape the 1.2 m braided red-and-gold cord. Bring it within 30 mm of the socket to align and snap it back in with a click, or toggle via the panel button / `P`.
- **Dimmer & Warmth**: Continuous `0–100%` brightness and `2200–4000 K` blackbody colour temperature with realistic tungsten warm-up (`~150 ms`) and cool-down (`~250 ms`).
- **Room Light**: Smoothly cross-fade between **Evening** (cool moonlight streaming through the left ice-crack lattice window) and **Daylight**.
- **Camera**: Orbit, zoom, and limited pan strictly clamped inside the enclosed room, plus 6 smooth presets: **Whole Room**, **Lamp**, **Shade Art**, **Socket**, **Mirror**, and **Ceiling**.
- **Save PNG / Reset**: Download a snapshot of the current view, reset all settings & plug state, or switch **High / Low** quality (with automatic fallback on slow frames). Settings persist in `localStorage`.

## Engineering & Craft Choices

- **Stack**: Vite, TypeScript, pinned `three@0.186.1` (`OrbitControls`, `Reflector`, `RoomEnvironment`, `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`), WebAudio procedural sound synthesis, and zero external models, textures, HDRIs, or fonts.
- **Lamp Proportions (metres, Y-up, floor `y = 0`, tabletop `y = 0.75`)**:
  - Carved rosewood stand with four cabriole feet (`0.00–0.05 m`, `r = 0.10 m`), smooth 168-segment `LatheGeometry` cobalt-underglaze porcelain double gourd (`0.05–0.37 m`, waist `0.245 m`, `r = 0.038 m`) with fine crackle, turned brass cap/socket/harp (`0.37–0.44 m`), incandescent bulb (`0.50 m`), gently incurved silk shade `r(t) = 0.185 - 0.060 t - 0.012 sin(π t)` (`0.42–0.66 m`) with inner wire frame, flat celadon silk braids, gold key-fret band, and carved jade *bi*-disc finial with indigo silk knot (`0.66–0.72 m`).
- **Silk Glow**: Uses `MeshPhysicalMaterial` (double-sided with sheen, no transmission) driven by a procedural 2048 px emissive map (`silk × weave × thickness map × bulb falloff`) so the embroidered red-crowned cranes, plum branch, key-fret trim, and inner wire ribs silhouette naturally against the warm incandescent core.
- **Enclosed Architecture & Artwork**: Every painting (Plum & Orchid scroll, Chrysanthemum & Bamboo scroll, wide *shan shui* right-wall landscape, and circling-cranes ceiling roundel) is painted procedurally on canvas using deterministic seeded PRNG, layered washes, dry-brush strokes, and silk/paper grain with **zero characters or seals**. The left wall includes a real geometric window cutout holding 3D rosewood ice-crack (*binglie*) muntins that cast geometric moonlight shadows onto the dark timber floor and cloud-scroll wool rug.
- **Live Mirror & Power Physics**: The `0.70 m` round bronze mirror uses Three.js `Reflector` (1024 px on High, 512 px half-resolution on Low) with an alpha-blended edge-ageing overlay and 3D carved cloud-scroll surround. The `1.2 m` cord runs a 64-segment fixed-timestep (`1/120 s`) Verlet solver with bending stiffness, tabletop/wall/floor/lamp collisions, and an in-place Bishop-frame dynamic tube geometry rebuild with zero per-frame heap allocations.
