<script lang="ts">
  import { T, useThrelte } from '@threlte/core'
  import { Color, MeshStandardMaterial } from 'three'
  import { onDestroy } from 'svelte'
  import { traceSpan } from '../../../utils/perfTrace'
  import { createAsteroidGeometry } from './AsteroidGeometry'
  import { AsteroidPalettes } from './AsteroidPalettes'
  import type { AsteroidSettings } from './AsteroidSettings'
  import { AsteroidSurfaceBaker } from './AsteroidBake'
  import {
    configureAsteroidShader,
    createBakeUniforms,
    createRuntimeUniforms,
  } from './AsteroidShaders'
  import { asteroidStats } from './AsteroidStats.svelte'

  type Props = {
    settings: AsteroidSettings
    /** Radius of the generated body's bounding sphere, for fitting cameras and shadow frusta. */
    boundingRadius?: number
    /** Called around each surface bake so a caller timing frames can ignore those renders. */
    onBakingChange?: (baking: boolean) => void
  }

  // eslint-disable-next-line no-useless-assignment -- The initial value is exposed through binding.
  let { settings, boundingRadius = $bindable(0), onBakingChange }: Props = $props()

  const { renderer, invalidate } = useThrelte()

  const shape = $derived(
    traceSpan(
      'cpu:createAsteroidGeometry',
      () =>
        createAsteroidGeometry({
          seed: settings.seed,
          elongation: settings.elongation,
          flatness: settings.flatness,
          lobeCount: settings.lobeCount,
          lobeSeparation: settings.lobeSeparation,
          lobeSizeRatio: settings.lobeSizeRatio,
          neckSmoothing: settings.neckSmoothing,
          facetCount: settings.facetCount,
          edgeSoftness: settings.edgeSoftness,
          lumpiness: settings.lumpiness,
          ruggedness: settings.ruggedness,
          layering: settings.layering,
          layerFrequency: settings.layerFrequency,
          craterDensity: settings.craterDensity,
          craterSize: settings.craterSize,
          craterDepth: settings.craterDepth,
          meshDetail: settings.meshDetail,
        }),
      { detail: settings.meshDetail }
    )
  )

  $effect(() => {
    boundingRadius = shape.boundingRadius
  })

  $effect(() => {
    const geometry = shape.geometry
    return () => geometry.dispose()
  })

  const bakeUniforms = createBakeUniforms()
  const runtimeUniforms = createRuntimeUniforms()
  const material = new MeshStandardMaterial({ color: '#ffffff', metalness: 0, toneMapped: false })
  material.onBeforeCompile = (shader) => configureAsteroidShader(shader, runtimeUniforms)
  material.customProgramCacheKey = () => 'asteroid-surface-v6'

  const baker = new AsteroidSurfaceBaker(renderer, bakeUniforms)
  let bakeGeneration = 0
  onDestroy(() => {
    // Stops a bake that was waiting on the shader compile from running on a torn-down renderer.
    bakeGeneration++
    baker.dispose()
  })

  let bakeReady = $state(false)
  let flushPendingBake: (() => Promise<void>) | undefined

  const PREVIEW_BAKE_SIZE = 512
  const FULL_BAKE_DELAY_MS = 350

  // The surface is evaluated once into a cube map. A coarse bake runs straight away so editing
  // stays responsive, then the full-resolution bake follows once the settings stop changing.
  $effect(() => {
    const geometry = shape.geometry
    const starCentre = shape.starCentre
    bakeUniforms.uNoiseOffset.value.copy(shape.noiseOffset)
    bakeUniforms.uLayerAxis.value.copy(shape.layerAxis)
    bakeUniforms.uDetailScale.value = settings.detailScale
    bakeUniforms.uCrack.value = settings.crackAmount
    bakeUniforms.uBoulder.value = settings.boulderAmount
    bakeUniforms.uMicroCrater.value = settings.microCraterAmount
    bakeUniforms.uLayering.value = settings.layering
    bakeUniforms.uLayerFrequency.value = settings.layerFrequency
    bakeUniforms.uMottling.value = settings.mottling
    bakeUniforms.uFlecks.value = settings.flecks
    runtimeUniforms.uStarCentre.value.copy(starCentre)

    const fullSize = settings.surfaceResolution
    const previewSize = Math.min(PREVIEW_BAKE_SIZE, fullSize)
    const generation = ++bakeGeneration
    let fullBaked = fullSize <= PREVIEW_BAKE_SIZE
    let timer = 0

    const runBake = (size: number) => {
      onBakingChange?.(true)
      try {
        const result = baker.bake(size)
        runtimeUniforms.uBaked.value = result.texture
        asteroidStats.bakeMs = result.milliseconds
        asteroidStats.bakeSize = result.size
        asteroidStats.bakeMegabytes = result.megabytes
        bakeReady = true
      } finally {
        onBakingChange?.(false)
      }
      invalidate()
    }

    const bakeFull = () => {
      if (generation !== bakeGeneration || fullBaked) return
      window.clearTimeout(timer)
      fullBaked = true
      runBake(fullSize)
    }

    baker.setGeometry(geometry, starCentre)
    const started = baker.ready().then(() => {
      if (generation !== bakeGeneration) return
      runBake(previewSize)
      baker.keepOnly([previewSize, fullSize])
      if (!fullBaked) timer = window.setTimeout(bakeFull, FULL_BAKE_DELAY_MS)
    })
    flushPendingBake = async () => {
      await started
      bakeFull()
    }

    return () => window.clearTimeout(timer)
  })

  $effect(() => {
    const palette = AsteroidPalettes[settings.colorPalette]
    runtimeUniforms.uPaletteBase.value.set(palette.base)
    runtimeUniforms.uPaletteAccent.value.set(palette.accent)
    runtimeUniforms.uPaletteFresh.value.set(palette.fresh)
    runtimeUniforms.uPaletteAlbedo.value = palette.albedo
    runtimeUniforms.uEnhancement.value = settings.colorEnhancement
    runtimeUniforms.uWeathering.value = settings.weathering
    runtimeUniforms.uHueVariation.value = settings.hueVariation
    runtimeUniforms.uHueScale.value = settings.hueScale
    runtimeUniforms.uHueOffset.value.copy(shape.noiseOffset).addScalar(17.3)
    runtimeUniforms.uGravel.value = settings.gravelAmount
    runtimeUniforms.uGravelCover.value = settings.gravelCoverage
    runtimeUniforms.uGravelSize.value = settings.gravelSize
    runtimeUniforms.uGravelSettling.value = settings.gravelSettling
    runtimeUniforms.uBump.value = settings.bumpStrength
    runtimeUniforms.uTint.value = new Color(settings.tint)
    runtimeUniforms.uBrightness.value = settings.brightness
    runtimeUniforms.uContrast.value = settings.contrast
    runtimeUniforms.uExposure.value = settings.exposure
    material.roughness = settings.roughness
    invalidate()
  })

  $effect(() => {
    const geometry = shape.geometry
    let bytes = geometry.index ? geometry.index.array.byteLength : 0
    for (const name of Object.keys(geometry.attributes)) {
      bytes += geometry.attributes[name].array.byteLength
    }
    asteroidStats.meshVertices = geometry.attributes.position.count
    asteroidStats.meshTriangles = Math.round(
      (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3
    )
    asteroidStats.geometryMegabytes = bytes / (1024 * 1024)
    asteroidStats.geometryBuildMs = shape.buildMs
  })

  /** Resolves once the full-resolution surface has been baked. */
  export async function flushBake() {
    await flushPendingBake?.()
  }
</script>

<T.Mesh
  geometry={shape.geometry}
  position={[-shape.centreOfMass.x, -shape.centreOfMass.y, -shape.centreOfMass.z]}
  {material}
  visible={bakeReady}
  castShadow
  receiveShadow
/>
