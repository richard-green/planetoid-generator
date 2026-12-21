# 022: Lava lakes and cracks on planetoid surfaces

- **Status:** in-progress
- **Created:** 2026-12-20

## Summary

Lava planets can't be made with a palette: albedo is multiplied by the sun, so lava goes black
on the night side and looks like flat orange paint on the day side. Lava needs its own light.

Bake a **lava heat mask** (0-1) alongside the colour and normal maps, and feed it to the surface
material as an **emissive map**:

- **Cracks:** a cellular network with glowing cores whose width varies regionally, from hairline
  to wide fissures.
- **Lakes:** lava pools in low terrain, with domain-warped shorelines and a regionally varying
  fill level, so there are both small pools and large seas.
- **Calderas:** volcano calderas fill with lava when volcanoes are enabled.

Shading:

- Map heat to colour with a blackbody-style ramp (dark red → orange → yellow-white).
- Darken the albedo to cooled basalt crust around the lava, so the lava stands out.
- Flatten the normals over lakes so they read as liquid.
- Emission isn't lit by the sun, so lava glows on the night side too.

No post-processing here; bloom is ticket 023.

## Acceptance criteria

- [x] New planetoid "Lava" section: enable, crack coverage, crack width, lake coverage, lake
      size, heat/brightness, crust darkening (UI + CLI flags + preset/JSON sanitising)
- [x] Lava mask baked on the GPU with the other planetoid textures, and only when lava is enabled
- [x] Surface material uses it as an emissive map; lava visibly glows on the night side
- [x] Crack widths and lake sizes vary across the surface
- [x] Lakes have a flattened normal and a darkened crust margin
- [ ] Lava is off by default, and existing presets render unchanged (off by default; with lava
      off every lava code path is skipped and the emissive is black, but other presets haven't
      been re-rendered)
- [x] At least one built-in preset uses lava
- [x] `npm run lint`, `npm run typecheck:node` and `npm run build` pass

## Related

- 023 (bloom post-processing, which gives the glow its halo)
- 020 (surface detail layers; cracks there are albedo/height only)

## Outcome

In progress (2026-12-20):

- `PlanetoidLava.ts`: lava GLSL. Two multi-scale domain-warped crack networks (wide fissures, plus a sparser fine
  network) with regionally varying width; domain-warped lakes with a regionally varying fill
  level, crust plates and hot shores; volcano calderas; an emission ramp through three
  user colours (cooling, hot, hottest), plus an edge-glow halo on the crust.
- `PlanetoidShaders.ts`: new bake mode 7 (emission). The height pass flattens lakes and cuts
  in cracks; the colour pass darkens crust around the lava. The surface material samples the
  emissive map with the spherical UVs.
- `PlanetoidGpuTextures.ts`: `LavaShape`, lava uniforms, `createPlanetoidLavaTexture`, and a
  'lava' precompile variant.
- `Planetoid.svelte`: bakes the lava texture only while lava is on; it's set as the
  `emissiveMap`, and `lavaIntensity` drives `emissiveIntensity`, so changing it doesn't
  re-bake. New "Lava emission map" view mode.
- Settings, CLI flags, UI section and the "Lava world" preset.
- Verified by headless Chromium renders (day, night, emission map, normal map). Lava glows on
  the night side.
- Not done: no roughness change over lakes (needs a roughness map); no animation.
