# 010: Asteroid auto-rotation / tumble

- **Status:** completed
- **Created:** 2026-12-07

## Summary

User request: an auto-rotation / tumble setting for the asteroid page.

## Acceptance criteria

- [x] Tumble checkbox on the page, off by default
- [x] Speed setting
- [x] Wobble setting so the rotation axis wanders like a real tumbling body
- [x] Seeded axes so a seed always tumbles the same way
- [x] Preview-only: not in the settings schema, so no CLI flags or automation overrides

## Related

- 004

## Outcome

[AsteroidScene.svelte](../../src/lib/components/Threlte/AsteroidScene.svelte) spins an inner group
about a seeded random axis and premultiplies a slow sinusoidal rotation about a second seeded
axis (amplitude scales with wobble). The sun stays fixed so lighting and shadows sweep across
the body as it turns. Tumble, speed (degrees per second, default 12) and wobble (default 0.4)
are page-only UI state saved with the other UI state in localStorage, deliberately kept out of
the settings schema (as with the planetoid page's Auto-rotate) because they only matter for
live preview and would make CLI renders depend on wall-clock time. Confirmed by screenshots a
few seconds apart.
