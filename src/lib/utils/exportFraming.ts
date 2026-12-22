import { MathUtils, type Vector3 } from 'three'

/** Empty margin on each side of a fitted body, as a fraction of the image, for glow and bloom. */
export const EXPORT_FRAME_PADDING = 0.08

/** A sphere that holds everything a body draws: its surface, clouds, atmosphere, rings or halo. */
export type ExportFraming = {
  radius: number
  target?: Vector3
}

/**
 * Distance at which a sphere of this radius fills a square image of the given vertical FOV, less
 * the padding on each side. The silhouette's half-angle is asin(radius / distance), not
 * atan, so the sphere's edge sits exactly at the padding line from any viewing angle.
 */
export function fittedCameraDistance(
  radius: number,
  fovDegrees: number,
  padding = EXPORT_FRAME_PADDING
) {
  const halfExtent = (1 - 2 * padding) * Math.tan(MathUtils.degToRad(fovDegrees / 2))
  return radius / Math.sin(Math.atan(halfExtent))
}
