# 003: Asteroid surface shader (solid texturing)

- **Status:** completed
- **Created:** 2026-12-07

## Summary

Seamless object-space (3D) procedural surface detail applied on top of Three's standard
lighting via `onBeforeCompile`: analytic-derivative bump from multi-octave rock noise,
ridged creases, bedding ledges, cracks, boulders and multi-scale craters, plus albedo
variation, cavity darkening and bright flecks. No UVs, so no seams, pole pinching or stretching.

## Acceptance criteria

- [x] Bump derived from the noise field with one height evaluation per tap
- [x] Albedo derived from the same field so colour and relief agree
- [x] Cracks, boulders/pits, craters, strata and flecks each controllable
- [x] Shader compiles quickly in ANGLE/D3D (no giant unrolled loops)

## Related

- 001, 002, 004

## Outcome

Implemented in [AsteroidShaders.ts](../../src/lib/components/Threlte/AsteroidShaders.ts) as an
`onBeforeCompile` patch on `MeshStandardMaterial`, so Three's PBR lighting and shadows are kept.
Surface detail is a 3D height field in object space (domain-warped fBm, ridged noise, bedding
ledges, two crack nets from noise zero-crossings, four scales of jittered-cell craters with rims,
boulders and pits), so there are no UVs, seams or pole pinching. Albedo comes from the same
field (cavity darkening, crack darkening, rim brightening, mottling, smooth bright patches,
sparse flecks). Normals use per-pixel finite differences with the step tied to pixel footprint
and octaves faded out below ~2px; the three taps run in a loop bounded by a uniform so ANGLE
keeps one copy of the function. A first version used dFdx/dFdy bumps and showed 2x2 block
aliasing; that was replaced (see 009). A tone curve replaces Three's tone mapping.
