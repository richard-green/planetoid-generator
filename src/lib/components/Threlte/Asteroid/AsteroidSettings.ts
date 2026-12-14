import {
  assertValidSchema,
  createNumericSanitizer,
  numericKeysBySection,
  numericLabels,
  sanitizeWithSchema,
  toCliArgs,
  type NumericKeys,
  type SettingsSchema,
} from '../../../types/settingsSchema'
import { cameraViewCliArgs, type CameraView } from '../../../utils/cameraView'
import { DefaultSceneValues, SceneSchema, type SceneSettings } from '../SceneSettings'
import { AsteroidPaletteNames, type AsteroidPaletteName } from './AsteroidPalettes'

export type AsteroidSettings = {
  seed: number
  previewQuality: number
  exportSize: number
  exportSupersampling: number
  elongation: number
  flatness: number
  lobeCount: number
  lobeSeparation: number
  lobeSizeRatio: number
  neckSmoothing: number
  facetCount: number
  edgeSoftness: number
  lumpiness: number
  ruggedness: number
  layering: number
  layerFrequency: number
  meshDetail: number
  craterDensity: number
  craterSize: number
  craterDepth: number
  detailScale: number
  surfaceResolution: number
  bumpStrength: number
  crackAmount: number
  boulderAmount: number
  microCraterAmount: number
  gravelAmount: number
  gravelCoverage: number
  gravelSize: number
  gravelSettling: number
  tint: string
  colorPalette: AsteroidPaletteName
  colorEnhancement: number
  weathering: number
  hueVariation: number
  hueScale: number
  brightness: number
  contrast: number
  mottling: number
  flecks: number
  roughness: number
  exposure: number
}

export type AsteroidConfiguration = AsteroidSettings & SceneSettings

export const AsteroidSections = ['scene', 'shape', 'craters', 'surface', 'color'] as const
export type AsteroidSection = (typeof AsteroidSections)[number]

export type AsteroidRangeKey = NumericKeys<AsteroidConfiguration>

export const DefaultAsteroidValues: AsteroidSettings = {
  seed: 1,
  previewQuality: 2,
  exportSize: 1600,
  exportSupersampling: 2,
  elongation: 0.9,
  flatness: 0.35,
  lobeCount: 2,
  lobeSeparation: 0.85,
  lobeSizeRatio: 0.8,
  neckSmoothing: 0.4,
  facetCount: 14,
  edgeSoftness: 0.12,
  lumpiness: 0.4,
  ruggedness: 0.8,
  layering: 0.35,
  layerFrequency: 3.5,
  meshDetail: 72,
  craterDensity: 0.5,
  craterSize: 0.18,
  craterDepth: 0.6,
  detailScale: 1,
  surfaceResolution: 1536,
  bumpStrength: 1,
  crackAmount: 0.5,
  boulderAmount: 0.5,
  microCraterAmount: 0.25,
  gravelAmount: 0.6,
  gravelCoverage: 0.4,
  gravelSize: 1,
  gravelSettling: 1,
  tint: '#ffffff',
  colorPalette: 'sTypeSilicate',
  colorEnhancement: 1,
  weathering: 1,
  hueVariation: 1,
  hueScale: 1,
  brightness: 1.15,
  contrast: 1,
  mottling: 0.5,
  flecks: 0.4,
  roughness: 0.95,
  exposure: 0.5,
}

export const DefaultAsteroidSceneValues: SceneSettings = {
  ...DefaultSceneValues,
  sunElevation: 25,
  sunAscension: -50,
}

export const AsteroidSchema: SettingsSchema<AsteroidConfiguration, AsteroidSection> = {
  ...SceneSchema,
  seed: {
    kind: 'number',
    label: 'Seed',
    cliFlag: '--seed',
    section: 'scene',
    min: 1,
    max: 999999,
    step: 1,
    integer: true,
  },
  previewQuality: {
    kind: 'number',
    label: 'Preview quality (pixel ratio)',
    cliFlag: '--preview-quality',
    section: 'scene',
    min: 1,
    max: 3,
    step: 0.25,
  },
  exportSize: {
    kind: 'number',
    label: 'Export size (px)',
    cliFlag: '--export-size',
    section: 'scene',
    min: 256,
    max: 4096,
    step: 64,
    integer: true,
  },
  exportSupersampling: {
    kind: 'number',
    label: 'Export supersampling',
    cliFlag: '--export-supersampling',
    section: 'scene',
    min: 1,
    max: 4,
    step: 1,
    integer: true,
  },
  elongation: {
    kind: 'number',
    label: 'Elongation',
    cliFlag: '--elongation',
    section: 'shape',
    min: 0,
    max: 1.5,
    step: 0.05,
  },
  flatness: {
    kind: 'number',
    label: 'Flatness',
    cliFlag: '--flatness',
    section: 'shape',
    min: 0,
    max: 1,
    step: 0.05,
  },
  lobeCount: {
    kind: 'number',
    label: 'Lobes',
    cliFlag: '--lobe-count',
    section: 'shape',
    min: 1,
    max: 4,
    step: 1,
    integer: true,
  },
  lobeSeparation: {
    kind: 'number',
    label: 'Lobe separation',
    cliFlag: '--lobe-separation',
    section: 'shape',
    min: 0,
    max: 1,
    step: 0.05,
  },
  lobeSizeRatio: {
    kind: 'number',
    label: 'Lobe size ratio',
    cliFlag: '--lobe-size-ratio',
    section: 'shape',
    min: 0.3,
    max: 1,
    step: 0.05,
  },
  neckSmoothing: {
    kind: 'number',
    label: 'Neck smoothing',
    cliFlag: '--neck-smoothing',
    section: 'shape',
    min: 0,
    max: 1,
    step: 0.05,
  },
  facetCount: {
    kind: 'number',
    label: 'Fracture facets',
    cliFlag: '--facet-count',
    section: 'shape',
    min: 0,
    max: 30,
    step: 1,
    integer: true,
  },
  edgeSoftness: {
    kind: 'number',
    label: 'Edge softness',
    cliFlag: '--edge-softness',
    section: 'shape',
    min: 0,
    max: 1,
    step: 0.05,
  },
  lumpiness: {
    kind: 'number',
    label: 'Lumpiness',
    cliFlag: '--lumpiness',
    section: 'shape',
    min: 0,
    max: 1.5,
    step: 0.05,
  },
  ruggedness: {
    kind: 'number',
    label: 'Ruggedness',
    cliFlag: '--ruggedness',
    section: 'shape',
    min: 0,
    max: 2,
    step: 0.05,
  },
  layering: {
    kind: 'number',
    label: 'Layering',
    cliFlag: '--layering',
    section: 'shape',
    min: 0,
    max: 2,
    step: 0.05,
  },
  layerFrequency: {
    kind: 'number',
    label: 'Layer frequency',
    cliFlag: '--layer-frequency',
    section: 'shape',
    min: 1,
    max: 20,
    step: 0.5,
  },
  meshDetail: {
    kind: 'number',
    label: 'Mesh detail',
    cliFlag: '--mesh-detail',
    section: 'shape',
    min: 8,
    max: 140,
    step: 1,
    integer: true,
  },
  craterDensity: {
    kind: 'number',
    label: 'Crater density',
    cliFlag: '--crater-density',
    section: 'craters',
    min: 0,
    max: 3,
    step: 0.05,
  },
  craterSize: {
    kind: 'number',
    label: 'Crater size',
    cliFlag: '--crater-size',
    section: 'craters',
    min: 0.05,
    max: 0.5,
    step: 0.01,
  },
  craterDepth: {
    kind: 'number',
    label: 'Crater depth',
    cliFlag: '--crater-depth',
    section: 'craters',
    min: 0,
    max: 1.5,
    step: 0.05,
  },
  detailScale: {
    kind: 'number',
    label: 'Detail scale',
    cliFlag: '--detail-scale',
    section: 'surface',
    min: 0.3,
    max: 3,
    step: 0.05,
  },
  surfaceResolution: {
    kind: 'number',
    label: 'Surface resolution (px per cube face)',
    cliFlag: '--surface-resolution',
    section: 'surface',
    min: 256,
    max: 2048,
    step: 256,
    integer: true,
  },
  bumpStrength: {
    kind: 'number',
    label: 'Bump strength',
    cliFlag: '--bump-strength',
    section: 'surface',
    min: 0,
    max: 3,
    step: 0.05,
  },
  crackAmount: {
    kind: 'number',
    label: 'Cracks',
    cliFlag: '--crack-amount',
    section: 'surface',
    min: 0,
    max: 1,
    step: 0.05,
  },
  boulderAmount: {
    kind: 'number',
    label: 'Boulders and pits',
    cliFlag: '--boulder-amount',
    section: 'surface',
    min: 0,
    max: 1,
    step: 0.05,
  },
  microCraterAmount: {
    kind: 'number',
    label: 'Small craters',
    cliFlag: '--micro-crater-amount',
    section: 'surface',
    min: 0,
    max: 1,
    step: 0.05,
  },
  gravelAmount: {
    kind: 'number',
    label: 'Gravel granules (0 = off)',
    cliFlag: '--gravel-amount',
    section: 'surface',
    min: 0,
    max: 2,
    step: 0.05,
  },
  gravelCoverage: {
    kind: 'number',
    label: 'Gravel coverage',
    cliFlag: '--gravel-coverage',
    section: 'surface',
    min: 0,
    max: 1,
    step: 0.05,
  },
  gravelSize: {
    kind: 'number',
    label: 'Gravel granule size (larger = coarser)',
    cliFlag: '--gravel-size',
    section: 'surface',
    min: 0.4,
    max: 3,
    step: 0.05,
  },
  gravelSettling: {
    kind: 'number',
    label: 'Gravel settling (0 = off)',
    cliFlag: '--gravel-settling',
    section: 'surface',
    min: 0,
    max: 2,
    step: 0.05,
  },
  roughness: {
    kind: 'number',
    label: 'Roughness',
    cliFlag: '--roughness',
    section: 'surface',
    min: 0.3,
    max: 1,
    step: 0.01,
  },
  colorPalette: {
    kind: 'enum',
    label: 'Palette',
    cliFlag: '--color-palette',
    section: 'color',
    options: AsteroidPaletteNames,
  },
  tint: {
    kind: 'color',
    label: 'Tint (multiplies the palette)',
    cliFlag: '--tint',
    section: 'color',
  },
  colorEnhancement: {
    kind: 'number',
    label: 'Colour enhancement (0 = greyscale)',
    cliFlag: '--color-enhancement',
    section: 'color',
    min: 0,
    max: 3,
    step: 0.05,
  },
  weathering: {
    kind: 'number',
    label: 'Fresh slopes and rims (0 = off)',
    cliFlag: '--weathering',
    section: 'color',
    min: 0,
    max: 2,
    step: 0.05,
  },
  hueVariation: {
    kind: 'number',
    label: 'Regional hue patches (0 = off)',
    cliFlag: '--hue-variation',
    section: 'color',
    min: 0,
    max: 2,
    step: 0.05,
  },
  hueScale: {
    kind: 'number',
    label: 'Hue patch scale',
    cliFlag: '--hue-scale',
    section: 'color',
    min: 0.3,
    max: 3,
    step: 0.05,
  },
  brightness: {
    kind: 'number',
    label: 'Brightness',
    cliFlag: '--brightness',
    section: 'color',
    min: 0.2,
    max: 3,
    step: 0.05,
  },
  contrast: {
    kind: 'number',
    label: 'Contrast',
    cliFlag: '--contrast',
    section: 'color',
    min: 0.3,
    max: 2.5,
    step: 0.05,
  },
  mottling: {
    kind: 'number',
    label: 'Mottling',
    cliFlag: '--mottling',
    section: 'color',
    min: 0,
    max: 1,
    step: 0.05,
  },
  flecks: {
    kind: 'number',
    label: 'Bright flecks',
    cliFlag: '--flecks',
    section: 'color',
    min: 0,
    max: 1,
    step: 0.05,
  },
  exposure: {
    kind: 'number',
    label: 'Exposure',
    cliFlag: '--exposure',
    section: 'color',
    min: 0.2,
    max: 4,
    step: 0.05,
  },
}

const DefaultConfiguration: AsteroidConfiguration = {
  ...DefaultAsteroidSceneValues,
  ...DefaultAsteroidValues,
}

assertValidSchema(AsteroidSchema, DefaultConfiguration, 'Asteroid')

export const sanitizeAsteroidNumber = createNumericSanitizer(AsteroidSchema, DefaultConfiguration)
export const AsteroidRangeLabels = numericLabels(AsteroidSchema)
export const AsteroidNumericControls = numericKeysBySection(AsteroidSchema, AsteroidSections)

export function sanitizeAsteroidSettings(input: unknown): AsteroidSettings {
  const {
    axialTilt: _axialTilt,
    sunElevation: _sunElevation,
    sunAscension: _sunAscension,
    ...settings
  } = sanitizeWithSchema(AsteroidSchema, DefaultConfiguration, input)
  return settings
}

export function sanitizeAsteroidSceneSettings(input: unknown): SceneSettings {
  const { axialTilt, sunElevation, sunAscension } = sanitizeWithSchema(
    AsteroidSchema,
    DefaultConfiguration,
    input
  )
  return { axialTilt, sunElevation, sunAscension }
}

export function sanitizeAsteroidPresetSettings(input: unknown): AsteroidConfiguration {
  return { ...sanitizeAsteroidSettings(input), ...sanitizeAsteroidSceneSettings(input) }
}

export function buildAsteroidCliCommand(
  settings: AsteroidSettings,
  camera?: CameraView,
  sceneSettings: SceneSettings = DefaultAsteroidSceneValues
) {
  const sanitizedSettings = sanitizeAsteroidSettings(settings)
  const args = toCliArgs(
    AsteroidSchema,
    { ...sceneSettings, ...sanitizedSettings },
    ['seed']
  )
  if (camera) args.push(...cameraViewCliArgs(camera))
  args.push(
    AsteroidSchema.seed.cliFlag,
    String(sanitizedSettings.seed),
    '--step',
    '1',
    '--count',
    '1'
  )

  return `npm run auto-generate-asteroids -- ${args.join(' ')}`
}

export const AsteroidUiLabels = {
  scene: 'Scene',
  shape: 'Shape',
  craters: 'Large craters',
  surface: 'Surface detail',
  color: 'Color and exposure',
} as const
