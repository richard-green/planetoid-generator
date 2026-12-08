# 012: Asteroid render-cost quick wins

- **Status:** pending
- **Created:** 2026-12-08

## Summary

Update after 014: baking the surface cut GPU time per frame from about 25 ms to under 1 ms and
made zoom cost flat, so the resolution budget below is probably no longer needed. Re-measure with
the stats panel (in Firefox as well) before building anything here; the shadow and mesh-detail
items may still be worth doing.

Cheap changes that cut per-frame GPU cost without touching the look of exports. From 011: pixel
count and mesh density multiply the cost of the heavy surface shader, and shadows add a lot on top.

## Acceptance criteria

- [ ] Preview resolution adapts to a budget of about 1 shaded megapixel (the "Shaded pixels" stat), so neither a large window nor zooming in can push the shader past it. The pixel ratio is scaled down automatically (clamped, say 0.5 to the quality setting) or from measured frame time. Measured on a GTX 980 in Firefox: 2070x2500 gave 18 fps, 1072x1072 gave 58 fps, full screen 6880x2880 gave 22 fps, and full screen zoomed in (10 MP shaded) gave 10 fps
- [ ] Resolution drops while orbiting, zooming, tumbling or dragging a slider and returns to full quality when idle
- [ ] The preview pixel ratio follows the browser's device pixel ratio by default, not a fixed 2
- [ ] Default mesh detail reduced (try 40-48) with silhouettes and fractures checked against the references
- [ ] Shadow map 2048 by default, and not re-rendered unless the sun, body or tumble angle changes
- [ ] Replace the deprecated PCFSoftShadowMap warning by choosing a supported shadow type
- [ ] Before/after stats pasted into the Outcome (same machine, same seed)

## Related

- 011 (measurements), 009, 013, 014

## Outcome

_To be filled in when completed._
