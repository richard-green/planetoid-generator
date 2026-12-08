# 014: Bake the asteroid surface into cube maps

- **Status:** in-progress
- **Created:** 2026-12-08

## Summary

The biggest cost (011) is evaluating the full procedural height field three times per pixel every
frame, for a surface that does not change while the user orbits or tumbles. Evaluate it once per
settings change instead: render the height and albedo fields into cube maps (6 faces, for
example 1024-2048 px) in a GPU pass, then shade with a couple of cheap texture reads. Expected
per-frame cost drops towards the 2-3 ms "minimal shading" floor measured in 011.

Cube maps avoid the pole pinching and stretching of the planetoid page's equirectangular maps
and cover any shape, and the baked data also unlocks ticket 007 (colour and normal map export).

## Acceptance criteria

- [x] Bake pass renders the tangential height gradient and albedo for each cube face from the existing GLSL field, reusing the shared shader code
- [x] Runtime material samples the cube map by direction from the body's star centre, using hardware seamless cube filtering with mipmaps
- [x] Bake only re-runs when surface or shape settings change, at 512 px straight away and at full resolution after 350 ms of no changes
- [x] Orbiting and tumbling stay near the minimal-shading cost from 011 at the same canvas size (0.8 ms GPU against 24.7 ms)
- [x] Export at 1600 px with supersampling looks the same as before (compared seed 4, no visible seams or texel stretching)
- [x] Texture memory is shown in the stats panel
- [ ] First-frame shader compile well under 1 s in Firefox (measured 5.2 s on a GTX 980, 255 ms in Chromium). Chromium now shows 11-15 ms for the first frame; the heavy bake shader is compiled with `compileAsync`. Needs the user to confirm in Firefox
- [x] Before/after stats in the Outcome

## Alternatives to compare if baking is rejected

- One height tap plus analytic noise derivatives instead of three taps
- Replace the hash-based value noise with a tiled 3D noise texture lookup (one fetch instead of 8 hashes per octave)
- Cut octaves and cell-field scales that fall below the pixel footprint with early exits

## Related

- 011, 003, 007, 012

## Outcome

### What changed

- [AsteroidShaders.ts](../../src/lib/components/Threlte/AsteroidShaders.ts) is split in two. The
  heavy procedural field (noise, cracks, ledges, craters, boulders) now lives only in a bake
  shader. The per-frame shader is a small patch on `MeshStandardMaterial` that does one cube-map
  lookup, perturbs the normal with the baked gradient and applies tint, brightness, contrast and
  exposure. Bump strength, tint, brightness, contrast, exposure and roughness stay live with no
  re-bake.
- New [AsteroidBake.ts](../../src/lib/components/Threlte/AsteroidBake.ts): `AsteroidSurfaceBaker`
  renders the mesh from inside, from its star centre, into a half-float cube render target with
  mipmaps (`CubeCamera`). RGB stores the object-space tangential height gradient, A the albedo.
  The star centre (new `starCentre` in the geometry result) is the origin of the radial
  displacement, so every direction from it crosses the surface exactly once, which makes the
  direction a unique surface key. Storing a world-space gradient vector instead of tangent-frame
  components avoids frame discontinuities at the cube filtering seams.
- [AsteroidScene.svelte](../../src/lib/components/Threlte/AsteroidScene.svelte): the bake runs at
  512 px immediately on any bake-relevant change, then at the chosen resolution after 350 ms
  without further changes. The mesh stays hidden until the first bake. Export awaits the full
  bake. The bake program is compiled with `compileAsync` (non-blocking where the browser has
  `KHR_parallel_shader_compile`).
- New setting `surfaceResolution` (`--surface-resolution`, 256-2048, default 1536 px per cube
  face, about 144 MB of half-float texture with mips). The stats panel shows the bake resolution,
  time and memory.

### Before and after (user's PC, Chromium, 1400x900 window, tumble on, GTX 970)

| Case                                                         |                           Before |              After |
| ------------------------------------------------------------ | -------------------------------: | -----------------: |
| GPU ms per frame, default view (3 MP canvas, 1.06 MP shaded) |                             24.7 |            **0.8** |
| GPU ms per frame, zoomed to maximum (3.05 MP shaded)         | n/a (126 ms at 10 MP in Firefox) |            **0.9** |
| Frame rate                                                   |                           40 fps | 59 fps (vsync cap) |
| First-frame CPU render (shader compile)                      |                           255 ms |           11-15 ms |

A render of seed 4 at 1600 px with 2x supersampling is visually indistinguishable from the
per-pixel version. Zoom cost is now flat, so the pixel budget and resolution drop proposed in 012
should be re-evaluated before being built.

### Caveats and follow-ups

- The bake time shown in the panel is unreliable on Chromium (`gl.finish()` does not block, it
  reads about 1-2 ms); the real cost is paid on the GPU after the call. Needs a Firefox
  measurement, and a slider drag followed by the full re-bake should be checked for a hitch there.
- Texel density on the cube is lower at the tips of elongated bodies, which are farther from the
  star centre. 1536 px looked fine for seed 4; raise `--surface-resolution` if stretching shows.
- A shape change still rebuilds the geometry on the main thread (ticket 013).
- 144 MB of texture memory is substantial; 1024 px would use about 64 MB.
- Not yet verified: the first-frame compile and hitch behaviour in Firefox (open criterion).
