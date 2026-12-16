# 020: Blend asteroid-style surface detail into planetoid surfaces

- **Status:** in-progress
- **Created:** 2026-12-16

## Summary

The asteroid generator produces much richer surface detail than the planetoid page: warped
rugged terrain with rounded creases, strata ledges, tapering regional cracks, multi-scale
micro-craters with raised rims, boulders and pits, per-pixel gravel, and albedo that follows the
relief (dark cavities, bright fresh rims and flecks). The planetoid surface is a single bump
noise stack plus discrete features.

Port these into the planetoid texture pipeline as a **composable set of weighted detail layers**
that feed both the normal map (height) and the colour map (albedo), so a body can mix e.g.
fractured rock with gravel fields and fresh micro-craters. The GLSL building blocks are shared
with the asteroid shader rather than duplicated.

Layers: `rugged`, `strata`, `cracks`, `craterlets`, `boulders`, `gravel` (weight 0-1 each), plus
detail scale, relief strength, albedo influence and strata frequency.

## Acceptance criteria

- [x] Shared GLSL module used by both the asteroid and planetoid shaders; asteroid output unchanged
      (loops are unchanged for the asteroid: `AST_ONE` defaults to the constant 1 — not re-rendered)
- [x] New planetoid section "Surface detail" with layer weights, scale, strength, albedo
      influence and strata frequency (UI + CLI flags + preset/JSON sanitising)
- [x] Detail affects the normal map and the colour map, and respects snow/ice smoothing
- [x] Default layer mix renders as intended (verified by render: micro-craters with rims, cracks,
      boulders and relief-following albedo versus the smooth baseline)
- [ ] Each layer verified in isolation, and the asteroid page re-checked after the shared-GLSL
      refactor (not rendered yet)
- [x] At least one built-in preset uses the new detail layers ("Weathered rock")
- [x] `npm run lint`, `npm run typecheck:node`, `npm run typecheck:app` and `npm run build` pass

## Related

- 003, 016, 017, 018 (asteroid surface work this draws on)
- 019 (planetoid cloud model) was built on a separate branch

## Outcome

Implemented. The default mix was verified by render (planetoid, 1024 textures, Chromium); the
detail compiled and ran with `AST_ONE` as the `uOne` uniform. Shared noise/fbm/ridged/cell-field/pebble GLSL moved to
`SurfaceDetail/SurfaceDetailGlsl.ts` (asteroid shader now imports it; loop bounds go through
`AST_ONE`, which the planetoid program defines as the `uOne` uniform so ANGLE does not unroll the
detail noise). `Planetoid/PlanetoidSurfaceDetail.ts` adds `surfaceDetailSample`, six weighted
layers (rugged, strata, cracks, craterlets, boulders, gravel) returning a height and an albedo
modifier. Height feeds `sampleSurfaceDisplacement` (normal map), scaled by 1/texel so slope is
resolution-independent, and is smoothed by snow; albedo multiplies the final colour before ice caps.
New settings `enableSurfaceDetail`, `surfaceDetailWeights`, `surfaceDetailScale`,
`surfaceDetailStrength`, `surfaceDetailAlbedo`, `surfaceDetailStrata` (flags
`--surface-detail-*`), a "Surface detail" panel, and a "Weathered rock" preset.

Night-side fix: the planetoid material now fades direct sunlight by the geometric normal
(`smoothstep(-0.03, 0.06, dot(nonPerturbedNormal, lightDir))`, shared as `fadeNightSideLight` in
`PlanetoidShaders.ts`), so bump-tilted relief beyond the terminator is no longer lit. This applies to
all normal-mapped detail on the surface, including the original craters, and to the cloud shell via
`configureNightSideLighting`. The window is deliberately narrow so the natural terminator falloff is
unchanged. Ice caps also settle on the broad terrain level (`iceBase = bumpBase * 0.55`) instead of a
fixed level near zero, and are lifted to the terrain level at the margin
(`iceHeight += max(terrainHeight - iceHeight, 0) * mix(1, 0.35, iceMargin.x)`) so they never sit in a
pan; the margin width floor was raised (0.12 -> 0.4) to avoid razor-thin steep lips. The thin bright
lines seen at ice edges deep on the night side were NOT explained: the fade is confirmed present in
the compiled shader strings and craters on the night side stay dark, there is no environment light
or post-processing, so the sun cannot be lighting them. If they persist, isolate with the Dust clouds
and Atmosphere toggles. None of this has been verified by render yet.

Strata rework (user feedback: sharply banded stripes): beds now follow a folded bedding plane, with
smoothly varying per-bed resistance (ledge vs recess) and tone, thin laminae, and regolith patches
(`exposure`) that mute the layer so it reads as outcrops, not a global pattern. Not rendered yet.

Per-layer controls and more asteroid features (user request): two colour-only layers ported from the
asteroid generator, `flecks` (bright mineral flecks) and `mottling` (broad regional lightening),
bring the layers to eight. Every layer also has a `surfaceDetailSizes` entry (0.25-4, `--surface-detail-sizes
rugged=2,...`): its domain is divided by the size and its height multiplied by it, so a larger layer
keeps the same slopes. The "Surface detail" section keeps the weight sliders as the mix overview; a new
"Surface detail layers" fieldset has one collapsible group per layer holding its Size input (Strata
also holds bed frequency). Old saved presets load unchanged: missing new layers are weight 0 and size 1.
Not rendered yet.

Craterlet rework (user feedback: too circular, mounded rims, centres too strong): the layer now uses its own
`surfCraterField` in `PlanetoidSurfaceDetail.ts` instead of the asteroid's parabolic bowl plus gaussian ring.
Outlines are stretched along a random axis and warped by direction noise; the profile follows the original
planetoid craters (gentle outward rise to a low crest, steep drop to a flat floor, age-dependent depth and
softness). Craterlet relief is shaded separately from the shared cavity term with a much gentler clamp
(-0.08 / +0.05) and smaller rim and floor albedo, so the global Detail colour setting is unchanged for the
other layers. Not rendered yet.

Boulder layer fix (user report: some boulders rendered as craters): the layer still carried the
asteroid's bowl-shaped "pits" (an `astCellField` call with `isCrater` set). They are removed and replaced
by a third, smaller scale of boulder domes, so Boulders contains only domes. Not rendered yet.

Arrakis desert preset (user request): two new layers, `dunes` and `wisps` (Sand wisps), and a `dune`
palette. Dunes use a seeded wind axis (two axes blended by region) with meandering crest lines, a gentle
windward slope and steep lee face per crest, per-crest heights, a finer second dune set and wind ripples
on top; sandMask thins the sand into bare dark ridged rock. Sand wisps are colour-only streaks stretched
along the wind. New built-in preset "Arrakis (desert)". Iterated through eight renders (1024 textures,
one browser at a time): dunes initially read as contour lines (too dense and regular), then were
re-scaled, given meander, regional strength and bare-rock gaps. Renders deleted afterwards.

Context loss at 4096 textures (reported 2026-12-16): `context-lost` x3 then "Error creating WebGL
context" with surface detail, ice caps, clouds and atmosphere on. Cause is a single full-screen draw
of an 8192x4096 texture running past the OS GPU watchdog (~2 s on Windows). `renderTexture` in
`PlanetoidGpuTextures.ts` now renders in bands of at most 2^20 pixels (scissored), reading back one
pixel after each so every GPU submission is short. 1024 textures are two bands, 4096 are 32. An
earlier `configureNightSideLighting is not defined` boundary error was hot reload catching an edit
mid-way and cleared on reload.

Still to do: render each layer alone, the "Weathered rock" preset and the asteroid page (one browser
at a time; the user's machine cannot run two), tune `surfaceDetailStrength` and the default
weights if needed, and measure compile time. Gravel only resolves at 2048+ textures.
