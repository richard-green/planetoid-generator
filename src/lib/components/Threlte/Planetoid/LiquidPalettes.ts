import type { Palette } from '../../../types/palette'

export const LiquidPaletteNames = ['water', 'tropical', 'ammonia', 'acid', 'methane'] as const
export type LiquidPaletteName = (typeof LiquidPaletteNames)[number]

export const LiquidPaletteLabels: Record<LiquidPaletteName, string> = {
  water: 'Water',
  tropical: 'Tropical',
  ammonia: 'Ammonia',
  acid: 'Acid',
  methane: 'Methane',
}

// Position 0 is the shallows at the shore, 1 the deepest water.
export const LiquidPalettes: Record<LiquidPaletteName, Palette> = {
  water: [
    { r: 92, g: 168, b: 176, position: 0 },
    { r: 32, g: 104, b: 142, position: 0.35 },
    { r: 13, g: 48, b: 92, position: 0.7 },
    { r: 6, g: 20, b: 48, position: 1 },
  ],
  // Clear water over pale sand: a soft aqua shelf that shades through teal into a muted deep blue.
  tropical: [
    { r: 120, g: 178, b: 170, position: 0 },
    { r: 78, g: 158, b: 162, position: 0.2 },
    { r: 44, g: 126, b: 150, position: 0.4 },
    { r: 26, g: 88, b: 128, position: 0.6 },
    { r: 16, g: 54, b: 92, position: 0.8 },
    { r: 10, g: 34, b: 64, position: 1 },
  ],
  ammonia: [
    { r: 196, g: 226, b: 214, position: 0 },
    { r: 124, g: 190, b: 188, position: 0.35 },
    { r: 52, g: 122, b: 134, position: 0.7 },
    { r: 22, g: 62, b: 76, position: 1 },
  ],
  acid: [
    { r: 214, g: 222, b: 96, position: 0 },
    { r: 158, g: 186, b: 44, position: 0.35 },
    { r: 86, g: 116, b: 22, position: 0.7 },
    { r: 40, g: 56, b: 12, position: 1 },
  ],
  methane: [
    { r: 122, g: 98, b: 62, position: 0 },
    { r: 72, g: 54, b: 34, position: 0.35 },
    { r: 32, g: 24, b: 15, position: 0.7 },
    { r: 12, g: 9, b: 6, position: 1 },
  ],
}
