# 018: Per-pixel gravel and removal of lattice "etching"

- **Status:** completed
- **Created:** 2026-12-13

## Summary

Gravel from 017 baked into the cube map, so granules were only a few texels across and read as
flat pancakes, and the size control pushed octaves below the texel limit instead of shrinking
them. Separately, value-noise octaves all shared one lattice orientation, which showed through as
regular maze-like etching that scaled with Detail Scale.

## Acceptance criteria

- [x] Gravel evaluated per pixel in the runtime shader with analytic sphere-cap slopes
- [x] `gravelSize` scales granule size independently of Detail Scale and the bake resolution
- [x] fBm and ridged octaves are rotated/offset so no lattice orientation shows through
- [x] Ridge creases are rounded instead of razor-thin veins

## Related

- 017, 014

## Outcome

Gravel moved out of the bake (`astPebbles` in `Asteroid/AsteroidShaders.ts`): one pebble per
jittered cell, winner by height, exact slope fed into the existing bump normal, per-pebble tone and
darker gaps, two octaves that fade by pixel footprint. `gravelSize` (larger = coarser) is now
independent of Detail Scale. `astFbm` / `astRidged` rotate and offset each octave, and the ridge
term uses `sqrt(n^2 + e)` with a slightly lower amplitude. This changes the fine surface detail
of every existing seed.
