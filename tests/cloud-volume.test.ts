import assert from 'node:assert/strict'
import test from 'node:test'
import { SphereGeometry, Vector3 } from 'three'
import {
  cloudShellUv,
  cloudVolumeQuality,
} from '../src/lib/components/Threlte/Planetoid/PlanetoidCloudVolume'

test('volume cloud UVs match the SphereGeometry the flat cloud shell is drawn on', () => {
  const geometry = new SphereGeometry(1, 48, 24)
  const position = geometry.attributes.position
  const uv = geometry.attributes.uv
  const vertex = new Vector3()
  let checked = 0

  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i)
    // Longitude is undefined at the poles.
    if (Math.hypot(vertex.x, vertex.z) < 1e-6) continue
    const [u, v] = cloudShellUv(vertex.clone().normalize())
    // The seam column holds u = 1, the same place as u = 0.
    const uDifference = Math.abs(u - uv.getX(i))
    assert.ok(Math.min(uDifference, 1 - uDifference) < 1e-5, `u at vertex ${i}`)
    assert.ok(Math.abs(v - uv.getY(i)) < 1e-5, `v at vertex ${i}`)
    checked++
  }

  assert.ok(checked > 1000)
})

test('volume effort scales the sample counts within the shader limits', () => {
  const low = cloudVolumeQuality(0.25)
  const preview = cloudVolumeQuality(1)
  const high = cloudVolumeQuality(4)

  assert.ok(low.viewSteps < preview.viewSteps && preview.viewSteps < high.viewSteps)
  assert.ok(low.lightSteps <= preview.lightSteps && preview.lightSteps <= high.lightSteps)
  assert.ok(high.viewSteps <= 192 && high.lightSteps <= 12 && high.detailOctaves <= 4)
  assert.deepEqual(cloudVolumeQuality(Number.NaN), preview)
})
