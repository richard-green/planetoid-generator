# 005: Asteroid lighting, shadows and render polish

- **Status:** completed
- **Created:** 2026-12-07

## Summary

Make renders look like spacecraft photography: single hard sun, near-black fill,
self-shadowing from a fitted shadow map, black background, tone mapping tuned for
greyscale rock. Review screenshots against the reference images and tune defaults.

## Acceptance criteria

- [x] Shadow map fitted to the asteroid's bounding radius, no visible acne
- [x] Opaque black background in exported PNGs
- [x] Default settings look comparable to the references
- [ ] Batch of random seeds reviewed for variety and failures (only seeds 1-9 reviewed)

## Related

- 002, 003, 004

## Outcome

One hard directional sun (default elevation 25, ascension -50) with a near-black ambient fill,
a 4096 shadow map whose frustum is fitted to the body (geometry is normalised to radius 2, so the
fit is constant), and a black scene background so exports are opaque. Tuned against the two
reference images using seeds 1-9: exposure 0.5, normalised body size, camera distance 6.2,
facets/elongation defaults for the slab look. A Vesta-like look is reachable with e.g.
`--elongation 0.1 --facet-count 3 --edge-softness 0.8 --crater-density 2.5 --crater-size 0.25
--micro-crater-amount 0.7 --crack-amount 0.1`. Known gaps: shadowed areas are pure black (no
bounce light), only a small sample of seeds has been reviewed, and presets for these looks are
ticket 008.
