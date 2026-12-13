# 017: Replace circuit-trace cracks and add gravel granules

- **Status:** completed
- **Created:** 2026-12-13

## Summary

Surface cracks were zero-contours of two noise fields at constant width and depth, which read as
circuit-board traces. Rework them, and add an optional patchy gravel layer of many small
granules.

## Acceptance criteria

- [x] Cracks taper, vary in width/depth, are gated regionally and no longer form a constant-width network
- [x] `gravelAmount` (0 = off), `gravelCoverage` (patchiness) and `gravelSize` settings with CLI flags
- [x] Granules are individually shaded (own height and brightness) and fade out below texel size

## Related

- 003, 014

## Outcome

In `Asteroid/AsteroidShaders.ts` the second crack set was removed; the remaining one is gated by
a regional noise and its width/depth wander along its length. `astGravelField` places
non-overlapping rounded pebbles at two frequencies, masked by a noise patch field. New settings
`gravelAmount` (default 0.6), `gravelCoverage` (0.4), `gravelSize` (1), flags `--gravel-amount`,
`--gravel-coverage`, `--gravel-size`. Granules only resolve at high surface resolution or close
zoom (fade by texel size), and the high-amount look is deliberately pebbly rather than fine sand.
