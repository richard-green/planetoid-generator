# 019: Replace planetoid dust-cloud algorithm with a layered atmospheric cloud model

- **Status:** completed
- **Created:** 2026-12-16

## Summary

The existing dust clouds blend five generic noise styles (wisps, Worley cells, cumulonimbus,
storm, storm + Worley) into one field. They do not read as weather: there are no distinct cloud
decks, no latitude-organised circulation, and storms are blobs rather than rotating systems.

Replace the algorithm wholesale with a layered model based on how real atmospheres are
structured, while keeping it configurable:

- **Circulation bands** – coverage is modulated by latitude (ITCZ belt, dry subtropics, mid-latitude
  storm tracks, polar caps) and the flow is sheared zonally, so clouds line up along latitudes.
- **Cumulus layer** – Perlin-Worley billows (Schneider remap), broken into cells, strongest in the
  convective belts.
- **Stratus layer** – wide, low-contrast sheets with frontal bands stretched along the flow.
- **Cirrus layer** – thin, anisotropic streaks aligned with the flow, at very low density.
- **Cyclones** – seeded spiral systems with a clear eye, spiral arms, and hemisphere-dependent
  rotation direction (Coriolis), embedded in the other layers.

## Acceptance criteria

- [x] Old style weights (`wisps`, `worley`, `cumulonimbus`, `storm`, `stormWorley`) are replaced by
      layer weights (`cumulus`, `stratus`, `cirrus`, `cyclones`) with legacy preset/CLI migration
- [x] New settings: banding, cyclone count, cyclone size (UI + CLI flags), existing frequency,
      swirliness, Coriolis, coverage and opacity keep working
- [x] Layers shade each other (high deck shadows lower decks) so structure reads in the colour map
- [x] Built-in presets updated to the new weights
- [x] `npm run lint`, `npm run typecheck:node` and `npm run build` pass

## Related

- Branch: `feature/planetoid-cloud-model`
- 020 (planetoid surface blend) is developed independently on its own branch

## Outcome

`dustCloudSample` in `Planetoid/PlanetoidShaders.ts` was rewritten. Pipeline: turbulent
advection -> latitude from a circulation model (`cloudCirculation`: wet equator, dry subtropics,
cloudy storm tracks, hazy poles) -> zonal jet shear (rotation about the polar axis, so the map
stays seamless) -> up to 8 seeded cyclones that wind the flow into log-spirals (handedness flips
by hemisphere) and add their own density with arms, eyewall ring and clear eye -> independent
decks stacked low to high: cumulus (Perlin-Worley billows with eroded rims), stratus (stretched
sheets + frontal bands), cyclones, cirrus (anisotropic ridged filaments). Cirrus darkens the decks
beneath it as a shadow stand-in. The output is now `x` = palette value, `y` = smooth thickness
(used for the normal-map height), `z` = alpha, `w` = coverage.

Settings: `dustCloudWeights` now holds the four layer strengths (legacy style names in saved
presets, `dustCloudStyle` and `--dust-cloud-weights` are migrated by `migrateLegacyDustCloudWeights`);
new `dustCloudBanding`, `dustCloudStormCount`, `dustCloudStormSize` with `--dust-cloud-banding`,
`--dust-cloud-storm-count`, `--dust-cloud-storm-size`. `PlanetoidGpuTextures.ts` and
`Planetoid.svelte` now pass one `DustCloudShape` object instead of repeating each field. Built-in
Mars, Mars Winter, Io, Iceworld and Noxious presets got layer weights matching their character.

Also: `vite.config.ts` ignores `public/generated` in the dev watcher; the auto-generate scripts
write there while the server runs and Vite crashed with EBUSY on Windows.

Verified by rendering textures and 3D scenes through the auto-generate scripts (each layer in
isolation, the full mix over several seeds, and a lit 3D view) and by screenshotting the UI.
Deferred: cirrus shadow is same-texel darkening, not a parallax shadow; no per-layer altitude.
