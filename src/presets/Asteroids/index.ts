import {
  DefaultAsteroidSceneValues,
  DefaultAsteroidValues,
  type AsteroidConfiguration,
} from '../../lib/components/Threlte/Asteroid/AsteroidSettings'

export type AsteroidPreset = {
  id: string
  name: string
  settings: AsteroidConfiguration
}

const defaults: AsteroidConfiguration = { ...DefaultAsteroidValues, ...DefaultAsteroidSceneValues }

export const BUILTIN_ASTEROID_PRESETS: AsteroidPreset[] = [
  {
    id: 'builtin-fractured-slab',
    name: 'Fractured Slab',
    settings: {
      ...defaults,
      seed: 27,
      lobeCount: 1,
      elongation: 1.15,
      flatness: 0.8,
      facetCount: 24,
      edgeSoftness: 0.04,
      layering: 0.8,
      craterDensity: 0.2,
      crackAmount: 0.75,
      gravelCoverage: 0.25,
      colorPalette: 'sTypeSilicate',
    },
  },
  {
    id: 'builtin-cratered-basalt',
    name: 'Cratered Basalt',
    settings: {
      ...defaults,
      seed: 12,
      lobeCount: 1,
      elongation: 0.25,
      flatness: 0.15,
      facetCount: 7,
      edgeSoftness: 0.3,
      craterDensity: 1.7,
      craterSize: 0.35,
      craterDepth: 0.85,
      microCraterAmount: 0.65,
      gravelCoverage: 0.5,
      gravelSettling: 1.3,
      colorPalette: 'vTypeBasalt',
    },
  },
  {
    id: 'builtin-carbonaceous-rubble',
    name: 'Carbonaceous Rubble',
    settings: {
      ...defaults,
      seed: 42,
      lobeCount: 2,
      elongation: 0.45,
      lobeSeparation: 0.75,
      lobeSizeRatio: 0.85,
      neckSmoothing: 0.2,
      facetCount: 9,
      lumpiness: 1,
      ruggedness: 1.4,
      boulderAmount: 0.9,
      gravelAmount: 1.1,
      gravelCoverage: 0.7,
      gravelSettling: 1.2,
      colorPalette: 'cTypeCarbon',
      brightness: 1.5,
    },
  },
  {
    id: 'builtin-metallic-fragment',
    name: 'Metallic Fragment',
    settings: {
      ...defaults,
      seed: 83,
      lobeCount: 1,
      elongation: 0.65,
      facetCount: 22,
      edgeSoftness: 0.06,
      layering: 0.7,
      craterDensity: 0.3,
      crackAmount: 0.65,
      gravelAmount: 0.4,
      gravelCoverage: 0.3,
      colorPalette: 'mTypeMetal',
      roughness: 0.55,
      weathering: 1.2,
    },
  },
]
