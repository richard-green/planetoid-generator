<script lang="ts">
  import { T } from '@threlte/core'
  import { DoubleSide, Uniform, Vector3 } from 'three'
  import { getPalettePosition } from '../../../types/palette'
  import { trackPalette } from '../../../types/paletteState.svelte'
  import type { RingSettings } from './RingSettings'
  import { RingPalettes } from './RingPalettes'
  import { fragmentShader, vertexShader } from './RingShaders'

  type Props = {
    settings: RingSettings
    seed: number
    planetRadius?: number
    lightPosition?: [number, number, number]
    spin?: number
  }

  let { settings, seed, planetRadius = 1, lightPosition = [-5, 1, 2], spin = 0 }: Props = $props()

  const MAX_PALETTE_SIZE = 8
  const uniforms = {
    uInnerRadius: new Uniform(0),
    uOuterRadius: new Uniform(0),
    uPlanetRadius: new Uniform(0),
    uLightPosition: new Uniform(new Vector3()),
    uSeed: new Uniform(0),
    uBandCount: new Uniform(0),
    uBandSharpness: new Uniform(0),
    uBandRegularity: new Uniform(0),
    uDensity: new Uniform(0),
    uTextureScale: new Uniform(0),
    uGranularity: new Uniform(0),
    uPaletteInfluence: new Uniform(0),
    uSolarization: new Uniform(0),
    uOpacity: new Uniform(0),
    uNoise: new Uniform(0),
    uParticleContrast: new Uniform(0),
    uParticleDensity: new Uniform(0),
    uParticleSize: new Uniform(1),
    uPaletteSize: new Uniform(0),
    uPalette: new Uniform(Array.from({ length: MAX_PALETTE_SIZE }, () => new Vector3())),
    uPalettePositions: new Uniform(Array.from({ length: MAX_PALETTE_SIZE }, () => 1)),
  }

  const innerRadius = $derived(settings.ringInnerRadius * planetRadius)
  const outerRadius = $derived(
    Math.max(settings.ringOuterRadius, settings.ringInnerRadius + 0.05) * planetRadius
  )

  $effect(() => {
    const colors = trackPalette(RingPalettes[settings.ringPalette])
    const fallback = colors.at(-1) ?? { r: 255, g: 255, b: 255 }
    uniforms.uPalette.value = Array.from({ length: MAX_PALETTE_SIZE }, (_, index) => {
      const color = colors[index] ?? fallback
      return new Vector3(color.r / 255, color.g / 255, color.b / 255)
    })
    uniforms.uPalettePositions.value = Array.from({ length: MAX_PALETTE_SIZE }, (_, index) =>
      getPalettePosition(colors, Math.min(index, colors.length - 1))
    )

    uniforms.uInnerRadius.value = innerRadius
    uniforms.uOuterRadius.value = outerRadius
    uniforms.uPlanetRadius.value = planetRadius
    uniforms.uLightPosition.value = new Vector3(...lightPosition)
    uniforms.uSeed.value = seed
    uniforms.uBandCount.value = settings.ringBandCount
    uniforms.uBandSharpness.value = settings.ringBandSharpness
    uniforms.uBandRegularity.value = settings.ringBandRegularity
    uniforms.uDensity.value = settings.ringDensity
    uniforms.uTextureScale.value = settings.ringTextureScale
    uniforms.uGranularity.value = settings.ringGranularity
    uniforms.uPaletteInfluence.value = settings.ringPaletteInfluence
    uniforms.uSolarization.value = settings.ringSolarization
    uniforms.uOpacity.value = settings.ringOpacity
    uniforms.uNoise.value = settings.ringNoise
    uniforms.uParticleContrast.value = settings.ringParticleContrast
    uniforms.uParticleDensity.value = settings.ringParticleDensity
    uniforms.uParticleSize.value = settings.ringParticleSize
    uniforms.uPaletteSize.value = colors.length
  })
</script>

float baseStriaeCoordinate = radial * 32.0 + (striaeSpacingNoise - 0.5) * 0.5;

{#if settings.enableRings}
  <T.Group rotation={[0, spin, 0]}>
    <T.Mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={1}>
      <T.RingGeometry args={[innerRadius, outerRadius, 256, 1]} />
      <T.ShaderMaterial
        {vertexShader}
        {fragmentShader}
        {uniforms}
        side={DoubleSide}
        transparent={true}
        depthWrite={false}
        toneMapped={false}
      />
    </T.Mesh>
  </T.Group>
{/if}
