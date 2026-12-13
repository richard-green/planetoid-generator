# 016: Richer asteroid colour (palettes, weathering, regional hue)

- **Status:** completed
- **Created:** 2026-12-13

## Summary

Asteroids were a single grey tint modulated only in brightness. Real bodies (e.g. Gaspra in
enhanced colour) show warm regional patches, bluish fresh material on slopes and crater rims, and
subtle global hue shifts. Add three independently adjustable colour mechanisms, all evaluated in
the runtime shader so changing them never triggers a re-bake:

1. Named palettes (base / regional accent / fresh colours plus an albedo scale)
2. Slope- and rim-driven "fresh material" colour from the baked height gradient
3. Low-frequency regional hue patches

## Acceptance criteria

- [x] `colorPalette` setting with several asteroid taxonomy palettes and a `neutral` (no hue) one
- [x] `weathering`: 0 turns slope/rim colouring off, above 1 exaggerates it
- [x] `hueVariation` (+ `hueScale`): 0 turns regional patches off, above 1 exaggerates them
- [x] `colorEnhancement`: scales the whole palette's departure from grey (0 = greyscale)
- [x] Controls in the Texture > Color section; CLI flags for every setting

## Related

- 003, 014

## Outcome

Colour is now computed in the runtime shader (`Asteroid/AsteroidShaders.ts`), so none of it
re-bakes. Palettes live in `Asteroid/AsteroidPalettes.ts` (neutral, S/C/M/V/D-type, comet ice,
enhanced false colour). New settings: `colorPalette`, `colorEnhancement`, `weathering`,
`hueVariation`, `hueScale` (flags `--color-palette`, `--color-enhancement`, `--weathering`,
`--hue-variation`, `--hue-scale`). `tint` now multiplies the palette and defaults to white.
Fresh material uses the baked height-gradient magnitude, so it only reflects surface detail, not
large mesh-level craters. Deferred: ejecta rays and bedding-layer colour banding, which need
extra baked data.
