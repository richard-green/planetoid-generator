import { PlanetoidPaletteNames, type PlanetoidPaletteName } from './PlanetoidPalettes'
import { DustCloudPaletteNames, type DustCloudPaletteName } from './DustCloudPalettes'
import { IceCapPaletteNames, type IceCapPaletteName } from './IceCapPalettes'
import { LiquidPaletteNames, type LiquidPaletteName } from './LiquidPalettes'
import {
  AtmospherePaletteNames,
  type AtmospherePaletteName,
} from '../Atmosphere/AtmospherePalettes'
import { type TextureSize } from '../../../types/textureSize'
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
import { clamp } from '../../../utils/math'
import { cameraViewCliArgs, type CameraView } from '../../../utils/cameraView'
import { toRecord } from '../../../utils/sanitize'
import { DefaultSceneValues, SceneSchema, type SceneSettings } from '../SceneSettings'

export const PlanetoidViewModeNames = [
  'mesh',
  'normal',
  'texture',
  'cloudTexture',
  'cloudNormal',
  'lavaTexture',
  'liquidTexture',
] as const
export type PlanetoidViewMode = (typeof PlanetoidViewModeNames)[number]
export const PlanetoidViewModeLabels: Record<PlanetoidViewMode, string> = {
  mesh: '3D',
  normal: 'Normal map',
  texture: 'Texture map',
  cloudTexture: 'Cloud texture map',
  cloudNormal: 'Cloud normal map',
  lavaTexture: 'Lava emission map',
  liquidTexture: 'Lake mask',
}

// Independent cloud layers; each weight is that layer's strength, not a share of a normalised mix.
export const DustCloudStyleNames = ['cumulus', 'stratus', 'cirrus', 'cyclones', 'banks'] as const
export type DustCloudStyle = (typeof DustCloudStyleNames)[number]
export type DustCloudWeights = Record<DustCloudStyle, number>
export const DustCloudStyleLabels: Record<DustCloudStyle, string> = {
  cumulus: 'Cumulus',
  stratus: 'Stratus',
  cirrus: 'Cirrus',
  cyclones: 'Cyclones',
  banks: 'Cloud banks',
}

// Styles from the pre-layered cloud model, still accepted in saved presets and CLI input.
const LegacyDustCloudStyleMapping = {
  wisps: { stratus: 1, cirrus: 0.6 },
  worley: { cumulus: 1 },
  cumulonimbus: { cumulus: 1, stratus: 0.3 },
  storm: { cyclones: 1, stratus: 0.5 },
  stormWorley: { cyclones: 1, cumulus: 1 },
} as const satisfies Record<string, Partial<DustCloudWeights>>
const LegacyDustCloudStyleNames = Object.keys(LegacyDustCloudStyleMapping) as Array<
  keyof typeof LegacyDustCloudStyleMapping
>

export type PlanetoidPresetExcludedKey = 'seed' | 'normalTextureSize' | 'colorTextureSize'

// Asteroid-style surface detail layers; each weight is that layer's strength and each size scales
// that layer's feature size (1 = default, larger = bigger features).
export const SurfaceDetailLayerNames = [
  'rugged',
  'strata',
  'cracks',
  'craterlets',
  'boulders',
  'gravel',
  'flecks',
  'mottling',
  'dunes',
  'wisps',
] as const
export type SurfaceDetailLayer = (typeof SurfaceDetailLayerNames)[number]
export type SurfaceDetailWeights = Record<SurfaceDetailLayer, number>
export type SurfaceDetailSizes = Record<SurfaceDetailLayer, number>
export const SurfaceDetailSizeRange = { min: 0.25, max: 4 } as const
export const SurfaceDetailLayerLabels: Record<SurfaceDetailLayer, string> = {
  rugged: 'Rugged',
  strata: 'Strata',
  cracks: 'Cracks',
  craterlets: 'Craterlets',
  boulders: 'Boulders',
  gravel: 'Gravel',
  flecks: 'Mineral flecks',
  mottling: 'Mottling',
  dunes: 'Dunes',
  wisps: 'Sand wisps',
}

export type PlanetoidSettings = {
  enableCraters: boolean
  enableRidges: boolean
  enableRifts: boolean
  enableVolcanoes: boolean
  enableDustClouds: boolean
  enableSurfaceDetail: boolean
  enableAtmosphere: boolean
  enableIceCaps: boolean
  enableLava: boolean
  lavaCrackCoverage: number
  lavaCrackWidth: number
  lavaCrackScale: number
  lavaLakeCoverage: number
  lavaLakeSize: number
  lavaTemperature: number
  lavaIntensity: number
  lavaCrust: number
  lavaEdgeGlow: number
  lavaCoolColor: string
  lavaHotColor: string
  lavaCoreColor: string
  lavaBloomStrength: number
  lavaBloomRadius: number
  lavaBloomThreshold: number
  enableLiquid: boolean
  liquidPalette: LiquidPaletteName
  liquidColor: string
  liquidCoverage: number
  liquidSize: number
  liquidDepthFalloff: number
  liquidRoughness: number
  liquidShore: number
  liquidSaturation: number
  iceCapCoverage: number
  iceCapEdgeNoise: number
  snowExtent: number
  snowCoverage: number
  iceCapColor: string
  iceCapPalette: IceCapPaletteName
  seed: number
  palette: PlanetoidPaletteName
  surfaceTint: string
  colorScale: number
  tintShadowFloor: number
  swirliness: number
  colorNoiseFrequency: number
  colorNoiseOctaves: number
  colorNoisePersistence: number
  colorNoiseLacunarity: number
  colorSwirlFrequency: number
  colorSwirlOctaves: number
  colorSwirlPersistence: number
  colorSwirlLacunarity: number
  dustCloudCoverage: number
  dustCloudWeights: DustCloudWeights
  dustCloudPalette: DustCloudPaletteName
  dustCloudOpacity: number
  dustCloudElevation: number
  dustCloudFrequency: number
  dustCloudSwirliness: number
  dustCloudCoriolis: number
  dustCloudBanding: number
  dustCloudStormCount: number
  dustCloudStormSize: number
  dustCloudWispiness: number
  dustCloudNormalStrength: number
  dustCloudVolumetric: boolean
  dustCloudVolumeDepth: number
  dustCloudVolumeDensity: number
  dustCloudVolumeEffort: number
  dustCloudVolumeExportEffort: number
  surfaceDetailWeights: SurfaceDetailWeights
  surfaceDetailSizes: SurfaceDetailSizes
  surfaceDetailScale: number
  surfaceDetailStrength: number
  surfaceDetailAlbedo: number
  surfaceDetailStrata: number
  atmospherePalette: AtmospherePaletteName
  atmosphereIntensity: number
  atmosphereThickness: number
  atmosphereDropoff: number
  atmosphereTerminatorWrap: number
  craterCount: number
  craterScale: number
  craterStrength: number
  craterSharpness: number
  craterColorStrength: number
  volcanoCount: number
  volcanoScale: number
  volcanoStrength: number
  volcanoColorStrength: number
  ridgeColorWeight: number
  riftColorWeight: number
  ridgeStrength: number
  ridgeElevation: number
  ridgeFrequency: number
  ridgeSharpness: number
  riftStrength: number
  riftFrequency: number
  riftWidth: number
  riftSharpness: number
  ridgesRiftsBlend: number
  normalTextureSize: TextureSize
  colorTextureSize: TextureSize
  normalStrength: number
  roughness: number
  metalness: number
  largeScale: number
  mediumScale: number
  smallScale: number
  mediumFrequency: number
  smallFrequency: number
  triangleDetail: number
}

export type PlanetoidConfiguration = PlanetoidSettings & SceneSettings

export type PlanetoidPresetSettings = Omit<PlanetoidSettings, PlanetoidPresetExcludedKey>

export type PlanetoidViewSettings = Pick<
  PlanetoidSettings,
  'normalTextureSize' | 'colorTextureSize'
> & {
  autoRotate: boolean
  viewMode: PlanetoidViewMode
}

export const PlanetoidSections = [
  'scene',
  'color',
  'textureResolution',
  'material',
  'iceCaps',
  'lava',
  'liquid',
  'surfaceDetail',
  'dustClouds',
  'atmosphere',
  'craters',
  'volcanoes',
  'ridges',
  'rifts',
  'geometry',
  'export',
] as const
export type PlanetoidSection = (typeof PlanetoidSections)[number]

export type PlanetoidRangeKey = NumericKeys<PlanetoidConfiguration>
export type PlanetoidRangeValues = Pick<PlanetoidConfiguration, PlanetoidRangeKey>

export const DefaultValues: PlanetoidSettings = {
  enableCraters: true,
  enableRidges: false,
  enableRifts: false,
  enableVolcanoes: false,
  enableAtmosphere: false,
  enableDustClouds: false,
  enableSurfaceDetail: false,
  enableIceCaps: false,
  enableLava: false,
  lavaCrackCoverage: 0.55,
  lavaCrackWidth: 1,
  lavaCrackScale: 3,
  lavaLakeCoverage: 0.3,
  lavaLakeSize: 1,
  lavaTemperature: 0.5,
  lavaIntensity: 1.6,
  lavaCrust: 0.8,
  lavaEdgeGlow: 0.15,
  lavaCoolColor: '#ed5916',
  lavaHotColor: '#ffad38',
  lavaCoreColor: '#ffeaad',
  lavaBloomStrength: 1,
  lavaBloomRadius: 0.6,
  lavaBloomThreshold: 0,
  enableLiquid: false,
  liquidPalette: 'water',
  liquidColor: '#ffffff',
  liquidCoverage: 0.4,
  liquidSize: 1,
  liquidDepthFalloff: 1,
  liquidRoughness: 0.12,
  liquidShore: 0.5,
  liquidSaturation: 1,
  iceCapCoverage: 0.18,
  iceCapEdgeNoise: 0.5,
  snowExtent: 0,
  snowCoverage: 0.55,
  iceCapColor: '#ffffff',
  iceCapPalette: 'glacial',
  seed: 1,
  palette: 'rocky',
  surfaceTint: '#ffffff',
  colorScale: 1,
  tintShadowFloor: 0.18,
  swirliness: 1,
  colorNoiseFrequency: 1,
  colorNoiseOctaves: 5,
  colorNoisePersistence: 0.5,
  colorNoiseLacunarity: 2,
  colorSwirlFrequency: 1,
  colorSwirlOctaves: 5,
  colorSwirlPersistence: 0.5,
  colorSwirlLacunarity: 2,
  dustCloudCoverage: 0.4,
  dustCloudWeights: {
    cumulus: 0.8,
    stratus: 0.5,
    cirrus: 0.4,
    cyclones: 0.5,
    banks: 0,
  },
  dustCloudPalette: 'silicate',
  dustCloudOpacity: 0.68,
  dustCloudElevation: 0.15,
  dustCloudFrequency: 1,
  dustCloudSwirliness: 0.65,
  dustCloudCoriolis: 0.8,
  dustCloudBanding: 0.6,
  dustCloudStormCount: 3,
  dustCloudStormSize: 1,
  dustCloudWispiness: 0,
  dustCloudNormalStrength: 1.2,
  dustCloudVolumetric: false,
  dustCloudVolumeDepth: 0.08,
  dustCloudVolumeDensity: 1,
  dustCloudVolumeEffort: 1,
  dustCloudVolumeExportEffort: 3,
  surfaceDetailWeights: {
    rugged: 0.6,
    strata: 0.2,
    cracks: 0.4,
    craterlets: 0.5,
    boulders: 0.3,
    gravel: 0.3,
    flecks: 0.2,
    mottling: 0.3,
    dunes: 0,
    wisps: 0,
  },
  surfaceDetailSizes: {
    rugged: 1,
    strata: 1,
    cracks: 1,
    craterlets: 1,
    boulders: 1,
    gravel: 1,
    flecks: 1,
    mottling: 1,
    dunes: 1,
    wisps: 1,
  },
  surfaceDetailScale: 2,
  surfaceDetailStrength: 1,
  surfaceDetailAlbedo: 1,
  surfaceDetailStrata: 8,
  atmospherePalette: 'terran',
  atmosphereIntensity: 1.2,
  atmosphereThickness: 0.12,
  atmosphereDropoff: 4,
  atmosphereTerminatorWrap: 0.3,
  craterCount: 20,
  craterScale: 1,
  craterStrength: 5,
  craterSharpness: 3.5,
  craterColorStrength: 0.45,
  volcanoCount: 12,
  volcanoScale: 2,
  volcanoStrength: 2,
  volcanoColorStrength: 1.2,
  ridgeStrength: 2,
  ridgeElevation: 2,
  ridgeFrequency: 2.5,
  ridgeSharpness: 2.5,
  ridgeColorWeight: 0.1,
  ridgesRiftsBlend: 0.5,
  riftStrength: 0.75,
  riftFrequency: 1.5,
  riftWidth: 0.05,
  riftSharpness: 2,
  riftColorWeight: 0.25,
  normalTextureSize: 1024,
  colorTextureSize: 1024,
  normalStrength: 1,
  roughness: 0.75,
  metalness: 0.4,
  largeScale: 0.4,
  mediumScale: 0.2,
  smallScale: 0.1,
  mediumFrequency: 1,
  smallFrequency: 4,
  triangleDetail: 15,
}

/** Rewrites legacy style weights (wisps, worley, ...) as layer weights; other input is untouched. */
function migrateLegacyDustCloudWeights(raw: Record<string, unknown>): Record<string, unknown> {
  const legacyNames = LegacyDustCloudStyleNames.filter((name) => name in raw)
  if (legacyNames.length === 0) return raw

  const migrated: Record<string, unknown> = Object.fromEntries(
    DustCloudStyleNames.map((style) => [style, 0])
  )
  for (const name of legacyNames) {
    const weight = raw[name]
    if (typeof weight !== 'number' || !Number.isFinite(weight)) continue
    for (const [style, factor] of Object.entries(LegacyDustCloudStyleMapping[name])) {
      migrated[style] = Math.max(migrated[style] as number, clamp(weight, 0, 1) * factor)
    }
  }
  for (const style of DustCloudStyleNames) {
    if (style in raw) migrated[style] = raw[style]
  }
  return migrated
}

function sanitizeDustCloudWeights(value: unknown, fallback: DustCloudWeights): DustCloudWeights {
  const raw = migrateLegacyDustCloudWeights(toRecord(value))
  if (!DustCloudStyleNames.some((style) => style in raw)) return { ...fallback }

  return Object.fromEntries(
    DustCloudStyleNames.map((style) => {
      const weight = raw[style]
      return [
        style,
        typeof weight === 'number' && Number.isFinite(weight) ? clamp(weight, 0, 1) : 0,
      ]
    })
  ) as DustCloudWeights
}

/** Accepts `cumulus=1,cirrus=0.5` (unlisted layers are 0) or a bare layer name meaning weight 1. Legacy style names are migrated. */
function parseDustCloudWeights(text: string): DustCloudWeights {
  const parsed: Record<string, number> = {}

  // Windows npm/npx shims turn commas into spaces, so accept either as a separator.
  for (const part of text.split(/[\s,]+/).filter(Boolean)) {
    const [name, rawWeight = '1'] = part.split('=').map((token) => token.trim())
    const known =
      DustCloudStyleNames.includes(name as DustCloudStyle) ||
      LegacyDustCloudStyleNames.includes(name as (typeof LegacyDustCloudStyleNames)[number])
    if (!known) {
      throw new Error(
        `Unknown dust-cloud style "${name}". Expected: ${DustCloudStyleNames.join(', ')}`
      )
    }
    const weight = Number(rawWeight)
    if (!Number.isFinite(weight) || weight < 0 || weight > 1) {
      throw new Error(
        `Dust-cloud weight for ${name} must be between 0 and 1. Received: ${rawWeight}`
      )
    }
    parsed[name] = weight
  }

  const migrated = migrateLegacyDustCloudWeights(parsed)
  return Object.fromEntries(
    DustCloudStyleNames.map((style) => [style, (migrated[style] as number | undefined) ?? 0])
  ) as DustCloudWeights
}

function sanitizeSurfaceDetailWeights(
  value: unknown,
  fallback: SurfaceDetailWeights
): SurfaceDetailWeights {
  const raw = toRecord(value)
  if (!SurfaceDetailLayerNames.some((layer) => layer in raw)) return { ...fallback }

  return Object.fromEntries(
    SurfaceDetailLayerNames.map((layer) => {
      const weight = raw[layer]
      return [
        layer,
        typeof weight === 'number' && Number.isFinite(weight) ? clamp(weight, 0, 1) : 0,
      ]
    })
  ) as SurfaceDetailWeights
}

/** Accepts `rugged=1,gravel=0.5` (unlisted layers are 0) or a bare layer name meaning weight 1. */
function parseSurfaceDetailWeights(text: string): SurfaceDetailWeights {
  const weights = Object.fromEntries(
    SurfaceDetailLayerNames.map((layer) => [layer, 0])
  ) as SurfaceDetailWeights

  // Windows npm/npx shims turn commas into spaces, so accept either as a separator.
  for (const part of text.split(/[\s,]+/).filter(Boolean)) {
    const [name, rawWeight = '1'] = part.split('=').map((token) => token.trim())
    if (!SurfaceDetailLayerNames.includes(name as SurfaceDetailLayer)) {
      throw new Error(
        `Unknown surface-detail layer "${name}". Expected: ${SurfaceDetailLayerNames.join(', ')}`
      )
    }
    const weight = Number(rawWeight)
    if (!Number.isFinite(weight) || weight < 0 || weight > 1) {
      throw new Error(
        `Surface-detail weight for ${name} must be between 0 and 1. Received: ${rawWeight}`
      )
    }
    weights[name as SurfaceDetailLayer] = weight
  }

  return weights
}

/** Accepts `rugged=2,gravel=0.5` (unlisted layers keep size 1) or a bare layer name meaning 1. */
function parseSurfaceDetailSizes(text: string): SurfaceDetailSizes {
  const sizes = Object.fromEntries(
    SurfaceDetailLayerNames.map((layer) => [layer, 1])
  ) as SurfaceDetailSizes

  for (const part of text.split(/[\s,]+/).filter(Boolean)) {
    const [name, rawSize = '1'] = part.split('=').map((token) => token.trim())
    if (!SurfaceDetailLayerNames.includes(name as SurfaceDetailLayer)) {
      throw new Error(
        `Unknown surface-detail layer "${name}". Expected: ${SurfaceDetailLayerNames.join(', ')}`
      )
    }
    const size = Number(rawSize)
    const { min, max } = SurfaceDetailSizeRange
    if (!Number.isFinite(size) || size < min || size > max) {
      throw new Error(
        `Surface-detail size for ${name} must be between ${min} and ${max}. Received: ${rawSize}`
      )
    }
    sizes[name as SurfaceDetailLayer] = size
  }

  return sizes
}

function sanitizeSurfaceDetailSizes(
  value: unknown,
  fallback: SurfaceDetailSizes
): SurfaceDetailSizes {
  const raw = toRecord(value)
  const { min, max } = SurfaceDetailSizeRange

  return Object.fromEntries(
    SurfaceDetailLayerNames.map((layer) => {
      const size = raw[layer]
      return [
        layer,
        typeof size === 'number' && Number.isFinite(size) ? clamp(size, min, max) : fallback[layer],
      ]
    })
  ) as SurfaceDetailSizes
}

export const PlanetoidSchema: SettingsSchema<PlanetoidConfiguration, PlanetoidSection> = {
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
  palette: {
    kind: 'enum',
    label: 'Palette',
    cliFlag: '--palette',
    section: 'color',
    options: PlanetoidPaletteNames,
  },
  surfaceTint: {
    kind: 'color',
    label: 'Surface tint',
    cliFlag: '--surface-tint',
    section: 'color',
  },
  colorScale: {
    kind: 'number',
    label: 'Color scale',
    cliFlag: '--color-scale',
    section: 'color',
    min: 0,
    max: 2,
    step: 0.1,
  },
  tintShadowFloor: {
    kind: 'number',
    label: 'Tint shadow floor',
    cliFlag: '--tint-shadow-floor',
    section: 'color',
    min: 0,
    max: 0.8,
    step: 0.01,
  },
  swirliness: {
    kind: 'number',
    label: 'Swirliness',
    cliFlag: '--swirliness',
    section: 'color',
    min: 0,
    max: 2,
    step: 0.05,
  },
  colorNoiseFrequency: {
    kind: 'number',
    label: 'Color noise frequency',
    cliFlag: '--color-noise-frequency',
    section: 'color',
    min: 0.1,
    max: 4,
    step: 0.05,
  },
  colorNoiseOctaves: {
    kind: 'number',
    label: 'Color noise octaves',
    cliFlag: '--color-noise-octaves',
    section: 'color',
    min: 1,
    max: 8,
    step: 1,
    integer: true,
  },
  colorNoisePersistence: {
    kind: 'number',
    label: 'Color noise persistence',
    cliFlag: '--color-noise-persistence',
    section: 'color',
    min: 0,
    max: 1,
    step: 0.05,
  },
  colorNoiseLacunarity: {
    kind: 'number',
    label: 'Color noise lacunarity',
    cliFlag: '--color-noise-lacunarity',
    section: 'color',
    min: 1,
    max: 3,
    step: 0.05,
  },
  colorSwirlFrequency: {
    kind: 'number',
    label: 'Color swirl frequency',
    cliFlag: '--color-swirl-frequency',
    section: 'color',
    min: 0.1,
    max: 4,
    step: 0.05,
  },
  colorSwirlOctaves: {
    kind: 'number',
    label: 'Color swirl octaves',
    cliFlag: '--color-swirl-octaves',
    section: 'color',
    min: 1,
    max: 8,
    step: 1,
    integer: true,
  },
  colorSwirlPersistence: {
    kind: 'number',
    label: 'Color swirl persistence',
    cliFlag: '--color-swirl-persistence',
    section: 'color',
    min: 0,
    max: 1,
    step: 0.05,
  },
  colorSwirlLacunarity: {
    kind: 'number',
    label: 'Color swirl lacunarity',
    cliFlag: '--color-swirl-lacunarity',
    section: 'color',
    min: 1,
    max: 3,
    step: 0.05,
  },
  normalTextureSize: {
    kind: 'textureSize',
    label: 'Normal texture size',
    cliFlag: '--normal-texture-size',
    section: 'textureResolution',
  },
  colorTextureSize: {
    kind: 'textureSize',
    label: 'Color texture size',
    cliFlag: '--color-texture-size',
    section: 'textureResolution',
  },
  normalStrength: {
    kind: 'number',
    label: 'Normal strength',
    cliFlag: '--normal-strength',
    section: 'material',
    min: 0,
    max: 10,
    step: 0.1,
  },
  roughness: {
    kind: 'number',
    label: 'Roughness',
    cliFlag: '--roughness',
    section: 'material',
    min: 0,
    max: 1,
    step: 0.1,
  },
  metalness: {
    kind: 'number',
    label: 'Metalness',
    cliFlag: '--metalness',
    section: 'material',
    min: 0,
    max: 1,
    step: 0.1,
  },
  enableIceCaps: {
    kind: 'boolean',
    label: 'Ice caps',
    cliFlag: '--ice-caps-enabled',
    section: 'iceCaps',
    togglesSection: true,
  },
  iceCapPalette: {
    kind: 'enum',
    label: 'Ice palette',
    cliFlag: '--ice-cap-palette',
    section: 'iceCaps',
    options: IceCapPaletteNames,
  },
  iceCapColor: { kind: 'color', label: 'Ice tint', cliFlag: '--ice-cap-color', section: 'iceCaps' },
  iceCapCoverage: {
    kind: 'number',
    label: 'Ice-cap coverage',
    cliFlag: '--ice-cap-coverage',
    section: 'iceCaps',
    min: 0,
    max: 1,
    step: 0.01,
  },
  iceCapEdgeNoise: {
    kind: 'number',
    label: 'Ice-cap edge breakup',
    cliFlag: '--ice-cap-edge-noise',
    section: 'iceCaps',
    min: 0,
    max: 1,
    step: 0.05,
  },
  snowExtent: {
    kind: 'number',
    label: 'Snow extent',
    cliFlag: '--snow-extent',
    section: 'iceCaps',
    min: 0,
    max: 0.5,
    step: 0.01,
  },
  snowCoverage: {
    kind: 'number',
    label: 'Snow coverage',
    cliFlag: '--snow-coverage',
    section: 'iceCaps',
    min: 0,
    max: 1,
    step: 0.05,
  },
  enableSurfaceDetail: {
    kind: 'boolean',
    label: 'Surface detail',
    cliFlag: '--surface-detail-enabled',
    section: 'surfaceDetail',
    togglesSection: true,
  },
  surfaceDetailWeights: {
    kind: 'custom',
    label: 'Detail layers',
    cliFlag: '--surface-detail-weights',
    cliHint: '<layer=weight,...>',
    section: 'surfaceDetail',
    sanitize: sanitizeSurfaceDetailWeights,
    formatCli: (weights) =>
      SurfaceDetailLayerNames.map((layer) => `${layer}=${weights[layer]}`).join(','),
    parseCli: parseSurfaceDetailWeights,
  },
  surfaceDetailSizes: {
    kind: 'custom',
    label: 'Detail layer sizes',
    cliFlag: '--surface-detail-sizes',
    cliHint: '<layer=size,...>',
    section: 'surfaceDetail',
    sanitize: sanitizeSurfaceDetailSizes,
    formatCli: (sizes) =>
      SurfaceDetailLayerNames.map((layer) => `${layer}=${sizes[layer]}`).join(','),
    parseCli: parseSurfaceDetailSizes,
  },
  surfaceDetailScale: {
    kind: 'number',
    label: 'Detail scale',
    cliFlag: '--surface-detail-scale',
    section: 'surfaceDetail',
    min: 0.25,
    max: 8,
    step: 0.25,
  },
  surfaceDetailStrength: {
    kind: 'number',
    label: 'Detail relief',
    cliFlag: '--surface-detail-strength',
    section: 'surfaceDetail',
    min: 0,
    max: 3,
    step: 0.05,
  },
  surfaceDetailAlbedo: {
    kind: 'number',
    label: 'Detail colour',
    cliFlag: '--surface-detail-albedo',
    section: 'surfaceDetail',
    min: 0,
    max: 2,
    step: 0.05,
  },
  surfaceDetailStrata: {
    kind: 'number',
    label: 'Strata frequency',
    cliFlag: '--surface-detail-strata',
    section: 'surfaceDetail',
    min: 1,
    max: 24,
    step: 0.5,
  },
  enableLava: {
    kind: 'boolean',
    label: 'Lava',
    cliFlag: '--lava-enabled',
    section: 'lava',
    togglesSection: true,
  },
  lavaCrackCoverage: {
    kind: 'number',
    label: 'Crack coverage',
    cliFlag: '--lava-crack-coverage',
    section: 'lava',
    min: 0,
    max: 1,
    step: 0.01,
  },
  lavaCrackWidth: {
    kind: 'number',
    label: 'Crack width',
    cliFlag: '--lava-crack-width',
    section: 'lava',
    min: 0.25,
    max: 3,
    step: 0.05,
  },
  lavaCrackScale: {
    kind: 'number',
    label: 'Crack scale',
    cliFlag: '--lava-crack-scale',
    section: 'lava',
    min: 0.5,
    max: 8,
    step: 0.1,
  },
  lavaLakeCoverage: {
    kind: 'number',
    label: 'Lake coverage',
    cliFlag: '--lava-lake-coverage',
    section: 'lava',
    min: 0,
    max: 1,
    step: 0.01,
  },
  lavaLakeSize: {
    kind: 'number',
    label: 'Lake size',
    cliFlag: '--lava-lake-size',
    section: 'lava',
    min: 0.25,
    max: 4,
    step: 0.05,
  },
  lavaTemperature: {
    kind: 'number',
    label: 'Temperature',
    cliFlag: '--lava-temperature',
    section: 'lava',
    min: 0,
    max: 1,
    step: 0.01,
  },
  lavaIntensity: {
    kind: 'number',
    label: 'Glow intensity',
    cliFlag: '--lava-intensity',
    section: 'lava',
    min: 0,
    max: 4,
    step: 0.05,
  },
  lavaCrust: {
    kind: 'number',
    label: 'Crust darkening',
    cliFlag: '--lava-crust',
    section: 'lava',
    min: 0,
    max: 1,
    step: 0.01,
  },
  lavaEdgeGlow: {
    kind: 'number',
    label: 'Edge glow',
    cliFlag: '--lava-edge-glow',
    section: 'lava',
    min: 0,
    max: 1,
    step: 0.01,
  },
  lavaCoolColor: {
    kind: 'color',
    label: 'Cooling lava',
    cliFlag: '--lava-cool-color',
    section: 'lava',
  },
  lavaBloomStrength: {
    kind: 'number',
    label: 'Bloom strength',
    cliFlag: '--lava-bloom-strength',
    section: 'lava',
    min: 0,
    max: 4,
    step: 0.05,
  },
  lavaBloomRadius: {
    kind: 'number',
    label: 'Bloom radius',
    cliFlag: '--lava-bloom-radius',
    section: 'lava',
    min: 0,
    max: 1,
    step: 0.01,
  },
  lavaBloomThreshold: {
    kind: 'number',
    label: 'Bloom threshold',
    cliFlag: '--lava-bloom-threshold',
    section: 'lava',
    min: 0,
    max: 2,
    step: 0.01,
  },
  lavaHotColor: { kind: 'color', label: 'Hot lava', cliFlag: '--lava-hot-color', section: 'lava' },
  lavaCoreColor: {
    kind: 'color',
    label: 'Hottest lava',
    cliFlag: '--lava-core-color',
    section: 'lava',
  },
  enableLiquid: {
    kind: 'boolean',
    label: 'Lakes',
    cliFlag: '--lakes-enabled',
    section: 'liquid',
    togglesSection: true,
  },
  liquidPalette: {
    kind: 'enum',
    label: 'Liquid',
    cliFlag: '--liquid-palette',
    section: 'liquid',
    options: LiquidPaletteNames,
  },
  liquidColor: {
    kind: 'color',
    label: 'Liquid tint',
    cliFlag: '--liquid-color',
    section: 'liquid',
  },
  liquidCoverage: {
    kind: 'number',
    label: 'Lake coverage',
    cliFlag: '--liquid-coverage',
    section: 'liquid',
    min: 0,
    max: 1,
    step: 0.01,
  },
  liquidSize: {
    kind: 'number',
    label: 'Lake size',
    cliFlag: '--liquid-size',
    section: 'liquid',
    min: 0.25,
    max: 4,
    step: 0.05,
  },
  liquidDepthFalloff: {
    kind: 'number',
    label: 'Depth falloff',
    cliFlag: '--liquid-depth-falloff',
    section: 'liquid',
    min: 0.1,
    max: 4,
    step: 0.05,
  },
  liquidRoughness: {
    kind: 'number',
    label: 'Surface roughness',
    cliFlag: '--liquid-roughness',
    section: 'liquid',
    min: 0,
    max: 1,
    step: 0.01,
  },
  liquidShore: {
    kind: 'number',
    label: 'Wet shore',
    cliFlag: '--liquid-shore',
    section: 'liquid',
    min: 0,
    max: 1,
    step: 0.01,
  },
  liquidSaturation: {
    kind: 'number',
    label: 'Saturation',
    cliFlag: '--liquid-saturation',
    section: 'liquid',
    min: 0,
    max: 2,
    step: 0.05,
  },
  enableDustClouds: {
    kind: 'boolean',
    label: 'Dust clouds',
    cliFlag: '--dust-clouds-enabled',
    section: 'dustClouds',
    togglesSection: true,
  },
  dustCloudPalette: {
    kind: 'enum',
    label: 'Cloud palette',
    cliFlag: '--dust-cloud-palette',
    section: 'dustClouds',
    options: DustCloudPaletteNames,
  },
  dustCloudWeights: {
    kind: 'custom',
    label: 'Cloud formation',
    cliFlag: '--dust-cloud-weights',
    cliHint: '<style=weight,...>',
    section: 'dustClouds',
    sanitize: sanitizeDustCloudWeights,
    formatCli: (weights) =>
      DustCloudStyleNames.map((style) => `${style}=${weights[style]}`).join(','),
    parseCli: parseDustCloudWeights,
  },
  dustCloudCoverage: {
    kind: 'number',
    label: 'Dust-cloud coverage',
    cliFlag: '--dust-cloud-coverage',
    section: 'dustClouds',
    min: 0,
    max: 1,
    step: 0.05,
  },
  dustCloudOpacity: {
    kind: 'number',
    label: 'Dust-cloud opacity',
    cliFlag: '--dust-cloud-opacity',
    section: 'dustClouds',
    min: 0,
    max: 1,
    step: 0.05,
  },
  dustCloudElevation: {
    kind: 'number',
    label: 'Dust-cloud elevation',
    cliFlag: '--dust-cloud-elevation',
    section: 'dustClouds',
    min: 0.01,
    max: 1,
    step: 0.01,
  },
  dustCloudFrequency: {
    kind: 'number',
    label: 'Dust-cloud frequency',
    cliFlag: '--dust-cloud-frequency',
    section: 'dustClouds',
    min: 0.25,
    max: 4,
    step: 0.05,
  },
  dustCloudSwirliness: {
    kind: 'number',
    label: 'Dust-cloud swirliness',
    cliFlag: '--dust-cloud-swirliness',
    section: 'dustClouds',
    min: 0,
    max: 2,
    step: 0.05,
  },
  dustCloudCoriolis: {
    kind: 'number',
    label: 'Coriolis strength',
    cliFlag: '--dust-cloud-coriolis',
    section: 'dustClouds',
    min: 0,
    max: 2,
    step: 0.05,
  },
  dustCloudBanding: {
    kind: 'number',
    label: 'Circulation banding',
    cliFlag: '--dust-cloud-banding',
    section: 'dustClouds',
    min: 0,
    max: 1,
    step: 0.05,
  },
  dustCloudStormCount: {
    kind: 'number',
    label: 'Cyclone count',
    cliFlag: '--dust-cloud-storm-count',
    section: 'dustClouds',
    min: 0,
    max: 8,
    step: 1,
    integer: true,
  },
  dustCloudStormSize: {
    kind: 'number',
    label: 'Cyclone size',
    cliFlag: '--dust-cloud-storm-size',
    section: 'dustClouds',
    min: 0.4,
    max: 2,
    step: 0.05,
  },
  dustCloudWispiness: {
    kind: 'number',
    label: 'Wispiness',
    cliFlag: '--dust-cloud-wispiness',
    section: 'dustClouds',
    min: 0,
    max: 1,
    step: 0.01,
  },
  dustCloudNormalStrength: {
    kind: 'number',
    label: 'Dust-cloud relief',
    cliFlag: '--dust-cloud-normal-strength',
    section: 'dustClouds',
    min: 0,
    max: 3,
    step: 0.05,
  },
  dustCloudVolumetric: {
    kind: 'boolean',
    label: 'Volumetric clouds (experimental)',
    cliFlag: '--dust-cloud-volumetric',
    section: 'dustClouds',
  },
  dustCloudVolumeDepth: {
    kind: 'number',
    label: 'Volume depth',
    cliFlag: '--dust-cloud-volume-depth',
    section: 'dustClouds',
    min: 0.01,
    max: 0.3,
    step: 0.01,
  },
  dustCloudVolumeDensity: {
    kind: 'number',
    label: 'Volume density',
    cliFlag: '--dust-cloud-volume-density',
    section: 'dustClouds',
    min: 0.1,
    max: 4,
    step: 0.05,
  },
  dustCloudVolumeEffort: {
    kind: 'number',
    label: 'Volume effort (preview)',
    cliFlag: '--dust-cloud-volume-effort',
    section: 'dustClouds',
    min: 0.25,
    max: 4,
    step: 0.25,
  },
  dustCloudVolumeExportEffort: {
    kind: 'number',
    label: 'Volume effort (export)',
    cliFlag: '--dust-cloud-volume-export-effort',
    section: 'dustClouds',
    min: 0.25,
    max: 4,
    step: 0.25,
  },
  enableAtmosphere: {
    kind: 'boolean',
    label: 'Atmosphere',
    cliFlag: '--atmosphere-enabled',
    section: 'atmosphere',
    togglesSection: true,
  },
  atmospherePalette: {
    kind: 'enum',
    label: 'Atmosphere palette',
    cliFlag: '--atmosphere-palette',
    section: 'atmosphere',
    options: AtmospherePaletteNames,
  },
  atmosphereIntensity: {
    kind: 'number',
    label: 'Atmosphere intensity',
    cliFlag: '--atmosphere-intensity',
    section: 'atmosphere',
    min: 0,
    max: 5,
    step: 0.05,
  },
  atmosphereThickness: {
    kind: 'number',
    label: 'Atmosphere thickness',
    cliFlag: '--atmosphere-thickness',
    section: 'atmosphere',
    min: 0.01,
    max: 1,
    step: 0.01,
  },
  atmosphereDropoff: {
    kind: 'number',
    label: 'Atmosphere drop-off',
    cliFlag: '--atmosphere-dropoff',
    section: 'atmosphere',
    min: 0.25,
    max: 16,
    step: 0.25,
  },
  atmosphereTerminatorWrap: {
    kind: 'number',
    label: 'Terminator wrap',
    cliFlag: '--atmosphere-terminator-wrap',
    section: 'atmosphere',
    min: 0,
    max: 1,
    step: 0.05,
  },
  enableCraters: {
    kind: 'boolean',
    label: 'Craters',
    cliFlag: '--craters-enabled',
    section: 'craters',
    togglesSection: true,
  },
  craterCount: {
    kind: 'number',
    label: 'Crater count',
    cliFlag: '--crater-count',
    section: 'craters',
    min: 0,
    max: 96,
    step: 1,
    integer: true,
  },
  craterScale: {
    kind: 'number',
    label: 'Crater scale',
    cliFlag: '--crater-scale',
    section: 'craters',
    min: 0.25,
    max: 3,
    step: 0.05,
  },
  craterStrength: {
    kind: 'number',
    label: 'Crater strength',
    cliFlag: '--crater-strength',
    section: 'craters',
    min: 0,
    max: 10,
    step: 0.1,
  },
  craterSharpness: {
    kind: 'number',
    label: 'Crater sharpness',
    cliFlag: '--crater-sharpness',
    section: 'craters',
    min: 0.5,
    max: 8,
    step: 0.1,
  },
  craterColorStrength: {
    kind: 'number',
    label: 'Crater color',
    cliFlag: '--crater-color',
    section: 'craters',
    min: 0,
    max: 3,
    step: 0.05,
  },
  enableVolcanoes: {
    kind: 'boolean',
    label: 'Volcanoes',
    cliFlag: '--volcanoes-enabled',
    section: 'volcanoes',
    togglesSection: true,
  },
  volcanoCount: {
    kind: 'number',
    label: 'Volcano count',
    cliFlag: '--volcano-count',
    section: 'volcanoes',
    min: 0,
    max: 80,
    step: 1,
    integer: true,
  },
  volcanoScale: {
    kind: 'number',
    label: 'Volcano scale',
    cliFlag: '--volcano-scale',
    section: 'volcanoes',
    min: 0.35,
    max: 2.5,
    step: 0.05,
  },
  volcanoStrength: {
    kind: 'number',
    label: 'Volcano strength',
    cliFlag: '--volcano-strength',
    section: 'volcanoes',
    min: 0,
    max: 3,
    step: 0.05,
  },
  volcanoColorStrength: {
    kind: 'number',
    label: 'Volcano color',
    cliFlag: '--volcano-color',
    section: 'volcanoes',
    min: 0,
    max: 2.5,
    step: 0.05,
  },
  enableRidges: {
    kind: 'boolean',
    label: 'Ridges',
    cliFlag: '--ridges-enabled',
    section: 'ridges',
    togglesSection: true,
  },
  ridgeStrength: {
    kind: 'number',
    label: 'Ridge strength',
    cliFlag: '--ridge-strength',
    section: 'ridges',
    min: 0,
    max: 2,
    step: 0.05,
  },
  ridgeElevation: {
    kind: 'number',
    label: 'Ridge elevation',
    cliFlag: '--ridge-elevation',
    section: 'ridges',
    min: 0,
    max: 4,
    step: 0.1,
  },
  ridgeFrequency: {
    kind: 'number',
    label: 'Ridge frequency',
    cliFlag: '--ridge-frequency',
    section: 'ridges',
    min: 0.5,
    max: 8,
    step: 0.1,
  },
  ridgeSharpness: {
    kind: 'number',
    label: 'Ridge sharpness',
    cliFlag: '--ridge-sharpness',
    section: 'ridges',
    min: 0.5,
    max: 8,
    step: 0.05,
  },
  ridgeColorWeight: {
    kind: 'number',
    label: 'Ridge color weight',
    cliFlag: '--ridge-color-weight',
    section: 'ridges',
    min: 0,
    max: 4,
    step: 0.05,
  },
  ridgesRiftsBlend: {
    kind: 'number',
    label: 'Ridges/rifts blend',
    cliFlag: '--ridges-rifts-blend',
    section: 'ridges',
    min: 0,
    max: 1,
    step: 0.05,
  },
  enableRifts: {
    kind: 'boolean',
    label: 'Rifts',
    cliFlag: '--rifts-enabled',
    section: 'rifts',
    togglesSection: true,
  },
  riftStrength: {
    kind: 'number',
    label: 'Rift strength',
    cliFlag: '--rift-strength',
    section: 'rifts',
    min: 0,
    max: 2,
    step: 0.05,
  },
  riftFrequency: {
    kind: 'number',
    label: 'Rift frequency',
    cliFlag: '--rift-frequency',
    section: 'rifts',
    min: 0.5,
    max: 12,
    step: 0.1,
  },
  riftWidth: {
    kind: 'number',
    label: 'Rift width',
    cliFlag: '--rift-width',
    section: 'rifts',
    min: 0.01,
    max: 0.25,
    step: 0.01,
  },
  riftSharpness: {
    kind: 'number',
    label: 'Rift sharpness',
    cliFlag: '--rift-sharpness',
    section: 'rifts',
    min: 0.5,
    max: 6,
    step: 0.05,
  },
  riftColorWeight: {
    kind: 'number',
    label: 'Rift color weight',
    cliFlag: '--rift-color-weight',
    section: 'rifts',
    min: 0,
    max: 4,
    step: 0.05,
  },
  largeScale: {
    kind: 'number',
    label: 'Large-scale',
    cliFlag: '--large-scale',
    section: 'geometry',
    min: 0,
    max: 2,
    step: 0.1,
  },
  mediumScale: {
    kind: 'number',
    label: 'Medium-scale',
    cliFlag: '--medium-scale',
    section: 'geometry',
    min: 0,
    max: 2,
    step: 0.1,
  },
  smallScale: {
    kind: 'number',
    label: 'Small-scale',
    cliFlag: '--small-scale',
    section: 'geometry',
    min: 0,
    max: 2,
    step: 0.1,
  },
  mediumFrequency: {
    kind: 'number',
    label: 'Medium frequency',
    cliFlag: '--medium-frequency',
    section: 'geometry',
    min: 0.1,
    max: 5,
    step: 0.1,
  },
  smallFrequency: {
    kind: 'number',
    label: 'Small frequency',
    cliFlag: '--small-frequency',
    section: 'geometry',
    min: 1,
    max: 20,
    step: 0.1,
  },
  triangleDetail: {
    kind: 'number',
    label: 'Triangle detail',
    cliFlag: '--triangle-detail',
    section: 'geometry',
    min: 1,
    max: 40,
    step: 1,
    integer: true,
  },
}

const DefaultConfiguration: PlanetoidConfiguration = { ...DefaultSceneValues, ...DefaultValues }

assertValidSchema(PlanetoidSchema, DefaultConfiguration, 'Planetoid')

export const sanitizePlanetoidNumber = createNumericSanitizer(PlanetoidSchema, DefaultConfiguration)
export const PlanetoidRangeLabels = numericLabels(PlanetoidSchema)
export const PlanetoidNumericControls = numericKeysBySection(PlanetoidSchema, PlanetoidSections)

export function sanitizePlanetoidSettings(input: unknown): PlanetoidSettings {
  const raw = toRecord(input)
  const legacyStyle = raw.dustCloudStyle
  const migratedRaw =
    raw.dustCloudWeights === undefined &&
    typeof legacyStyle === 'string' &&
    (DustCloudStyleNames.includes(legacyStyle as DustCloudStyle) ||
      LegacyDustCloudStyleNames.includes(legacyStyle as (typeof LegacyDustCloudStyleNames)[number]))
      ? { ...raw, dustCloudWeights: { [legacyStyle]: 1 } }
      : raw

  const {
    axialTilt: _axialTilt,
    sunElevation: _sunElevation,
    sunAscension: _sunAscension,
    exportSize: _exportSize,
    fitToFrame: _fitToFrame,
    ...settings
  } = sanitizeWithSchema(PlanetoidSchema, DefaultConfiguration, migratedRaw)
  return settings
}

export function toPlanetoidPresetSettings(settings: PlanetoidSettings): PlanetoidPresetSettings {
  const {
    seed: _seed,
    normalTextureSize: _normalTextureSize,
    colorTextureSize: _colorTextureSize,
    ...presetSettings
  } = settings

  return presetSettings
}

export function sanitizePlanetoidPresetSettings(input: unknown): PlanetoidPresetSettings {
  const settings = sanitizePlanetoidSettings(input)
  return toPlanetoidPresetSettings(settings)
}

export function mergePlanetoidPresetSettings(
  currentSettings: PlanetoidSettings,
  presetSettings: PlanetoidPresetSettings
): PlanetoidSettings {
  return sanitizePlanetoidSettings({
    ...currentSettings,
    ...presetSettings,
  })
}

export function buildPlanetoidCliCommand(
  settings: PlanetoidSettings,
  exportTextures: boolean,
  camera?: CameraView,
  sceneSettings: SceneSettings = DefaultSceneValues
) {
  const args = toCliArgs(
    PlanetoidSchema,
    { ...sceneSettings, ...sanitizePlanetoidSettings(settings) },
    ['seed']
  )
  if (exportTextures) args.push('--export-textures')
  else if (camera) args.push(...cameraViewCliArgs(camera, sceneSettings.fitToFrame))
  args.push(PlanetoidSchema.seed.cliFlag, '1', '--step', '1', '--count', '1')

  return `npm run auto-generate-planetoids -- ${args.join(' ')}`
}

export const PlanetoidUiLabels = {
  scene: 'Scene',
  viewMode: 'View mode',
  texture: 'Texture',
  baseTexture: 'Base texture',
  textureResolution: 'Texture resolution',
  material: 'Material',
  properties: 'Properties',
  features: 'Features',
  surfaceDetailLayers: 'Surface detail layers',
  geometry: 'Geometry',
  deformation: 'Deformation',
} as const
