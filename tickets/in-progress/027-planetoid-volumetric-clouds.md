# 027: Experimental volumetric (raymarched) clouds

- **Status:** in-progress
- **Created:** 2026-12-22

## Summary

The baked cloud layer is a flat textured shell, so it lacks depth. Experiment with raymarching the
clouds as a thin volume around the planet, driven by the same baked cloud field, with an effort
setting that trades quality for speed: low for real-time preview, high for exports.

Branch: `planetoid-raymarched-clouds`.

## Acceptance criteria

- [x] Cloud weather map bake (mode 9): cover, thickness, lumpiness, cover x opacity
- [x] Raymarched shell between a cloud base and top radius, in the cloud mesh's local space so
      it keeps the cloud spin; rays stop at the planet and skip the gap under the cloud base
- [x] Density from the weather map with a height profile (thick decks tower) and 3D detail
      erosion of the margins; colour from the baked cloud colour map
- [x] Light march toward the sun, night falling with the ground's terminator, two-lobe phase function,
      powder term; lit to match the standard material under the scene's lights
- [x] Sunlight near the terminator takes the atmosphere palette's hue (e.g. red with Terran sky)
- [x] Settings: volumetric toggle (off by default), volume depth, density, preview effort and
      export effort; scene exports switch to the export effort
- [x] Volume UVs match the flat shell's SphereGeometry UVs (test)
- [x] Checked in the browser: compiles, looks right by day, at the terminator and at the limb;
      preview effort runs in real time
- [x] `npm run lint`, `npm test` and `npm run build` pass

## Related

- 019 (planetoid cloud model)
- `src/lib/components/Threlte/Planetoid/PlanetoidCloudVolume.ts`

## Outcome
