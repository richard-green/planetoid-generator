# Planetoid Generator

![Planetoid Generator](public/hero.jpg)

Single-page app for generating planetoid and asteroid artwork directly in the browser.

The app is built with Svelte + Vite and renders with THRELTE/Three.js. It generates procedural results and lets you export different render outputs, including texture and normal map imagery.

## Live demo

https://rdgreen.dev/planetoids/

## What this project does

- Interactive browser UI for procedural planetoid generation
- Asteroid generator (`#/asteroids`): angular fractured or heavily cratered rock bodies, including
  fused multi-lobe contact binaries, with a hard sun and self-shadowing, textured with seamless 3D
  procedural detail (no UV maps)
- Asteroids rotate around their volume centre, assuming uniform density.
- Asteroid gravel adds patchy, randomly scattered angular fragments; amount, coverage, grain
  size, and settling are adjustable. Settling favours large crater bowls and flatter surfaces
  relative to the asteroid's centre; set it to zero for the original distribution. It is a
  shading effect, not displaced geometry.
- Tunable controls for color, geometry, craters, ridges, rifts, volcanoes, and material properties
- Crater rims use seeded spatial erosion for irregular edges without repeating lobes; age and sharpness control how worn they appear.
- Optional polar ice caps with coverage, seeded edge breakup, editable palette stops, and tint controls
- Patchy snow fringes beyond the ice boundary, with snow extent and coverage controls
- Multiple view modes for output workflows (including texture and normal views)
- Presets and seed-based generation for repeatable results
- The asteroid preset manager includes built-in examples and lets you save presets in your browser,
  apply or delete them, and export saved presets as JSON or CLI commands.
- Gas giant (with rings) and star generators alongside planetoids
- Solar system bodies have repeatable seeded axial tilts between 0 and 30 degrees.
  Auto-rotate spins the Sun and planets around their tilted axes without moving their orbits;
  disabling it pauses rotation, and enabling it resumes from the same orientation.
- **Animate orbits** independently moves planets around the Sun using Kepler-like periods:
  the innermost orbit takes 30 seconds, and periods grow with distance to the power of 1.5.
  Orbits run counter-clockwise when viewed from the north (+Y) pole.
  Orbit spacing changes the visual scale, not the periods. Orbital motion pauses during
  cinematic tours and resumes afterward; focusing a planet follows its moving orbit.
- Scriptable batch generation using Playwright, with CLI commands exportable from the UI

## Requirements

- Node.js 18+
- npm

## Install

```bash
npm install
```

## Run the app (dev)

```bash
npm run dev
```

- Open the app at:

- `http://127.0.0.1:5173/` (pages: `#/planetoids`, `#/asteroids`, `#/giants`, `#/stars`, `#/system`)

## Production build

```bash
npm run build
```

## Scripted auto-generation (Playwright)

Batch-generate planetoids, gas giants, and stars from the command line:

```bash
npm run auto-generate-planetoids -- --count 10 --seed 1
```

Any configuration you build in the UI can be exported as a ready-to-run command via
**Presets → Copy current as CLI command**. See [scripts/README.md](scripts/README.md) for all
options, camera controls, and examples.

## Example outputs

Generated examples from `public/examples`:

![Asteroid example](public/examples/generated-planetoid-20261004-132451.jpg)

![Mars example](public/examples/generated-planetoid-20261004-132412.jpg)

![Ice giant example](public/examples/generated-gas-giant-20261004-132929.jpg)

![White dwarf star example](public/examples/generated-star-20261004-122750.jpg)

![Gas giant example](public/examples/generated-gas-giant-20261004-132734.jpg)

![Toxic planet example](public/examples/generated-planetoid-20261004-132429.jpg)
