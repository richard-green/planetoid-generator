import {
  DefaultValues,
  toPlanetoidPresetSettings,
} from '../../lib/components/Threlte/Planetoid/PlanetoidSettings'
import type { PlanetoidPreset } from './types'

export const weatheredRockPreset: PlanetoidPreset = {
  id: 'builtin-weathered-rock',
  name: 'Weathered rock',
  settings: toPlanetoidPresetSettings({
    ...DefaultValues,
    palette: 'rocky',
    surfaceTint: '#ffffff',
    craterCount: 12,
    craterStrength: 3,
    enableCraters: true,
    enableSurfaceDetail: true,
    surfaceDetailWeights: {
      rugged: 0.7,
      strata: 0.35,
      cracks: 0.55,
      craterlets: 0.6,
      boulders: 0.4,
      gravel: 0.5,
      flecks: 0.25,
      mottling: 0.35,
      dunes: 0,
      wisps: 0,
    },
    surfaceDetailScale: 2.5,
    surfaceDetailStrength: 1,
    surfaceDetailAlbedo: 1,
    surfaceDetailStrata: 8,
    largeScale: 0.5,
    mediumScale: 0.15,
    smallScale: 0.05,
    normalStrength: 1.2,
    roughness: 0.85,
    metalness: 0.15,
  }),
}
