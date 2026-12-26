# Night Garden — Antique Beaded Silk Table Lamp

An interactive, photorealistic, 100% procedural Three.js studio study of an original antique-style table lamp: a six-lobed hand-dyed silk dome embroidered with irises and swallows, antique silver braids and openwork metallic lace, a 132-strand scalloped glass bead fringe, a verdigris bronze stem with a two-tier lotus knop, a bevelled green marble foot, and an interactive Verlet pull chain with an indigo silk tassel.

No external 3D models, textures, HDRIs, or audio files are used—every mesh, 2K/1K PBR texture map, environment reflection, and WebAudio sound is generated procedurally in TypeScript.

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

## Controls & Physical Interactions

- **Pull Chain Switch**: Grab and drag the indigo silk tassel downward past the detent threshold, click the tassel, or press **`L`** (or use the **Lamp On/Off** button). Plays a synthesized two-stage antique brass switch click; the tungsten filament warms up over ~150 ms and cools over ~250 ms.
- **Brush the Bead Fringe**: Sweep your mouse or finger across the scalloped glass bead fringe to push strands according to pointer speed, accompanied by quiet, rate-limited glass bead tinkles.
- **Orbit, Zoom & Pan**: Drag to orbit 360°, scroll/pinch to zoom closely into the silk weave and embroidery stitches, or use the smooth camera presets (**Whole Lamp**, **Fringe**, **Embroidery**, **Top View**). Camera clamping prevents going beneath the walnut tabletop (`y = 0`).
- **Dimmer & Warmth**: Adjust brightness (`0–100%`) and colour temperature (`2200–4000 K`), driving the incandescent bulb, shadow-casting point light, diffused silk fill light, silk emissive map, and restrained HDR bloom together.
- **Room Mode & Breeze**: Cross-fade between **Evening** and **Daylight** studio lighting and adjust the subtle room breeze driving the 132 pendulums and Verlet pull chain.
- **Exploded View**: Smoothly separates every component along the vertical axis with floating craft labels, then reassembles cleanly.
- **Quality, Save Image & Persistence**: Switch between **High** and **Low** quality (with automatic fallback on slow frames), export a crisp **PNG** snapshot, or reset all settings. Settings are persisted safely in `localStorage`.

## Lamp-Maker & Engineering Choices

- **Pinned Dependencies**: Built with Vite, TypeScript, and pinned `three@0.186.1` using `OrbitControls`, `RoomEnvironment`, `EffectComposer`, `RenderPass`, `UnrealBloomPass`, and `OutputPass`.
- **Backlit Silk Glow**: Avoids expensive transmission on the shade; instead composites a deterministic 2048 px emissive map (`silk colour × warp/weft weave × thickness × bulb-proximity falloff`) so bare apricot/plum/indigo silk glows warmly while the six interior wire ribs, dense iris/swallow satin stitches, and silver braids read darker against the light.
- **Openwork Lace & Trim**: Offset `+1.35 mm` outside the silk dome with an alpha-tested scrolling vine openwork map so light passes cleanly through the filigree holes without z-fighting.
- **Instanced Bead Fringe (~27 total draw calls)**: All 132 strands (threads, ~1,100 3 mm seed beads, 132 6 mm faceted beads, and 132 8×14 mm transmissive glass teardrops) are rendered in 4 `InstancedMesh` objects updated with zero per-frame heap allocations from a fixed `1/120 s` damped spherical pendulum simulation with lower-bead curvature lag and neighbour repulsion.
- **Tone Mapping & Exposure**: Uses `AgXToneMapping` with a high bloom threshold (`1.12`) so warm incandescent highlights and specular glass glints bloom naturally without desaturating the embroidered silk.
