import assert from 'node:assert/strict'
import test from 'node:test'
import { BufferGeometry, Float32BufferAttribute, Quaternion, Vector3 } from 'three'
import { createAsteroidGeometry } from '../src/lib/components/Threlte/Asteroid/AsteroidGeometry'
import { DefaultAsteroidValues } from '../src/lib/components/Threlte/Asteroid/AsteroidSettings'
import { volumeCentroid } from '../src/lib/utils/geometry'

test('volume centroid handles asymmetric indexed and non-indexed meshes', () => {
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([1, 2, 3, 5, 2, 3, 1, 8, 3, 1, 2, 11], 3)
  )
  geometry.setIndex([1, 2, 3, 0, 3, 2, 0, 1, 3, 0, 2, 1])
  const nonIndexed = geometry.toNonIndexed()
  try {
    const expected = new Vector3(2, 3.5, 5)
    assert.ok(volumeCentroid(geometry).distanceTo(expected) < 1e-10)
    assert.ok(volumeCentroid(nonIndexed).distanceTo(expected) < 1e-10)
    geometry.translate(13, -9, 7)
    assert.ok(volumeCentroid(geometry).distanceTo(expected.add(new Vector3(13, -9, 7))) < 1e-10)
  } finally {
    geometry.dispose()
    nonIndexed.dispose()
  }
})

test('asteroid rotation is centred on its volume and its bounds contain the offset mesh', () => {
  const shape = createAsteroidGeometry({
    ...DefaultAsteroidValues,
    seed: 42,
    lobeCount: 3,
    lobeSeparation: 0.9,
    meshDetail: 36,
  })
  const centered = shape.geometry.clone()
  try {
    assert.ok(shape.centreOfMass.length() > 0.01)
    centered.translate(-shape.centreOfMass.x, -shape.centreOfMass.y, -shape.centreOfMass.z)
    centered.applyQuaternion(new Quaternion().setFromAxisAngle(new Vector3(1, 2, 3).normalize(), 1))
    assert.ok(volumeCentroid(centered).length() < 0.000001)
    const position = centered.getAttribute('position')
    const vertex = new Vector3()
    for (let index = 0; index < position.count; index++) {
      assert.ok(
        vertex.fromBufferAttribute(position, index).length() <= shape.boundingRadius + 0.000001
      )
    }
  } finally {
    centered.dispose()
    shape.geometry.dispose()
  }
})

test('volume centroid rejects a zero-volume mesh', () => {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3))
  try {
    assert.throws(() => volumeCentroid(geometry), /zero or invalid volume/)
  } finally {
    geometry.dispose()
  }
})
