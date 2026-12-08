# 013: Asteroid geometry rebuild without UI stalls

- **Status:** pending
- **Created:** 2026-12-08

## Summary

Geometry is rebuilt synchronously on the main thread (480 ms at detail 72, 984 ms at 110) on every
shape slider keystroke and seed change. About 80 % of that is rebuilding the same base icosphere
(three.js `IcosahedronGeometry` plus `mergeVertices`). This causes the lag spikes.

## Acceptance criteria

- [ ] Base indexed icosphere cached per mesh detail, or built with a dedicated typed-array subdivision instead of `IcosahedronGeometry` + `mergeVertices`
- [ ] A seed or shape change only re-displaces cached vertices (target under 100 ms at detail 72)
- [ ] Slider typing debounced, or a low-detail preview used while dragging and the full mesh built afterwards
- [ ] Optional: displacement moved to a Web Worker so the page never blocks
- [ ] Output identical to the current generator for the same seed (check with a few renders)
- [ ] Before/after build times from the stats panel in the Outcome

## Related

- 011 (profile), 002, 012

## Outcome

_To be filled in when completed._
