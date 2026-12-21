# 023: HDR bloom post-processing for emissive surfaces

- **Status:** in-progress
- **Created:** 2026-12-20

## Summary

Emissive lava (022) gives bright pixels but no glow halo. Add a bloom pass to the shared canvas,
so light from emissive surfaces bleeds past their edges.

- Render to a HalfFloat target so values above 1 survive into the bloom pass.
- Use threshold or selective bloom, so only emissive surfaces bloom (emissive intensity > 1)
  and lit terrain, stars' backgrounds and UI previews don't.
- Expose bloom strength, radius and threshold as scene settings, with bloom off for the
  texture-preview view modes.
- PNG export (`downloadScenePng`) and the automation/batch scripts capture the bloomed image.

Candidate implementations: `postprocessing` (pmndrs) or three's `UnrealBloomPass` with
`EffectComposer`. Check how each fits Threlte's render loop in `CanvasHost.svelte`.

## Acceptance criteria

- [ ] Bloom pass on the shared canvas, with HDR render target
- [ ] Only emissive or over-threshold pixels bloom; non-lava planetoids, gas giants and asteroids
      look unchanged at default settings
- [ ] Bloom settings exposed (strength, radius, threshold)
- [ ] Scene PNG export includes bloom
- [ ] No noticeable frame-time regression on the existing views (measure with perf trace)
- [ ] `npm run lint`, `npm run typecheck:node` and `npm run build` pass

## Related

- 022 (lava emissive surfaces)

## Outcome

In progress (2026-12-20):

- Selective bloom without changing the main render: `Bloom/EmissiveBloom.ts` renders the scene a
  second time at half resolution into a HalfFloat target, with lights at zero intensity and
  every non-emissive object hidden, so it holds only emission. It is blurred down and up a
  6-level mip chain and added over the frame on the canvas, after Threlte's auto-render task
  (`EmissiveBloom.svelte`). Scenes without lava never mount it, so they render exactly as before.
- Settings live in the lava section (strength, radius, threshold), not scene settings, because
  only lava emits. Bloom is on only in the 3D view.
- `downloadScenePng` takes an `afterRender` callback, so the PNG export includes the glow.
- Deferred: frame-time not yet measured (headless SwiftShader timings are meaningless); the
  emission pass hides rings, dust clouds and the atmosphere, so they don't occlude the glow.
