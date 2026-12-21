# 024: Liquid lakes in terrain basins (water, ammonia, acid, methane)

- **Status:** in-progress
- **Created:** 2026-12-20

## Summary

Add lakes of reflective liquid to planetoids. Unlike lava (022), which places lakes with its
own noise, liquid fills the terrain's low ground: craters, rifts and low-lying plains below a
lake level. A liquid looks like liquid because it is glossy, so the lakes get a baked roughness
mask (a sharp sun glint by day, dark otherwise), not emission.

- Basin mask from the broad terrain height (low-frequency bumps, ridges and rifts, craters,
  volcanoes), shared by the height, colour and roughness passes so they line up exactly.
- Height pass: the lake surface is flat at the lake level, so the normal map is smooth there.
- Colour pass: colour by depth from a liquid palette (shallow at the shore, deep in the
  middle), and a darker wet band along the shore.
- New bake mode for the liquid mask; the surface material samples it as its roughness map with
  the spherical UVs, mixing the land roughness toward the liquid roughness.
- Ice caps freeze lakes: where ice covers, the lake is ice, not liquid.
- Liquid palettes: water, ammonia, acid, methane.

## Acceptance criteria

- [x] "Lakes" UI section with an enable toggle, liquid palette, tint, lake coverage, lake
      size, depth falloff, surface roughness and wet shore
- [x] Lakes fill craters, rifts and low ground, and grow with lake coverage; lake size sets how
      large and how merged they are
- [x] Lakes are flat in the normal map and show a specular sun glint
- [x] Shallow-to-deep colour gradient and wet shore darkening
- [ ] Ice caps cover lakes near the poles
- [x] Off by default; with lakes off, nothing new is baked or sampled
- [x] `npm run lint`, `npm run typecheck:node` and `npm run build` pass

## Related

- 022 (lava surface): the same section, bake-mode and spherical-sampling patterns.

## Outcome

In progress (2026-12-20):

- `PlanetoidShaders.ts`: `broadTerrainHeight` (now also used by the height pass) and
  `terrainRemappedPos`; a lake level that varies regionally (a slow water table), so lakes
  gather in some regions; flat lake surface in the height pass; depth colour and wet shore in
  the colour pass; bake mode 8 (lake mask, frozen under ice).
  `configureLiquidSurfaceSampling` mixes the material roughness toward `uLiquidRoughness`
  where the mask is set, so roughness changes need no re-bake.
- `LiquidPalettes.ts`: water, ammonia, acid, methane.
- `PlanetoidGpuTextures.ts`: `LiquidShape`, liquid uniforms and palette, `createPlanetoidLiquidTexture`,
  'liquid' precompile variant. The mask is baked in the normal-map effect from the same options.
- Fixed a pre-existing bug: Threlte treats `on*` function props as event listeners, so
  `onBeforeCompile={...}` on the surface and dust-cloud materials never ran. They are now set in
  `oncreate`. This turns on the spherical-UV sampling and night-side light fade those hooks always
  meant to apply, so existing planetoids may render slightly differently.
- Lake coverage sets the water table (0 is no lakes). Lake size scales the regional water
  table and, for larger lakes, weighs the fine terrain bumps less, so outlines are broad rather
  than speckled. Coverage at a given value still reads as somewhat less area at large sizes.
- Shores: the bank slopes down to the lake on the land side only, so the water is flat. In the
  material, water uses the mesh normal (not the filtered normal map), metalness 0, and a hard
  switch to the liquid roughness on the mask's half-way contour: any blend passes through
  medium roughness, which lights every shoreline near the glint as a bright rim. The mask
  texture holds water extent in red and gloss in green.
- Not yet verified: lakes freezing under the ice caps (coded, not checked in a render).
