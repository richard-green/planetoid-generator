# 004: Asteroid page, settings schema and CLI

- **Status:** completed
- **Created:** 2026-12-07

## Summary

New `#/asteroids` page following the existing pattern: settings schema (single source of
truth for UI, persistence, CLI), scene + component, page with controls, navigation link,
Playwright batch script `npm run auto-generate-asteroids`.

## Acceptance criteria

- [x] `AsteroidSettings.ts` schema with sanitising, CLI export and defaults
- [x] Page with controls for every setting (ids match schema) and scene PNG export
- [x] Route and nav link added
- [x] `npm run auto-generate-asteroids -- --count N --seed S` writes PNGs
- [x] README and scripts README updated

## Related

- 001, 002, 003, 005

## Outcome

New files: [AsteroidSettings.ts](../../src/lib/components/Threlte/AsteroidSettings.ts) (schema is the
single source for UI, persistence and CLI, like the planetoid page),
[AsteroidScene.svelte](../../src/lib/components/Threlte/AsteroidScene.svelte),
[AsteroidView.svelte](../../src/pages/AsteroidView.svelte) and
[auto-generate-asteroids.ts](../../scripts/auto-generate-asteroids.ts). Wired into
[App.svelte](../../src/App.svelte), [PageTitle.svelte](../../src/lib/components/Layout/PageTitle.svelte)
and [package.json](../../package.json). Files sit flat in `components/Threlte/` because the
tooling available could not create a new folder. Deferred: presets (008), texture export (007).
