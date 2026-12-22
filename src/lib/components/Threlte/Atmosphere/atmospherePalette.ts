import { Vector3 } from 'three'
import { getPalettePosition, type Palette } from '../../../types/palette'

export const MAX_ATMOSPHERE_PALETTE_SIZE = 8

/**
 * GLSL for the atmosphere's colour by sun height, shared by the atmosphere shell and anything lit
 * through it (the volumetric clouds), so both pick the same colour at the same place.
 */
export const atmospherePaletteGlsl = /* glsl */ `
  vec3 atmospherePaletteColor(
    float amount,
    int paletteSize,
    vec3 palette[${MAX_ATMOSPHERE_PALETTE_SIZE}],
    float positions[${MAX_ATMOSPHERE_PALETTE_SIZE}]
  ) {
    int size = max(2, min(paletteSize, ${MAX_ATMOSPHERE_PALETTE_SIZE}));
    float position = clamp(amount, 0.0, 1.0);
    vec3 first = palette[0];
    vec3 second = palette[1];
    float startPosition = positions[0];
    float endPosition = positions[1];

    for (int i = 0; i < ${MAX_ATMOSPHERE_PALETTE_SIZE - 1}; i++) {
      if (i >= size - 1) break;
      float nextPosition = positions[i + 1];
      if (position < nextPosition) break;
      first = palette[i + 1];
      startPosition = nextPosition;
      int nextIndex = min(i + 2, size - 1);
      second = palette[nextIndex];
      endPosition = positions[nextIndex];
      if (i == size - 2) {
        second = first;
        endPosition = startPosition;
      }
    }

    float localAmount = clamp((position - startPosition) / max(0.0001, endPosition - startPosition), 0.0, 1.0);
    return mix(first, second, localAmount);
  }

  // How far along the palette a point is, from its sun height (the cosine between its direction
  // from the centre and the sun) and the terminator wrap setting.
  float atmospherePaletteAmount(float sunHeight, float terminatorWrap) {
    float wrap = mix(0.02, 0.9, terminatorWrap);
    return smoothstep(-wrap, 1.0, sunHeight);
  }
`

export type AtmospherePaletteUniformValues = {
  colors: Vector3[]
  positions: number[]
  size: number
}

/** The palette as the shader's fixed-size uniform arrays; colours are 0-1 sRGB as authored. */
export function atmospherePaletteUniformValues(palette: Palette): AtmospherePaletteUniformValues {
  const fallback = palette.at(-1) ?? { r: 255, g: 255, b: 255 }
  return {
    colors: Array.from({ length: MAX_ATMOSPHERE_PALETTE_SIZE }, (_, index) => {
      const color = palette[index] ?? fallback
      return new Vector3(color.r / 255, color.g / 255, color.b / 255)
    }),
    positions: Array.from({ length: MAX_ATMOSPHERE_PALETTE_SIZE }, (_, index) =>
      getPalettePosition(palette, Math.min(index, palette.length - 1))
    ),
    size: Math.min(palette.length, MAX_ATMOSPHERE_PALETTE_SIZE),
  }
}
