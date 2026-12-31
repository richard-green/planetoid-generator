# 021: Compile texture shaders asynchronously at start-up and page navigation

- **Status:** in-progress
- **Created:** 2026-12-16

## Summary

The first visit to a page stalls for a long time before anything renders, and the same happens on
navigation. The cause is shader compilation: the planetoid texture programs are inlined to roughly
2.5-3x their pre-surface-detail size (see 020), and they first compile inside the first
`renderer.render`, which blocks the main thread while the browser compiles.

Kick compilation off as soon as the renderer exists, using `renderer.compile` plus polling for
`KHR_parallel_shader_compile` completion (the approach `AsteroidBake.ts` already uses, because
`compileAsync`'s own poll throws once a material is disposed mid-compile). Hold texture generation
until the programs report ready, so the page stays responsive while the browser compiles, and show a
"Compiling shaders…" indicator. Log every precompile so the effect can be measured.

## Acceptance criteria

- [ ] Shared helper starts compilation without blocking, resolves when every program is ready, and is
      cached per renderer so revisiting a page costs nothing
- [ ] Planetoid base programs (colour, normal) precompile at mount; cloud programs when clouds are
      first enabled; texture effects wait for them
- [ ] A "Compiling shaders…" indicator shows while any precompile is pending
- [ ] Each precompile is written to the persisted GPU log (`window.__gpuLog()`) with how long the
      synchronous part blocked and how long until ready; long main-thread tasks are logged where the
      browser supports it
- [ ] `npm run lint`, `npm run typecheck:node`, `npm run typecheck:app` and `npm run build` pass

## Related

- 020 (the surface detail that enlarged the programs)
- `src/lib/components/Threlte/Asteroid/AsteroidBake.ts` (existing poll-based precompile)

## Outcome

Added `src/lib/utils/shaderPrecompile.ts` (`precompilePrograms`): submits each job's programs with
`renderer.compile`, then, where `KHR_parallel_shader_compile` exists, polls `isReady` (the same
poll-based approach as `AsteroidBake.ts`, not `compileAsync`) so the page is never blocked. Without the
extension it lets the page paint first (with a "Compiling shaders…" indicator from
`shaderStatus.svelte.ts`, shown in `CanvasHost.svelte`), then forces the first-use work ahead of
texture generation. Results are cached per renderer and label, so revisiting a page is free. Planetoid
(`planetoid-base` colour and normal at mount, `planetoid-clouds` when clouds are first enabled) and Gas
Giant (`gasgiant`) hold their texture effects until ready. Stars create a fresh material per texture, so
they are unchanged; Asteroid already had `ready()`.

Logging: every precompile writes a `shader-precompile` entry to the persisted GPU log
(`window.__gpuLog()`) with `parallel`, `blockedMs` (main thread stalled) and `readyMs`; `?trace` also
prints it. `long-task` entries (over 250 ms) are logged in Chromium-based browsers.

Verified in headless Chromium against the dev server: precompile resolves, textures are generated after
it, the page paints (FCP 168 ms) and the indicator appears before the stall, no errors. That browser has
no `KHR_parallel_shader_compile` and appears to render in software, so its 13 s and 34 s texture times
and 54 s stall are not representative of a real GPU, and it cannot show the improvement. Whether the
user's browser exposes the extension decides the benefit; the `parallel` flag in the log says. Gas Giant
was not exercised. Not done: shrinking the programs themselves (020 follow-up: compile detail only when
enabled, loop-fold the noise).

Follow-up done: the planetoid programs now compile only the enabled terrain features (surface detail,
lava, ice, ridges/rifts), and `perlin3`, the craterlet fields and the boulder fields are looped so
the D3D compiler inlines one copy of each. A newly enabled feature compiles in the background while
the planet keeps its previous textures; `scripts/lib/autoGenerate.ts` waits for that before
exporting. On a GTX 970 (Chromium, ANGLE D3D11, cold cache) the default planetoid settles in about
5 s. Colour, lava and liquid maps match the old output to within 2/255; the normal map's rugged
layer differs in small isolated spots (mean 0.5/255).
