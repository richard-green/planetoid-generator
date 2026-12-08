# 011: Asteroid performance metrics and analysis

- **Status:** completed
- **Created:** 2026-12-08

## Summary

User report: major lag spikes and a hot GPU when the asteroid page runs, even for a single
asteroid. Add metrics to the page and use them to find out why.

## Acceptance criteria

- [x] On-page stats panel (FPS, frame time, triangles, draw calls, canvas and shadow sizes, GPU timer)
- [x] "Copy stats as JSON" so numbers from other machines can be compared
- [x] Measure which parts of the frame cost the most
- [x] Measure the CPU-side cost of rebuilding the geometry
- [x] Turn the findings into ranked optimisation tickets

## Related

- 003, 009 (raised the pixel ratio), 012, 013, 014

## Outcome

### Metrics added

Tick **Show performance stats** on the page. The overlay (bottom-left of the canvas) shows rendered
FPS, frame time average and worst, CPU submit time, GPU time (WebGL timer query, Chromium only),
mesh and per-frame triangles (the per-frame figure includes the shadow pass), draw calls, geometry
build time and memory, canvas backing resolution and pixel ratio, shadow map size, textures,
geometries, programs, the slowest CPU render and a count of >33 ms hitches since load, and the real
GPU name. Code: [AsteroidStats.svelte.ts](../../src/lib/components/Threlte/AsteroidStats.svelte.ts),
the `renderer.render` wrapper in [AsteroidScene.svelte](../../src/lib/components/Threlte/AsteroidScene.svelte)
and the overlay in [AsteroidView.svelte](../../src/pages/AsteroidView.svelte). Rendering is on
demand, so FPS reads 0 when idle; enable **Tumble** to get a continuous render for measuring.

### Measurements

Test machine: the user's PC (GTX 970 as reported by Chromium via ANGLE/D3D11), default settings, seed 35327, tumble on. Numbers
are GPU ms per frame from timer queries (60 fps needs under 16.7). Canvas size follows the window,
so the pixel counts matter; "3 MP" below is a 942x796 CSS canvas at pixel ratio 2.

| Experiment (3 MP unless noted)                                     |                    GPU ms |
| ------------------------------------------------------------------ | ------------------------: |
| Baseline (3 height taps, everything on)                            |                      24.7 |
| Pixel ratio 1 (0.75 MP)                                            |                      12.4 |
| Pixel ratio 3 (6.75 MP)                                            |                      46.4 |
| 2 height taps / 1 height tap                                       |               16.1 / 10.0 |
| Crater, boulder and pit cell loops off                             |                      13.8 |
| Crack noise off                                                    |                      15.3 |
| fBm/ridged octaves 6 to 3                                          |                      15.2 |
| Shadows off                                                        |                      15.2 |
| Shadow map 2048 / 1024 (from 4096)                                 |               23.1 / 21.1 |
| Shadow map not re-rendered each frame                              |                      25.8 |
| Mesh detail 24 / 48 / 72 / 110 (12k / 48k / 107k / 246k triangles) | 11.9 / 15.7 / 26.4 / 25.2 |
| Everything minimal (1 tap, no cells, no cracks, 3 oct.)            |                       2.4 |

CPU side (default settings, detail 72): geometry build **480 ms** in the browser, on the main thread.
It scales with mesh detail: 82 ms at 24, 211 ms at 48, 984 ms at 110. First frame includes shader
compile and link: slowest CPU render **255 ms**. Steady-state CPU submit is 0.3 ms.

Geometry build breakdown (Node, detail 72): `IcosahedronGeometry` about 100-150 ms,
`mergeVertices` about 430 ms, `computeVertexNormals` about 25 ms, the actual asteroid displacement
about 100 ms. The first two depend only on mesh detail, not on the seed or any shape slider.

### Conclusions

1. **The fragment shader is the problem**, not triangles or draw calls (one draw call, 107k
   triangles, 1.8 MB of geometry, zero textures). Every pixel evaluates the full procedural
   height field three times (the finite-difference normal taps): roughly 100 value-noise
   evaluations and 170 hashed cell lookups per pixel. Cost scales with taps (about 7 ms each at
   3 MP, slightly worse than linear) and with pixel count.
2. **Ticket 009 quadrupled the pixel count.** The canvas used to render at pixel ratio 1; the
   anti-aliasing fix forced 2. The panel is sized from the window (up to 90% of its height), so
   on a large monitor the backing store reaches 5-6 MP, and with a GPU slower than 16 ms/frame
   the card sits at 100 % while the page animates. On the test machine a 5.3 MP canvas cost
   about 20 ms per frame.
3. **Dense meshes make the shader pay twice.** At detail 72 each triangle covers only a few pixels
   at pixel ratio 2, so GPUs shade many wasted 2x2 quad helper invocations. Detail 24 costs under
   half of detail 72 with the same shader.
4. **Shadows cost more than the shadow pass itself.** Re-rendering the shadow map is cheap (not
   re-rendering it saved about 0.6 ms) but enabling shadows added up to about 10 ms once the
   surface shader was heavy, and a smaller map saved 3-5 ms. Likely register pressure from the
   extra shadow-sampling code in an already very large shader; fixing the shader should remove
   most of it.
5. **Lag spikes come from the CPU**, not the frame loop. Every shape slider, seed change or
   keystroke rebuilds the geometry synchronously for 0.1-1 s, and about 80 % of that is rebuilding
   the identical base icosphere. Plus a one-off 255 ms stall compiling the shader on first load.
6. When idle the page draws nothing (0 fps), so heat comes from tumbling, orbiting and slider
   dragging, all of which render at full cost.

### Follow-ups

012 quick wins (resolution, shadows, mesh detail), 013 faster geometry rebuilds, 014 bake the
surface into cube maps (the large win), plus a `--help`-able way to repeat the measurements by
copying the stats JSON from the panel. Ask users who see slowness to paste that JSON so their GPU
and canvas size can be compared with the numbers above.

### Same machine, Firefox (user report)

Same computer as above; Firefox masks the GPU name (it reports "GTX 980 ... or similar" where
Chromium reported GTX 970). Firefox 162, 3440x1440 screen, device pixel ratio 1, default settings
with tumble on: canvas backing **2070 x 2500 (5.2 MP)** because the preview forces pixel ratio 2,
**18 fps**, frame time 68 ms average and 109 ms worst, 617 hitch frames, geometry build 699 ms,
and a **5174 ms first-frame stall** (shader compile and link in Firefox/ANGLE, against 255 ms in
Chromium on the same GPU), with 6 programs compiled. Firefox exposes no GPU timer. This agrees
with the Chromium measurements: scaling the 3 MP result (about 25 ms) to 5.2 MP predicts about
40 ms per frame. Pixel ratio 1 would give about 1.3 MP and roughly a third of the cost. The
compile stall and the slower geometry build are browser differences, not hardware.

Same session, smaller window: canvas **1072 x 1072 (1.15 MP)**, **58 fps**, 17.3 ms average frame
time, 27 ms worst, geometry build 394 ms. So 4.5x fewer pixels gave about 3x the frame rate, and
about 1.15 MP is the most this shader can hold at 60 fps on this GPU. The first-frame stall
recurred on this page load (**4969 ms**). A later load showed only 16 ms for the slowest CPU
render, so it is not certain it happens on every load: either Firefox cached the compiled shader
or the counter missed the first frame. To verify with a cold profile or a changed shader before
relying on either reading.

Same session, full screen: canvas **6880 x 2880 (19.8 MP)** at **22 fps**, 55 ms average frame
time, which is faster than the 5.2 MP window. Total canvas size is therefore the wrong measure:
the surface shader only runs on pixels the body covers, and the camera sizes the body from the
canvas height, so cost follows backing height (2880, 2500 and 1072 px in the three runs), not
width. The panel now shows "Shaded pixels (upper bound)", the body's bounding disc on screen.

Same session, full screen and zoomed in: shaded pixels about **10.0 MP**, **10 fps**, 126 ms
average and 205 ms worst frame time, geometry build 607 ms, slowest CPU render 16 ms. Roughly
12 ms per shaded megapixel in Firefox on this GPU, so zooming in costs as much as a bigger
window. The cap therefore has to be on shaded pixels, not just canvas size.
