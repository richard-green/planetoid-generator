# 009: Asteroid surface anti-aliasing and quality settings

- **Status:** completed
- **Created:** 2026-12-07

## Summary

User feedback: the surface detail looked very low resolution with heavy aliasing, and there was
no way to configure it. Cause: the first shader derived normals from screen-space derivatives
(2x2 pixel blocks), the preview canvas rendered at pixel ratio 1, and exports were rendered at
1200px with no supersampling.

## Acceptance criteria

- [x] Normals computed per pixel, without 2x2 derivative block artefacts
- [x] Preview pixel ratio configurable
- [x] Export size configurable
- [x] Export supersampling configurable (render at N x, average down)
- [x] Compare before/after renders of the same seed

## Related

- 003, 004

## Outcome

- [AsteroidShaders.ts](../../src/lib/components/Threlte/AsteroidShaders.ts): bump now uses three
  height taps (pixel plus one step along each tangent) with the step tied to the pixel
  footprint, converted to a view-space normal via `normalMatrix`. Crack width no longer uses
  `fwidth`.
- New settings (scene section, CLI flags `--preview-quality`, `--export-size`,
  `--export-supersampling`): preview pixel ratio 1-3 (default 2), export size 256-4096 (default
  1600), supersampling 1-4 (default 2).
- [downloadScenePng.ts](../../src/lib/utils/downloadScenePng.ts) gained an optional `supersample`
  argument (default 1, so other pages are unchanged); the factor is clamped to the GPU's max
  texture size.
- Verified on seed 4: block artefacts gone and fine detail crisp at 1600px.
- Note: the shared canvas is set back to pixel ratio 1 when leaving the page.
