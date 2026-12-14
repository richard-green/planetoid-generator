import assert from 'node:assert/strict'
import test from 'node:test'
import { createAsteroidGeometry } from '../src/lib/components/Threlte/Asteroid/AsteroidGeometry'
import {
  buildAsteroidCliCommand,
  DefaultAsteroidValues,
  sanitizeAsteroidSettings,
} from '../src/lib/components/Threlte/Asteroid/AsteroidSettings'

test('crater bowl weights follow crater presence and depth', () => {
  const options = {
    ...DefaultAsteroidValues,
    meshDetail: 36,
    craterDensity: 1,
    craterSize: 0.4,
  }
  const deep = createAsteroidGeometry({ ...options, craterDepth: 1 }).geometry
  const shallow = createAsteroidGeometry({ ...options, craterDepth: 0.5 }).geometry
  const flat = createAsteroidGeometry({ ...options, craterDepth: 0 }).geometry
  const noCraters = createAsteroidGeometry({ ...options, craterDensity: 0 }).geometry
  try {
    const weights = deep.getAttribute('astCraterBowl')
    const shallowWeights = shallow.getAttribute('astCraterBowl')
    const flatWeights = flat.getAttribute('astCraterBowl')
    const noCraterWeights = noCraters.getAttribute('astCraterBowl')
    let bowls = 0
    let outside = 0
    for (let index = 0; index < weights.count; index++) {
      const weight = weights.getX(index)
      assert.ok(weight >= 0 && weight <= 1)
      assert.ok(Math.abs(shallowWeights.getX(index) - weight * 0.5) < 0.000001)
      assert.equal(flatWeights.getX(index), 0)
      assert.equal(noCraterWeights.getX(index), 0)
      if (weight > 0) bowls++
      else outside++
    }
    assert.ok(bowls > 0 && outside > 0)
  } finally {
    deep.dispose()
    shallow.dispose()
    flat.dispose()
    noCraters.dispose()
  }
})

test('gravel settling is retained in settings and CLI exports', () => {
  const settings = sanitizeAsteroidSettings({ gravelSettling: 1.5 })
  assert.equal(settings.gravelSettling, 1.5)
  assert.match(buildAsteroidCliCommand(settings), /--gravel-settling 1\.5(?:\s|$)/)
  assert.equal(sanitizeAsteroidSettings({ gravelSettling: 0 }).gravelSettling, 0)
})
