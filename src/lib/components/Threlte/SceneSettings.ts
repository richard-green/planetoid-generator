import type { SettingsSchema } from '../../types/settingsSchema'
import { sanitizeWithSchema } from '../../types/settingsSchema'

/** Scene PNG export: the output's side in pixels, and whether the body is zoomed to fill it. */
export type ExportSettings = {
  exportSize: number
  fitToFrame: boolean
}

export const DefaultExportValues: ExportSettings = {
  exportSize: 2048,
  fitToFrame: true,
}

export const ExportSchema: SettingsSchema<ExportSettings, 'export'> = {
  exportSize: {
    kind: 'number',
    label: 'Export size (px)',
    cliFlag: '--export-size',
    section: 'export',
    min: 256,
    max: 8192,
    step: 64,
    integer: true,
  },
  fitToFrame: {
    kind: 'boolean',
    label: 'Fit body to frame',
    cliFlag: '--fit-to-frame',
    section: 'export',
  },
}

export type SceneSettings = {
  axialTilt: number
  sunElevation: number
  sunAscension: number
} & ExportSettings

export const DefaultSceneValues: SceneSettings = {
  axialTilt: 0,
  sunElevation: 10,
  sunAscension: -70,
  ...DefaultExportValues,
}

export const SceneSchema: SettingsSchema<SceneSettings, 'scene' | 'export'> = {
  ...ExportSchema,
  axialTilt: {
    kind: 'number',
    label: 'Axial tilt (degrees)',
    cliFlag: '--axial-tilt',
    section: 'scene',
    min: -180,
    max: 180,
    step: 1,
  },
  sunElevation: {
    kind: 'number',
    label: 'Sun elevation (degrees)',
    cliFlag: '--sun-elevation',
    section: 'scene',
    min: -90,
    max: 90,
    step: 1,
  },
  sunAscension: {
    kind: 'number',
    label: 'Sun ascension (degrees)',
    cliFlag: '--sun-ascension',
    section: 'scene',
    min: -180,
    max: 180,
    step: 1,
  },
}

export function sanitizeSceneSettings(input: unknown): SceneSettings {
  return sanitizeWithSchema(SceneSchema, DefaultSceneValues, input)
}

export function sunPosition(elevation: number, ascension: number): [number, number, number] {
  const elevationRadians = (elevation * Math.PI) / 180
  const ascensionRadians = (ascension * Math.PI) / 180
  const distance = Math.sqrt(30)
  const horizontal = distance * Math.cos(elevationRadians)
  return [
    horizontal * Math.sin(ascensionRadians),
    distance * Math.sin(elevationRadians),
    horizontal * Math.cos(ascensionRadians),
  ]
}
