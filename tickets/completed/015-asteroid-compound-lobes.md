# 015: Compound asteroids (multiple fused lobes)

- **Status:** completed
- **Created:** 2026-12-13

## Summary

Every asteroid is currently a single convex-ish chunk. Let the shape be a smooth union of
several ellipsoidal lobes (contact binaries such as Itokawa, trilobes) while keeping the
radial/star-convex construction, so the cube-map bake (014) keeps working unchanged. Each lobe
is placed so the star centre lies inside it, which guarantees every direction from the centre
crosses the surface exactly once.

## Acceptance criteria

- [x] `lobeCount`, `lobeSeparation`, `lobeSizeRatio` and `neckSmoothing` settings, with CLI flags
- [x] `lobeCount` 1 reproduces the previous shapes exactly
- [x] Two lobes give a dumbbell/peanut shape with a visible waist; separation controls its depth
- [x] Fracture planes, lumps, craters and layering apply to the combined body

## Related

- 002, 006 (deep necks and overhangs need a non-radial shape), 014

## Outcome

Shape is now a smooth union (`smoothMax`) of 1-4 ellipsoid lobes in
`Asteroid/AsteroidGeometry.ts`. Each lobe's centre is offset so the star centre stays inside it,
so the radial construction and the cube-map bake are unchanged. New settings `lobeCount`
(default 2), `lobeSeparation`, `lobeSizeRatio`, `neckSmoothing` (flags `--lobe-count`,
`--lobe-separation`, `--lobe-size-ratio`, `--neck-smoothing`). Lobes use their own seeded random
stream, so `lobeCount` 1 reproduces the old shapes. For compound bodies, fracture planes are
placed by support distance (and cut less deeply) so they trim the ends instead of erasing the
waist. Deferred: deep necks / detached pieces (006).
