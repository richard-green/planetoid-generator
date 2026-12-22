import assert from 'node:assert/strict'
import test from 'node:test'
import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { cameraViewCliArgs } from '../src/lib/utils/cameraView'
import { EXPORT_FRAME_PADDING, fittedCameraDistance } from '../src/lib/utils/exportFraming'

// Screen-space half-width of a sphere's silhouette, where 1 is the edge of the image.
function projectedSilhouette(radius: number, distance: number, fov: number) {
  const halfAngle = Math.asin(radius / distance)
  return Math.tan(halfAngle) / Math.tan(MathUtils.degToRad(fov / 2))
}

test('a fitted sphere fills the image up to the padding, whatever its radius or the FOV', () => {
  for (const fov of [30, 50, 75]) {
    for (const radius of [0.5, 2, 12]) {
      const distance = fittedCameraDistance(radius, fov)
      const extent = projectedSilhouette(radius, distance, fov)
      assert.ok(Math.abs(extent - (1 - 2 * EXPORT_FRAME_PADDING)) < 1e-9)
    }
  }
})

test('the fitted silhouette edge lands on the padding line in a projected camera', () => {
  const camera = new PerspectiveCamera(50, 1, 0.1, 2000)
  const radius = 3
  camera.position.set(0, 0, fittedCameraDistance(radius, camera.fov))
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()

  // The tangent point on the sphere's silhouette, seen from the camera.
  const distance = camera.position.z
  const halfAngle = Math.asin(radius / distance)
  const tangentDepth = distance - radius * Math.sin(halfAngle)
  const tangent = new Vector3(radius * Math.cos(halfAngle), 0, distance - tangentDepth)
  const ndc = tangent.project(camera)

  assert.ok(Math.abs(ndc.x - (1 - 2 * EXPORT_FRAME_PADDING)) < 1e-6)
})

test('CLI camera args leave out the distance when the body is fitted to the frame', () => {
  const view = { distance: 7, elevation: 10, azimuth: 45 }
  assert.ok(cameraViewCliArgs(view).includes('--camera-distance'))
  assert.ok(!cameraViewCliArgs(view, true).includes('--camera-distance'))
  assert.ok(cameraViewCliArgs(view, true).includes('--camera-elevation'))
})
