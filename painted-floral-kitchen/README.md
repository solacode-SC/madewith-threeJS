# Painted Floral Kitchen — Interactive Three.js Scene

A photorealistic, 100% procedural interactive Three.js recreation of a shabby-chic hand-painted floral pastel kitchen featuring opening arched doors and full wooden drawers, an interactive antique brass tap with flowing/splashing/draining water, under-sink plumbing, instanced swaying plants, and full 3D item placement with persistence.

## Running Locally

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

## Controls & Interactions

- **Doors & Drawers**: Click any of the 7 arched doors or 5 wooden drawers to toggle open/closed with eased spring physics, magnetic catch, and synthesized WebAudio creaks/taps/runner rumbles. Drag directly to set any angle (`0–108°`) or drawer slide distance freely. Use **Open All / Close All** in the panel.
- **Tap & Running Water (`W`)**: Click or drag the antique brass lever on the right of the tap (or use the panel flow/temperature sliders) to run water. Click the **basin stopper** to fill the stone sink up to the overflow slot or unplug to drain with a swirl. Open the under-sink doors (`Doors C`) and click the red/blue **shut-off valves** to cut off hot or cold supply. Hot water adds gentle rising steam.
- **Move, Stack & Pour Items**: Click any pot, jug, plate, bowl, jar, utensil, cutting board, or carved tray to select it; drag to move across counter, open shelves, open drawers (items slide with the drawer), wooden tray (moving the tray carries items on it), sink basin, cabinet top, or plank floor. A green/red ghost previews valid/invalid drops. Place any jug, mug, bowl, or pot under the tap to fill it, then drag the filled vessel over any plant pot to water and darken its soil.
- **Extra Items, Bin & Undo/Redo**: Spawn extra plates, mugs, jars, ceramic lemons, potted grass, or wooden spoons from the panel, remove selected items with **Bin**, and use **Undo / Redo**.
- **Camera & Keyboard**: Orbit (`±60°`), zoom, pan, or glide to 6 views (**Photo**, **Sink**, **Upper**, **Under Sink**, **Drawers**, **Artwork**). Keyboard shortcuts: `Tab` cycles items, `Enter` opens/nudges, `Arrows` move selected item, `Q/E` rotate, `W` toggles water, `Escape` cancels.

## Engineering & Craft Choices

- **Exact Layout & Perspective Alignment**: Loads `src/data/layout.json` directly (metres, Y-up, floor `y = 0`, wall `z = 0`), projecting upper-cabinet measurements from the base-cabinet reference plane (`z = 0.55`) onto the upper-cabinet plane (`z = 0.30`) so the home camera (`(0, 1.25, 5.3)`, `FOV 24°`) aligns with the reference composition.
- **Bevelled Joinery & Hand-Painted Impasto Art**: Every panel, stile, rail, cornice moulding, and 5-sided drawer box is bevelled (`1.5–2.5 mm`). All 7 painted floral doors/drawers are rendered procedurally on canvas (`1024×2048` High / `512×1024` Low) over individually seeded distressed chalk-painted wood grain, exporting both sRGB colour and raised brushwork height/normal maps.
- **Hardware Corrections**: Adds matching turned antique-brass knobs to Upper Doors 2 and 4 and places two brass butt hinges cleanly on each door's real hinge pivot axis so nothing intersects while opening.
- **Zero External Assets**: All textures, geometry, botanical foliage (`InstancedMesh` with door-yielding fern fronds), and WebAudio acoustics are 100% procedural; state persists safely in `localStorage` inside `try/catch`.
