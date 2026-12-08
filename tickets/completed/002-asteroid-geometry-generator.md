# 002: Asteroid geometry generator

- **Status:** completed
- **Created:** 2026-12-07

## Summary

Seeded CPU geometry generator that deforms a fully welded icosphere into an angular,
irregular asteroid: elongated/oblate base, fracture-plane facets (smooth-min of random
planes), low-frequency lobes, ridged rugged noise, strata corrugations and craters.

## Acceptance criteria

- [x] Pure TypeScript module, deterministic for a given seed and settings
- [x] Fully welded mesh (no UV seams) with smooth vertex normals
- [x] Centred on its bounding box; reports bounding radius and strata axis
- [x] Shape controls: elongation, flatness, facets, edge softness, lumpiness, ruggedness, layering, craters
- [x] Both reference looks (slab and cratered body) reachable from settings

## Related

- 001, 003, 004

## Outcome

Implemented in [AsteroidGeometry.ts](../../src/lib/components/Threlte/AsteroidGeometry.ts).
`createAsteroidGeometry` builds an `IcosahedronGeometry`, welds it with `mergeVertices`
(no UVs, so no seam duplicates and no weld-group workaround as on the planetoid page), then
displaces each vertex radially: random-axis ellipsoid, smooth-min with N random cutting planes
(the flat fracture faces), lumps, domain-warped ridged noise, bedding terraces and craters.
Output is centred and normalised to a radius of 2 so every seed frames identically. It also
returns the strata axis and a noise offset that the shader shares. Seeded improved-Perlin
noise is local to the module. Limitation: radial displacement is star-convex only (see 006).
