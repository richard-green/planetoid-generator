# 006: Non-star-convex asteroid shapes (SDF + marching cubes)

- **Status:** pending
- **Created:** 2026-12-07

## Summary

Radial displacement of an icosphere can only produce star-convex shapes: no overhangs,
caves, deep clefts, contact binaries or spinning-top rubble piles. Build a signed-distance
field (union/subtract of ellipsoids, planes, noise) meshed with marching cubes or surface
nets, reusing the 003 solid-texturing shader unchanged.

## Acceptance criteria

- [ ] SDF composition with seeded primitives
- [ ] Mesher (surface nets or marching cubes) at 128^3 or better within a few seconds
- [ ] Selectable as an alternative shape mode

## Related

- 002, 003

## Outcome

_To be filled in when completed._
