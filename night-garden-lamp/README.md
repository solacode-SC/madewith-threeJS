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

- **Pull Chain Switch**: Grab and drag the indigo silk tassel downward past the detent threshold, click the tassel, or press **`L`** (or use the **On/Off** button). Plays a synthesized two-stage antique brass switch click; the tungsten filament warms up over ~150 ms and cools over ~250 ms.
- **Wall Socket & Ceramic Plug**: Grab and drag the ivory ceramic two-pin European plug out of the recessed aged-brass wall socket (with a tactile breakaway resistance threshold) and release it to settle on the walnut table or hang over the edge; bring it within 30 mm of the socket to align and slide it back in with a firm click. You can also press **`P`** or click **Unplug / Plug in** in the panel. The lamp requires mains power (`plugged in AND switched on`) to light, and remembers plug state across visits.
- **Brush the Bead Fringe**: Sweep your mouse or finger across the scalloped glass bead fringe to push strands according to pointer speed, accompanied by quiet, rate-limited glass bead tinkles.
- **Orbit, Zoom & Pan**: Drag to orbit 360°, scroll/pinch to zoom closely into the silk weave, embroidery stitches, ceramic plug, and Persian wall carving, or use the smooth camera presets (**Whole Lamp**, **Fringe**, **Embroidery**, **Top View**, **Wall Socket**). Camera clamping prevents going beneath the walnut tabletop (`y = 0`) or behind the wall (`z = -0.35 m`).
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
- **Verlet Power Cord & European Wall Socket**: A 64-segment (`1.10 m`) deep-indigo & antique-gold braided cloth Verlet cable runs from the rear foot grommet to the ceramic 2-pin European plug (`19 mm` brass pins + rubber strain relief) and aged-brass recessed wall socket (`x = +0.42 m`, `y = 0.14 m`, `z = -0.35 m`). The tube buffer is rebuilt in-place every frame via a parallel-transport frame with zero per-frame allocations and full collisions against the tabletop, table edges, wall, foot, and stem.
- **Safavid-Era Iranian Architectural Wall**: Procedural 2048 px (High) / 1024 px (Low) ornament with zero lettering: lower glazed Haft-Rang tile dado (`y ≤ 0.28 m`) built from 120 individually micro-tilted instanced tiles over recessed grout using mathematical polygons-in-contact 8-point girih stars and subtle craquelure cracks; recessed `0.70 m` pointed Persian arch niche (apex `y = 0.95 m`) framing a Shamseh sunburst medallion at `y = 0.78 m`; carved ivory `gach-bori` eslimi arabesques, Khataei scrolls with Shah Abbasi blossoms in the spandrels, vertical interlaced girih side panels, and a real 3D three-tier corbelled muqarnas cornice.
