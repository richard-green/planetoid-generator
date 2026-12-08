# 001: Plan a realistic asteroid generator

- **Status:** completed
- **Created:** 2026-12-07

## Summary

We want to generate randomised, photo-realistic asteroid imagery like the two reference
images supplied by the user:

1. A dark, angular, fractured rock slab (spacecraft close-up): flat fracture faces, sharp
   edges, layered ledges, long thin cracks, boulders/pits, bright flecks, deep shadows.
2. Vesta-like body: rounded oblate shape, dense overlapping craters of many sizes with
   degraded rims, parallel equatorial grooves, subtle warm-grey tint.

This ticket records the research and the decision on approach, and defines the follow-up
tickets. It produces no code.

## Acceptance criteria

- [x] Compare candidate approaches for geometry and texture mapping
- [x] Decide what can be reused from the planetoid page
- [x] Break the work into small tickets

## Related

- 002 geometry, 003 surface shader, 004 page/CLI, 005 lighting and polish
- Pending follow-ups: 006 SDF / marching cubes, 007 texture-map export, 008 presets

## Outcome

### What the planetoid page does today

- `createIcosphere` ([geometry.ts](../../src/lib/utils/geometry.ts)) builds an icosphere with
  equirectangular UVs and merges vertices; UV seams leave duplicate vertices that need "weld
  groups" so normals stay smooth.
- `Planetoid.svelte` deforms it on the CPU: each vertex direction gets a radius from three
  sinusoidal lobes plus two cheap sine-product fractal noises. Detail is then added by baking
  colour/normal maps in a GPU pass (equirectangular) and sampling them in the material
  (`PlanetoidShaders.ts`).
- Result: smooth, blobby shapes. There are no planes/fractures, so it can't look angular, and
  equirectangular maps pinch at the poles and stretch on elongated bodies.

### Geometry approaches considered

| Approach                                                           | Verdict                                                                                                 |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Radial displacement of an icosphere (planetoid approach)           | **Use.** Simple, fast, LOD by subdivision, welded mesh. Limit: star-convex only (no overhangs/caves).   |
| Smooth-min of random cutting planes + ellipsoid as the radial base | **Use.** Gives the flat fracture faces and sharp edges of the slab reference while staying star-convex. |
| Ridged/warped fBm, strata terraces, craters on top                 | **Use.** Rugged medium-scale relief, bedding ledges (reference 1), grooves/craters (reference 2).       |
| SDF + marching cubes / surface nets                                | Defer (ticket 006). Needed for overhangs, caves, contact binaries.                                      |
| Ray-marched SDF in a fragment shader                               | Reject: no mesh, no shadow-map integration, slow at export size.                                        |
| Tessellation / displacement textures                               | Reject: unavailable in WebGL. Use a dense mesh plus shader bump instead.                                |
| Real shape models (spherical harmonics, Bennu/Ryugu)               | Inspiration only; can't ship data and not randomisable.                                                 |

### Texture mapping approaches considered

| Approach                                        | Verdict                                                                                                                                                                                     |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Equirectangular UV maps (planetoid approach)    | Reject: pole pinching, seams, stretching on elongated rocks.                                                                                                                                |
| Cube-sphere / octahedral UVs, xatlas atlas      | Defer to ticket 007 (needed only for map export).                                                                                                                                           |
| Triplanar sampling of image textures            | Reject: no rock photo textures to ship, blending artefacts.                                                                                                                                 |
| **3D solid procedural texturing in the shader** | **Use.** Position-based, seamless, resolution independent at any zoom, no stretching. Analytic noise derivatives give bump normals from one field evaluation; the same field drives albedo. |

### Decisions

- Geometry in a CPU generator (`AsteroidGeometry.ts`), shading in `onBeforeCompile` on
  `MeshStandardMaterial` (keeps Three's PBR lighting and shadows).
- Single hard directional light, near-black fill, shadow map fitted to the body for the
  self-shadowing both references rely on.
- Reuse: settings schema pattern, page layout/controls, automation hooks, Playwright batch
  scripts, scene/camera/export helpers.
- Two looks must be reachable from the same settings: fractured slab (facets, cracks, strata)
  and cratered body (round shape, dense craters, grooves).

### Follow-up tickets

002 geometry, 003 surface shader, 004 page/CLI, 005 lighting and polish (this round);
006 SDF shapes, 007 texture-map export, 008 presets (pending).
