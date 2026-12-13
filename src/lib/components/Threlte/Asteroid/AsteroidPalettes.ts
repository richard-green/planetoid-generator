import type { Palette } from '../../../types/palette'

export const AsteroidPaletteNames = [
  'neutral',
  'sTypeSilicate',
  'cTypeCarbon',
  'mTypeMetal',
  'vTypeBasalt',
  'dTypeRed',
  'cometIce',
  'enhancedFalseColor',
] as const

export type AsteroidPaletteName = (typeof AsteroidPaletteNames)[number]

/**
 * Only the hue relationships matter: `base` is old, space-weathered surface, `accent` the regional
 * patches and `fresh` newly exposed material on slopes and crater rims. Each colour is
 * normalised to equal luminance in the shader, and `albedo` scales overall brightness.
 */
export type AsteroidPalette = {
  base: string
  accent: string
  fresh: string
  albedo: number
}

export const AsteroidPalettes: Record<AsteroidPaletteName, AsteroidPalette> = {
  neutral: { base: '#8a8884', accent: '#8a8884', fresh: '#8a8884', albedo: 1 },
  sTypeSilicate: { base: '#8c7d70', accent: '#a07858', fresh: '#7f90a6', albedo: 1.15 },
  cTypeCarbon: { base: '#6f6f71', accent: '#6c665f', fresh: '#7a8088', albedo: 0.55 },
  mTypeMetal: { base: '#8b8b8a', accent: '#938779', fresh: '#9aa1a9', albedo: 1.1 },
  vTypeBasalt: { base: '#a29a8f', accent: '#b8885c', fresh: '#9cb1b9', albedo: 1.5 },
  dTypeRed: { base: '#6b5549', accent: '#8d4b2f', fresh: '#5f6c7b', albedo: 0.45 },
  cometIce: { base: '#4f4f52', accent: '#5b4b45', fresh: '#b9d5ea', albedo: 0.7 },
  enhancedFalseColor: { base: '#7b6f74', accent: '#bb6a46', fresh: '#6a8fd4', albedo: 1.1 },
}

function hexToByteColor(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16)
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 }
}

/** Swatch strips for the palette picker: base, regional accent, base, fresh. */
export const AsteroidPalettePreviews = Object.fromEntries(
  AsteroidPaletteNames.map((name) => {
    const { base, accent, fresh } = AsteroidPalettes[name]
    return [name, [base, accent, base, fresh].map(hexToByteColor)]
  })
) as Record<AsteroidPaletteName, Palette>
