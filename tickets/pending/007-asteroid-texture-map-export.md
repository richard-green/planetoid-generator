# 007: Asteroid texture / normal map export

- **Status:** pending
- **Created:** 2026-12-07

## Summary

The asteroid surface is shaded procedurally in 3D, so there are no UV textures to export.
Add baking of colour and normal maps (and optionally an OBJ/GLB mesh) for use in other
tools, via a UV atlas (for example cube-sphere or xatlas) and a render-to-texture pass of
the same shader.

## Acceptance criteria

- [ ] UV parameterisation with acceptable distortion and seam handling
- [ ] Colour and normal map export items in the export menu
- [ ] CLI `--export-textures` support

## Related

- 003, 004

## Outcome

_To be filled in when completed._
