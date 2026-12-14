# 008: Asteroid presets

- **Status:** completed
- **Created:** 2026-12-07

## Summary

Built-in and user presets (fractured slab, Vesta-like cratered body, carbonaceous rubble,
metallic) wired into the Presets menu like the planetoid page.

## Acceptance criteria

- [x] Built-in presets matching the reference images
- [x] Save, apply, delete and export user presets
- [x] "Copy current as CLI command" in the Presets menu

## Related

- 004

## Outcome

Added four reference-inspired presets for fractured, cratered, carbonaceous and metallic
asteroids. The shared preset manager saves asteroid and lighting settings in browser storage,
with JSON and CLI export. CLI commands now retain the preset's seed. Browser checks covered
applying the examples and saving, reloading, applying, exporting and deleting a custom preset.
