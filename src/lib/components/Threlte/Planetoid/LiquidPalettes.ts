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
  // The tropical palette's shape in steel blue: a narrow grey-blue shelf, then a long cool deep.
  water: [
    { r: 98, g: 140, b: 166, position: 0 },
    { r: 66, g: 112, b: 146, position: 0.02 },
    { r: 42, g: 80, b: 120, position: 0.05 },
    { r: 25, g: 50, b: 84, position: 0.4 },
    { r: 14, g: 30, b: 56, position: 1 },
  ],
  // Clear water over pale sand: a soft aqua shelf that shades through teal into a muted deep blue.
  tropical: [
    { r: 78, g: 158, b: 162, position: 0 },
    { r: 44, g: 126, b: 150, position: 0.02 },
    { r: 26, g: 88, b: 128, position: 0.05 },
    { r: 16, g: 54, b: 92, position: 0.4 },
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
