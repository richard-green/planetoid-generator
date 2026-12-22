# 026: Export size control and fit-to-frame framing for scene PNGs

- **Status:** in-progress
- **Created:** 2026-12-22

## Summary

Scene PNG exports used a fixed size per page (1200 or 2048 px) and whatever zoom the viewport
had, so the body's size in frame varied between exports. Let the export size be set on every body
page and from the CLI, and by default zoom the camera for the export so the body fills the image,
with a standard margin that keeps rings, atmosphere glow and halos inside it.

## Acceptance criteria

- [x] Export size (256–8192 px) on planetoid, gas giant, star and asteroid pages, persisted with
      the scene settings, and as `--export-size` in the CLI
- [x] "Fit body to frame" (default on) and `--fit-to-frame`
- [x] Fitted exports frame each body by a sphere that holds everything it draws: terrain, cloud
      shell and atmosphere (planetoids); rings and atmosphere (gas giants); halo and plasma
      shells (stars); bounding radius (asteroids)
- [x] Fitting keeps the current view angle and restores the on-screen camera afterwards
- [x] `--camera-distance` turns fitting off unless `--fit-to-frame` is given; "Copy as CLI
      command" leaves the distance out when fitting is on
- [ ] Checked in rendered exports across body types, ring sizes and view angles
- [x] `npm run lint`, `npm test` and `npm run build` pass

## Related

- `src/lib/utils/downloadScenePng.ts`, `src/lib/components/Threlte/SceneSettings.ts`

## Outcome
