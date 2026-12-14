import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildAsteroidCliCommand,
  sanitizeAsteroidPresetSettings,
} from '../src/lib/components/Threlte/Asteroid/AsteroidSettings'
import { BUILTIN_ASTEROID_PRESETS } from '../src/presets/Asteroids'

test('built-in asteroid presets have unique IDs and valid settings', () => {
  const ids = new Set(BUILTIN_ASTEROID_PRESETS.map((preset) => preset.id))
  assert.equal(ids.size, BUILTIN_ASTEROID_PRESETS.length)
  for (const preset of BUILTIN_ASTEROID_PRESETS) {
    assert.deepEqual(sanitizeAsteroidPresetSettings(preset.settings), preset.settings)
  }
})

test('asteroid preset settings and CLI retain the seed and scene lighting', () => {
  const settings = sanitizeAsteroidPresetSettings({
    seed: 42,
    sunElevation: 35,
    sunAscension: 70,
    axialTilt: 15,
    gravelSettling: 1.5,
  })
  const restored = sanitizeAsteroidPresetSettings(JSON.parse(JSON.stringify(settings)))
  assert.deepEqual(restored, settings)
  const command = buildAsteroidCliCommand(restored, undefined, restored)
  assert.match(command, /--seed 42(?:\s|$)/)
  assert.match(command, /--sun-elevation 35(?:\s|$)/)
  assert.match(command, /--sun-ascension 70(?:\s|$)/)
  assert.match(command, /--axial-tilt 15(?:\s|$)/)
  assert.match(command, /--gravel-settling 1\.5(?:\s|$)/)
})
