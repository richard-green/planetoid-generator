<script lang="ts">
  import { T, useTask, useThrelte } from '@threlte/core'
  import {
    BufferGeometry,
    Color,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    RepeatWrapping,
    SphereGeometry,
    Uniform,
    Vector2,
    Vector3,
    WebGLRenderTarget,
    type Texture,
  } from 'three'
  import { onDestroy } from 'svelte'
  import { createIcosphere } from '../../../utils/geometry'
  import { createRandom } from '../../../utils/math'
  import { convertLinearRgbaToSrgb } from '../../../utils/colorSpace'
  import { createFrameMonitor, traceSpan } from '../../../utils/perfTrace'
  import {
    DefaultValues,
    sanitizePlanetoidNumber,
    type PlanetoidSettings,
    type PlanetoidViewMode,
  } from './PlanetoidSettings'
  import {
    createPlanetoidColorTexture,
    createPlanetoidDustCloudNormalTexture,
    createPlanetoidDustCloudTexture,
    createPlanetoidDustCloudVolumeTexture,
    createPlanetoidLavaTexture,
    createPlanetoidLiquidTexture,
    createPlanetoidNormalTexture,
    disposeGeneratedTexture,
    precompilePlanetoidPrograms,
    planetoidShaderFeatures,
    type DustCloudShape,
    type LavaShape,
    type LiquidShape,
    type SurfaceDetailShape,
  } from './PlanetoidGpuTextures'
  import { trackPalette } from '../../../types/paletteState.svelte'
  import { PlanetoidPalettes } from './PlanetoidPalettes'
  import { DustCloudPalettes } from './DustCloudPalettes'
  import { IceCapPalettes } from './IceCapPalettes'
  import { LiquidPalettes } from './LiquidPalettes'
  import { configureLiquidSurfaceSampling, configureNightSideLighting } from './PlanetoidShaders'
  import {
    cloudVolumeQuality,
    cloudVolumeTop,
    createCloudVolumeMaterial,
    setCloudVolumeAtmosphere,
    setCloudVolumeQuality,
    setCloudVolumeShape,
    updateCloudVolumeFrame,
  } from './PlanetoidCloudVolume'
  import { AtmospherePalettes } from '../Atmosphere/AtmospherePalettes'
  import PlanetoidAtmosphere from '../Atmosphere/Atmosphere.svelte'

  type Props = {
    settings: PlanetoidSettings & { viewMode: PlanetoidViewMode }
  }

  let { settings }: Props = $props()

  let {
    enableIceCaps,
    iceCapCoverage,
    iceCapEdgeNoise,
    snowExtent,
    snowCoverage,
    iceCapColor,
    iceCapPalette,
    viewMode,
    palette,
    surfaceTint,
    colorScale,
    tintShadowFloor,
    swirliness,
    colorNoiseFrequency,
    colorNoiseOctaves,
    colorNoisePersistence,
    colorNoiseLacunarity,
    colorSwirlFrequency,
    colorSwirlOctaves,
    colorSwirlPersistence,
    colorSwirlLacunarity,
    enableDustClouds,
    dustCloudCoverage,
    dustCloudWeights,
    dustCloudPalette,
    dustCloudOpacity,
    dustCloudElevation,
    dustCloudFrequency,
    dustCloudSwirliness,
    dustCloudCoriolis,
    dustCloudBanding,
    dustCloudStormCount,
    dustCloudStormSize,
    dustCloudWispiness,
    dustCloudNormalStrength,
    dustCloudVolumetric,
    dustCloudVolumeDepth,
    dustCloudVolumeDensity,
    dustCloudVolumeEffort,
    dustCloudVolumeExportEffort,
    enableSurfaceDetail,
    surfaceDetailWeights,
    surfaceDetailSizes,
    surfaceDetailScale,
    surfaceDetailStrength,
    surfaceDetailAlbedo,
    surfaceDetailStrata,
    enableLava,
    lavaCrackCoverage,
    lavaCrackWidth,
    lavaCrackScale,
    lavaLakeCoverage,
    lavaLakeSize,
    lavaTemperature,
    lavaIntensity,
    lavaCrust,
    lavaEdgeGlow,
    lavaCoolColor,
    lavaHotColor,
    lavaCoreColor,
    enableLiquid,
    liquidPalette,
    liquidColor,
    liquidCoverage,
    liquidSize,
    liquidDepthFalloff,
    liquidRoughness,
    liquidShore,
    liquidSaturation,
    atmospherePalette,
    enableAtmosphere,
    atmosphereIntensity,
    atmosphereThickness,
    atmosphereDropoff,
    atmosphereTerminatorWrap,
    seed,
    largeScale,
    mediumScale,
    smallScale,
    mediumFrequency,
    smallFrequency,
    normalStrength,
    enableCraters,
    craterCount,
    craterScale,
    craterStrength,
    craterSharpness,
    craterColorStrength,
    enableVolcanoes,
    volcanoCount,
    volcanoScale,
    volcanoStrength,
    volcanoColorStrength,
    ridgeColorWeight,
    riftColorWeight,
    enableRidges,
    enableRifts,
    ridgeStrength,
    ridgeElevation,
    ridgeFrequency,
    ridgeSharpness,
    riftStrength,
    riftFrequency,
    riftWidth,
    riftSharpness,
    ridgesRiftsBlend,
    roughness,
    metalness,
    triangleDetail,
    normalTextureSize,
    colorTextureSize,
  } = $derived(settings)

  let mesh = $state<Mesh | undefined>(undefined)
  let dustCloudMesh: Mesh | undefined = $state(undefined)
  let mapPreviewMesh = $state<Mesh | undefined>(undefined)
  let material = $state<MeshStandardMaterial | undefined>(undefined)
  let mapPreviewMaterial = $state<MeshBasicMaterial | undefined>(undefined)
  let dustCloudTexture = $state<ReturnType<typeof createPlanetoidDustCloudTexture> | undefined>(
    undefined
  )
  let dustCloudNormalTexture = $state<
    ReturnType<typeof createPlanetoidDustCloudNormalTexture> | undefined
  >(undefined)
  let dustCloudVolumeTexture = $state<
    ReturnType<typeof createPlanetoidDustCloudVolumeTexture> | undefined
  >(undefined)
  const cloudVolumeMaterial = createCloudVolumeMaterial()
  // Exports raise the volume's effort for the frames they render; see setCloudExportQuality.
  let cloudVolumeExporting = false
  let surfaceNormalTexture = $state<ReturnType<typeof createPlanetoidNormalTexture> | undefined>(
    undefined
  )
  let surfaceColorTexture = $state<ReturnType<typeof createPlanetoidColorTexture> | undefined>(
    undefined
  )
  let lavaTexture = $state<ReturnType<typeof createPlanetoidLavaTexture> | undefined>(undefined)
  let liquidTexture = $state<ReturnType<typeof createPlanetoidLiquidTexture> | undefined>(undefined)
  // Read by the surface shader, so the lake roughness changes without a re-bake.
  const liquidRoughnessUniform = new Uniform(DefaultValues.liquidRoughness)
  const configureSurfaceMaterial = configureLiquidSurfaceSampling(liquidRoughnessUniform)
  let color = $derived(new Color('#ffffff'))
  const initialGeometry = createIcosphere(2, 5)
  const dustCloudGeometry = new SphereGeometry(1, 96, 64)
  const dustCloudRadius = $derived(2 + largeScale + mediumScale + smallScale + dustCloudElevation)
  const atmospherePlanetRadius = $derived(meanRadius)
  const showDustClouds = $derived(enableDustClouds && dustCloudCoverage > 0)
  const surfaceDetail = $derived<SurfaceDetailShape>({
    enableSurfaceDetail,
    surfaceDetailWeights: { ...surfaceDetailWeights },
    surfaceDetailSizes: { ...surfaceDetailSizes },
    surfaceDetailScale,
    surfaceDetailStrength,
    surfaceDetailAlbedo,
    surfaceDetailStrata,
  })
  const showLava = $derived(enableLava && (lavaCrackCoverage > 0 || lavaLakeCoverage > 0))
  // Only reads the lava settings while lava is on, so tweaking them when it is off doesn't
  // re-bake the surface textures.
  const lava = $derived<LavaShape | undefined>(
    showLava
      ? {
          enableLava: true,
          lavaCrackCoverage,
          lavaCrackWidth,
          lavaCrackScale,
          lavaLakeCoverage,
          lavaLakeSize,
          lavaTemperature,
          lavaCrust,
          lavaEdgeGlow,
          lavaCoolColor,
          lavaHotColor,
          lavaCoreColor,
        }
      : undefined
  )
  // The height, normal and lake-mask passes only need the lake level, so the colour settings
  // don't re-bake them. Both are left out while lakes are off.
  const liquidTerrain = $derived<LiquidShape | undefined>(
    enableLiquid ? { liquidCoverage, liquidSize } : undefined
  )
  const liquid = $derived<LiquidShape | undefined>(
    enableLiquid
      ? {
          liquidCoverage,
          liquidSize,
          liquidDepthFalloff,
          liquidShore,
          liquidSaturation,
          liquidColor,
          liquidPalette: trackPalette(LiquidPalettes[liquidPalette]),
        }
      : undefined
  )
  const cloudShape = $derived<DustCloudShape>({
    dustCloudCoverage,
    dustCloudWeights: { ...dustCloudWeights },
    dustCloudOpacity,
    dustCloudFrequency,
    dustCloudSwirliness,
    dustCloudCoriolis,
    dustCloudBanding,
    dustCloudStormCount,
    dustCloudStormSize,
    dustCloudWispiness,
  })
  const showAtmosphere = $derived(enableAtmosphere && atmosphereIntensity > 0)
  // Threlte spreads arrays into Vector2.set(); passing a Vector2 here sets x to the
  // vector itself and y to undefined, which produces NaN normals.
  const dustCloudNormalScale = $derived<[number, number]>([
    dustCloudNormalStrength,
    dustCloudNormalStrength,
  ])
  let geometry = $state<BufferGeometry>(initialGeometry)
  let basePositions = $state<Float32Array>(copyPositionArray(initialGeometry))
  let normalWeldGroups = $state.raw<number[][]>(
    buildNormalWeldGroups(copyPositionArray(initialGeometry))
  )
  let disposableGeometry: BufferGeometry = initialGeometry
  let massCentre = $state(new Vector3())
  let meanRadius = $state(2)
  let maxRadius = 2

  const { renderer, invalidate } = useThrelte()

  // The texture programs compile in the background. Generating a texture before they are ready
  // would block the page inside the first render for the whole compile.
  let baseFeatures = $state<number | undefined>(undefined)
  let cloudProgramsReady = $state(false)
  let cloudVolumeProgramsReady = $state(false)
  let lavaProgramsReady = $state(false)
  let liquidFeatures = $state<number | undefined>(undefined)

  // The terrain features the settings need compiled. The texture effects render with the last
  // compiled set, so the planet keeps its textures while a newly enabled feature compiles.
  const shaderFeatures = $derived(
    planetoidShaderFeatures({
      enableSurfaceDetail,
      enableLava,
      enableIceCaps,
      enableRidges,
      enableRifts,
    })
  )

  // Programs that already include everything needed are kept, so turning a feature off is instant.
  const covers = (compiled: number | undefined, needed: number) =>
    compiled !== undefined && (compiled & needed) === needed

  $effect(() => {
    const features = shaderFeatures
    if (!renderer || !enableLiquid || covers(liquidFeatures, features)) return
    let cancelled = false
    void precompilePlanetoidPrograms(renderer, 'liquid', features).then(() => {
      if (!cancelled) liquidFeatures = features
    })
    return () => {
      cancelled = true
    }
  })

  $effect(() => {
    if (!renderer || !showLava) return
    let cancelled = false
    void precompilePlanetoidPrograms(renderer, 'lava').then(() => {
      if (!cancelled) lavaProgramsReady = true
    })
    return () => {
      cancelled = true
    }
  })

  $effect(() => {
    const features = shaderFeatures
    if (!renderer || covers(baseFeatures, features)) return
    let cancelled = false
    void precompilePlanetoidPrograms(renderer, 'base', features).then(() => {
      if (!cancelled) baseFeatures = features
    })
    return () => {
      cancelled = true
    }
  })

  $effect(() => {
    if (!renderer || !showDustClouds) return
    let cancelled = false
    void precompilePlanetoidPrograms(renderer, 'clouds').then(() => {
      if (!cancelled) cloudProgramsReady = true
    })
    return () => {
      cancelled = true
    }
  })

  function flipRowsRgba(source: Uint8Array, width: number, height: number) {
    const rowSize = width * 4
    const flipped = new Uint8Array(source.length)

    for (let y = 0; y < height; y++) {
      const sourceStart = y * rowSize
      const targetStart = (height - 1 - y) * rowSize
      flipped.set(source.subarray(sourceStart, sourceStart + rowSize), targetStart)
    }

    return flipped
  }

  function triggerPngDownload(
    width: number,
    height: number,
    rgbaPixels: Uint8Array,
    fileName: string
  ) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height

    const context = canvas.getContext('2d')
    if (!context) return false

    const imageData = new ImageData(new Uint8ClampedArray(rgbaPixels), width, height)
    context.putImageData(imageData, 0, 0)

    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/png')
    link.download = fileName
    link.click()

    return true
  }

  function downloadRenderTexture(
    texture: Texture | null | undefined,
    fileName: string,
    options: { convertLinearToSrgb?: boolean } = {}
  ) {
    if (!renderer || !texture) return false

    const renderTarget = texture.userData.renderTarget as WebGLRenderTarget | undefined
    if (!renderTarget) return false

    const width = renderTarget.width
    const height = renderTarget.height
    const pixels = new Uint8Array(width * height * 4)
    const previousTarget = renderer.getRenderTarget()

    try {
      renderer.setRenderTarget(renderTarget)
      renderer.readRenderTargetPixels(renderTarget, 0, 0, width, height, pixels)
    } catch (error) {
      console.error('Failed to read render target pixels', error)
      return false
    } finally {
      renderer.setRenderTarget(previousTarget)
    }

    const flipped = flipRowsRgba(pixels, width, height)
    const converted = options.convertLinearToSrgb ? convertLinearRgbaToSrgb(flipped) : flipped
    return triggerPngDownload(width, height, converted, fileName)
  }

  /**
   * Radius about the scene origin (the centre of mass) that holds the terrain, the cloud shell
   * and the atmosphere, for framing exports. 0 in the flat map views, which are not framed.
   */
  export function framingRadius() {
    if (viewMode !== 'mesh') return 0
    // The cloud shell is centred on the mesh's own origin, which sits at -massCentre.
    const offset = massCentre.length()
    return Math.max(
      maxRadius,
      showDustClouds
        ? dustCloudRadius * (showCloudVolume ? cloudVolumeTop(dustCloudVolumeDepth) : 1) + offset
        : 0,
      showAtmosphere ? meanRadius + atmosphereThickness * 2 : 0
    )
  }

  /**
   * Turns the cloud shell about its own axis on top of the planet's rotation, so the weather
   * drifts against the surface. The shell is a child of the planet mesh, which only translates
   * it, so its local Y is the spin axis.
   */
  export function spinClouds(radians: number) {
    if (dustCloudMesh) dustCloudMesh.rotation.y += radians
  }

  export async function downloadTextureMapPng(fileName = 'planetoid-texture-map.png') {
    const colorMap = (material?.map as Texture | null | undefined) ?? surfaceColorTexture
    return downloadRenderTexture(colorMap, fileName, { convertLinearToSrgb: true })
  }

  export async function downloadNormalMapPng(fileName = 'planetoid-normal-map.png') {
    const normalMap = (material?.normalMap as Texture | null | undefined) ?? surfaceNormalTexture
    return downloadRenderTexture(normalMap, fileName, { convertLinearToSrgb: true })
  }

  export async function downloadDustCloudTexturePng(fileName = 'planetoid-dust-cloud-map.png') {
    if (!renderer) return false

    const texture =
      dustCloudTexture ??
      createPlanetoidDustCloudTexture(renderer, shapeParameters.noiseOffset, colorTextureSize, {
        ...cloudShape,
        dustCloudRelief: dustCloudNormalStrength,
        swirliness,
        palette: trackPalette(DustCloudPalettes[dustCloudPalette]),
      })
    const isTemporaryTexture = dustCloudTexture === undefined

    try {
      return downloadRenderTexture(texture, fileName, { convertLinearToSrgb: true })
    } finally {
      if (isTemporaryTexture) disposeGeneratedTexture(texture)
    }
  }

  export async function downloadDustCloudNormalMapPng(
    fileName = 'planetoid-dust-cloud-normal-map.png'
  ) {
    if (!renderer) return false

    const texture =
      dustCloudNormalTexture ??
      createPlanetoidDustCloudNormalTexture(
        renderer,
        shapeParameters.noiseOffset,
        normalTextureSize,
        {
          ...cloudShape,
          swirliness,
        }
      )
    const isTemporaryTexture = dustCloudNormalTexture === undefined

    try {
      return downloadRenderTexture(texture, fileName, { convertLinearToSrgb: true })
    } finally {
      if (isTemporaryTexture) disposeGeneratedTexture(texture)
    }
  }

  function clampTriangleDetail(detail: number) {
    return sanitizePlanetoidNumber('triangleDetail', detail)
  }

  function copyPositionArray(source: BufferGeometry) {
    return Float32Array.from(source.attributes.position.array as ArrayLike<number>)
  }

  function buildNormalWeldGroups(sourcePositions: Float32Array) {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- Local accumulator, not reactive state.
    const groups = new Map<string, number[]>()

    for (let i = 0; i < sourcePositions.length; i += 3) {
      const vertexIndex = i / 3
      const x = sourcePositions[i]
      const y = sourcePositions[i + 1]
      const z = sourcePositions[i + 2]

      // Stable key to group vertices that share the same position but differ in UV.
      const key = `${x.toFixed(6)}|${y.toFixed(6)}|${z.toFixed(6)}`
      const existing = groups.get(key)

      if (existing) {
        existing.push(vertexIndex)
      } else {
        groups.set(key, [vertexIndex])
      }
    }

    return Array.from(groups.values()).filter((group) => group.length > 1)
  }

  $effect(() => {
    const detail = clampTriangleDetail(triangleDetail)
    const nextGeometry = traceSpan('cpu:createIcosphere', () => createIcosphere(2, detail), {
      detail,
    })
    const nextBasePositions = copyPositionArray(nextGeometry)
    const previousGeometry = disposableGeometry

    disposableGeometry = nextGeometry
    geometry = nextGeometry
    basePositions = nextBasePositions
    normalWeldGroups = traceSpan(
      'cpu:buildNormalWeldGroups',
      () => buildNormalWeldGroups(nextBasePositions),
      { vertices: nextBasePositions.length / 3 }
    )
    previousGeometry.dispose()
  })

  function randomUnitVector(random: () => number) {
    const z = random() * 2 - 1
    const theta = random() * Math.PI * 2
    const r = Math.sqrt(Math.max(0, 1 - z * z))

    return new Vector3(r * Math.cos(theta), z, r * Math.sin(theta))
  }

  const shapeParameters = $derived.by(() => {
    const random = createRandom(seed)

    return {
      noiseOffset: {
        x: random() * 1000,
        y: random() * 1000,
        z: random() * 1000,
      },
      lobes: [
        {
          direction: randomUnitVector(random),
          frequency: 1.2 + random() * 1.8,
          phase: random() * Math.PI * 2,
          weight: 0.55,
        },
        {
          direction: randomUnitVector(random),
          frequency: 1.8 + random() * 1.6,
          phase: random() * Math.PI * 2,
          weight: 0.3,
        },
        {
          direction: randomUnitVector(random),
          frequency: 2.0 + random() * 1.4,
          phase: random() * Math.PI * 2,
          weight: 0.15,
        },
      ],
    }
  })

  // Simple multi-frequency noise.
  // This isn't intended to be a physically accurate noise implementation;
  // it is sufficient for generating planetoid-like variation.
  function noise3(x: number, y: number, z: number) {
    const n =
      Math.sin(x * 3.1 + Math.sin(y * 4.7)) *
      Math.sin(y * 2.7 + Math.sin(z * 3.3)) *
      Math.sin(z * 4.1 + Math.sin(x * 2.9))

    return n
  }

  function fractalNoise(x: number, y: number, z: number) {
    let value = 0
    let amplitude = 1
    let frequency = 1
    let total = 0

    for (let i = 0; i < 5; i++) {
      value += noise3(x * frequency, y * frequency, z * frequency) * amplitude

      total += amplitude
      amplitude *= 0.5
      frequency *= 2.0
    }

    return value / total
  }

  function centreOfMass(targetGeometry: BufferGeometry): Vector3 {
    const position = targetGeometry.attributes.position
    const vertex = new Vector3()
    let minX: number = 0
    let minY: number = 0
    let minZ: number = 0
    let maxX: number = 0
    let maxY: number = 0
    let maxZ: number = 0

    for (let i = 0; i < position.count; i++) {
      vertex.fromBufferAttribute(position, i)
      minX = Math.min(vertex.x, minX)
      minY = Math.min(vertex.y, minY)
      minZ = Math.min(vertex.z, minZ)
      maxX = Math.max(vertex.x, maxX)
      maxY = Math.max(vertex.y, maxY)
      maxZ = Math.max(vertex.z, maxZ)
    }

    return new Vector3((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2)
  }

  function meanDistanceFrom(targetGeometry: BufferGeometry, centre: Vector3) {
    const position = targetGeometry.attributes.position
    const vertex = new Vector3()
    let total = 0

    for (let i = 0; i < position.count; i++) {
      total += vertex.fromBufferAttribute(position, i).distanceTo(centre)
    }

    return position.count > 0 ? total / position.count : 2
  }

  function maxDistanceFrom(targetGeometry: BufferGeometry, centre: Vector3) {
    const position = targetGeometry.attributes.position
    const vertex = new Vector3()
    let largest = 0

    for (let i = 0; i < position.count; i++) {
      largest = Math.max(largest, vertex.fromBufferAttribute(position, i).distanceTo(centre))
    }

    return position.count > 0 ? largest : 2
  }

  function deformGeometry(
    targetGeometry: BufferGeometry,
    sourcePositions: Float32Array,
    weldGroups: number[][],
    shape: {
      noiseOffset: { x: number; y: number; z: number }
      lobes: Array<{ direction: Vector3; frequency: number; phase: number; weight: number }>
    },
    largeScale: number,
    mediumScale: number,
    smallScale: number,
    mediumFrequency: number,
    smallFrequency: number
  ) {
    const position = targetGeometry.attributes.position
    const vertex = new Vector3()

    position.array.set(sourcePositions)

    for (let i = 0; i < position.count; i++) {
      vertex.fromBufferAttribute(position, i)

      const direction = vertex.clone().normalize()

      // Broad surface breakup.
      const medium = fractalNoise(
        direction.x * mediumFrequency + shape.noiseOffset.x,
        direction.y * mediumFrequency + shape.noiseOffset.y,
        direction.z * mediumFrequency + shape.noiseOffset.z
      )

      // Finer surface breakup.
      const small = fractalNoise(
        direction.x * smallFrequency + shape.noiseOffset.x,
        direction.y * smallFrequency + shape.noiseOffset.y,
        direction.z * smallFrequency + shape.noiseOffset.z
      )

      let large = 0
      for (const lobe of shape.lobes) {
        const projection = direction.dot(lobe.direction)
        large += Math.sin(projection * lobe.frequency + lobe.phase) * lobe.weight
      }

      // Scale mapping:
      // largeScale -> lobes
      // mediumScale -> broad breakup
      // smallScale -> fine breakup
      const displacement = large * largeScale + medium * mediumScale + small * smallScale

      vertex.copy(direction).multiplyScalar(2 + displacement)

      position.setXYZ(i, vertex.x, vertex.y, vertex.z)
    }

    position.needsUpdate = true
    targetGeometry.computeVertexNormals()

    const normal = targetGeometry.attributes.normal

    for (const group of weldGroups) {
      let nx = 0
      let ny = 0
      let nz = 0

      for (const index of group) {
        const offset = index * 3
        nx += normal.array[offset]
        ny += normal.array[offset + 1]
        nz += normal.array[offset + 2]
      }

      const length = Math.hypot(nx, ny, nz)
      if (length === 0) continue

      nx /= length
      ny /= length
      nz /= length

      for (const index of group) {
        const offset = index * 3
        normal.array[offset] = nx
        normal.array[offset + 1] = ny
        normal.array[offset + 2] = nz
      }
    }

    normal.needsUpdate = true
  }

  $effect(() => {
    const targetGeometry = geometry
    const sourcePositions = basePositions
    const weldGroups = normalWeldGroups
    const shape = shapeParameters

    traceSpan(
      'cpu:deformGeometry',
      () =>
        deformGeometry(
          targetGeometry,
          sourcePositions,
          weldGroups,
          shape,
          largeScale,
          mediumScale,
          smallScale,
          mediumFrequency,
          smallFrequency
        ),
      { vertices: targetGeometry.attributes.position.count }
    )

    const centre = centreOfMass(geometry)
    massCentre = centre
    meanRadius = meanDistanceFrom(geometry, centre)
    maxRadius = maxDistanceFrom(geometry, centre)
  })

  $effect(() => {
    if (!renderer || baseFeatures === undefined) return

    const shape = shapeParameters
    const planetoidPalette = trackPalette(PlanetoidPalettes[palette])
    const textureScale = colorScale
    const currentCraterCount = craterCount
    const currentCraterScale = craterScale
    const currentCraterColorStrength = craterColorStrength
    const currentCraterSharpness = craterSharpness
    const currentEnableCraters = enableCraters
    const volcanoesEnabled = enableVolcanoes
    const currentVolcanoCount = volcanoCount
    const currentVolcanoScale = volcanoScale
    const currentVolcanoStrength = volcanoStrength
    const currentVolcanoColorStrength = volcanoColorStrength
    const currentRidgeColorWeight = ridgeColorWeight
    const currentRiftColorWeight = riftColorWeight
    const ridgesEnabled = enableRidges
    const riftsEnabled = enableRifts
    const currentRidgeStrength = ridgeStrength
    const currentRidgeElevation = ridgeElevation
    const currentRidgeFrequency = ridgeFrequency
    const currentRidgeSharpness = ridgeSharpness
    const currentRiftStrength = riftStrength
    const currentRiftFrequency = riftFrequency
    const currentRiftWidth = riftWidth
    const currentRiftSharpness = riftSharpness
    const currentRidgesRiftsBlend = ridgesRiftsBlend
    const currentTintShadowFloor = tintShadowFloor
    const currentSwirliness = swirliness

    const colorTexture = traceSpan('effect:colorTexture', () =>
      createPlanetoidColorTexture(
        renderer,
        shape.noiseOffset,
        planetoidPalette,
        textureScale,
        colorTextureSize,
        {
          features: baseFeatures,
          surfaceDetail,
          lava,
          liquid,
          enableIceCaps,
          iceCapCoverage,
          iceCapEdgeNoise,
          snowExtent,
          snowCoverage,
          iceCapColor,
          iceCapPalette: trackPalette(IceCapPalettes[iceCapPalette]),
          surfaceTint,
          tintShadowFloor: currentTintShadowFloor,
          swirliness: currentSwirliness,
          colorNoiseFrequency,
          colorNoiseOctaves,
          colorNoisePersistence,
          colorNoiseLacunarity,
          colorSwirlFrequency,
          colorSwirlOctaves,
          colorSwirlPersistence,
          colorSwirlLacunarity,
          craterCount: currentCraterCount,
          craterScale: currentCraterScale,
          craterColorStrength: currentCraterColorStrength,
          craterSharpness: currentCraterSharpness,
          enableCraters: currentEnableCraters,
          enableVolcanoes: volcanoesEnabled,
          volcanoCount: currentVolcanoCount,
          volcanoScale: currentVolcanoScale,
          volcanoStrength: currentVolcanoStrength,
          volcanoColorStrength: currentVolcanoColorStrength,
          ridgeColorWeight: currentRidgeColorWeight,
          riftColorWeight: currentRiftColorWeight,
          enableRidges: ridgesEnabled,
          enableRifts: riftsEnabled,
          ridgeStrength: currentRidgeStrength,
          ridgeElevation: currentRidgeElevation,
          ridgeFrequency: currentRidgeFrequency,
          ridgeSharpness: currentRidgeSharpness,
          riftStrength: currentRiftStrength,
          riftFrequency: currentRiftFrequency,
          riftWidth: currentRiftWidth,
          riftSharpness: currentRiftSharpness,
          ridgesRiftsBlend: currentRidgesRiftsBlend,
        }
      )
    )

    surfaceColorTexture = colorTexture
    if (material) {
      material.map = colorTexture
      material.needsUpdate = true
    }

    return () => {
      if (surfaceColorTexture === colorTexture) {
        surfaceColorTexture = undefined
      }
      disposeGeneratedTexture(colorTexture)
    }
  })

  $effect(() => {
    if (!renderer || !showDustClouds || !cloudProgramsReady) {
      dustCloudTexture = undefined
      return
    }

    const cloudTexture = traceSpan('effect:dustCloudTexture', () =>
      createPlanetoidDustCloudTexture(renderer, shapeParameters.noiseOffset, colorTextureSize, {
        ...cloudShape,
        dustCloudRelief: dustCloudNormalStrength,
        swirliness,
        palette: trackPalette(DustCloudPalettes[dustCloudPalette]),
      })
    )
    dustCloudTexture = cloudTexture

    return () => {
      if (dustCloudTexture === cloudTexture) {
        dustCloudTexture = undefined
      }
      disposeGeneratedTexture(cloudTexture)
    }
  })

  $effect(() => {
    if (!renderer || !showDustClouds || !cloudProgramsReady) {
      dustCloudNormalTexture = undefined
      return
    }

    const cloudNormalTexture = traceSpan('effect:dustCloudNormalTexture', () =>
      createPlanetoidDustCloudNormalTexture(
        renderer,
        shapeParameters.noiseOffset,
        normalTextureSize,
        {
          ...cloudShape,
          swirliness,
        }
      )
    )
    dustCloudNormalTexture = cloudNormalTexture

    return () => {
      if (dustCloudNormalTexture === cloudNormalTexture) {
        dustCloudNormalTexture = undefined
      }
      disposeGeneratedTexture(cloudNormalTexture)
    }
  })

  const showCloudVolume = $derived(showDustClouds && dustCloudVolumetric)

  $effect(() => {
    if (!renderer || !showCloudVolume) return
    let cancelled = false
    void precompilePlanetoidPrograms(renderer, 'cloudVolume').then(() => {
      if (!cancelled) cloudVolumeProgramsReady = true
    })
    return () => {
      cancelled = true
    }
  })

  // The volume's weather map, baked at the colour map's size so the two line up texel for texel.
  $effect(() => {
    if (!renderer || !showCloudVolume || !cloudVolumeProgramsReady) {
      dustCloudVolumeTexture = undefined
      return
    }

    const volumeTexture = traceSpan('effect:dustCloudVolumeTexture', () =>
      createPlanetoidDustCloudVolumeTexture(
        renderer,
        shapeParameters.noiseOffset,
        colorTextureSize,
        {
          ...cloudShape,
          swirliness,
        }
      )
    )
    dustCloudVolumeTexture = volumeTexture

    return () => {
      if (dustCloudVolumeTexture === volumeTexture) {
        dustCloudVolumeTexture = undefined
      }
      disposeGeneratedTexture(volumeTexture)
    }
  })

  $effect(() => {
    const uniforms = cloudVolumeMaterial.uniforms
    uniforms.uCloudData.value = dustCloudVolumeTexture ?? null
    if (dustCloudTexture) {
      // The raymarcher samples without mipmaps, so the map must wrap across the east-west seam.
      dustCloudTexture.wrapS = RepeatWrapping
      dustCloudTexture.needsUpdate = true
    }
    uniforms.uCloudColor.value = dustCloudTexture ?? null
    setCloudVolumeShape(cloudVolumeMaterial, {
      cloudRadius: dustCloudRadius,
      planetRadius: meanRadius,
      depth: dustCloudVolumeDepth,
      density: dustCloudVolumeDensity,
      frequency: dustCloudFrequency,
    })
    // The atmosphere tints the sunlight on the clouds near the terminator. Its default intensity
    // gives the full tint; fainter atmospheres tint less.
    setCloudVolumeAtmosphere(
      cloudVolumeMaterial,
      showAtmosphere
        ? {
            palette: trackPalette(AtmospherePalettes[atmospherePalette]),
            terminatorWrap: atmosphereTerminatorWrap,
            tint: atmosphereIntensity / DefaultValues.atmosphereIntensity,
          }
        : undefined
    )
    if (!cloudVolumeExporting) {
      setCloudVolumeQuality(cloudVolumeMaterial, cloudVolumeQuality(dustCloudVolumeEffort))
    }
    invalidate()
  })

  /**
   * Switches the volumetric clouds to the export effort (true) or back to the preview effort
   * (false). Exports render synchronously between the two calls.
   */
  export function setCloudExportQuality(exporting: boolean) {
    cloudVolumeExporting = exporting
    const effort = exporting ? dustCloudVolumeExportEffort : dustCloudVolumeEffort
    setCloudVolumeQuality(cloudVolumeMaterial, cloudVolumeQuality(effort))
  }

  $effect(() => {
    if (!mapPreviewMaterial) return

    if (viewMode === 'normal') {
      mapPreviewMaterial.map =
        surfaceNormalTexture ?? (material?.normalMap as Texture | null | undefined) ?? null
    } else if (viewMode === 'texture') {
      mapPreviewMaterial.map =
        surfaceColorTexture ?? (material?.map as Texture | null | undefined) ?? null
    } else if (viewMode === 'cloudTexture') {
      mapPreviewMaterial.map = dustCloudTexture ?? null
    } else if (viewMode === 'cloudNormal') {
      mapPreviewMaterial.map = dustCloudNormalTexture ?? null
    } else if (viewMode === 'lavaTexture') {
      mapPreviewMaterial.map = lavaTexture ?? null
    } else if (viewMode === 'liquidTexture') {
      mapPreviewMaterial.map = liquidTexture ?? null
    } else {
      mapPreviewMaterial.map = null
    }

    // Honour the cloud alpha channel so coverage gaps are visible while debugging.
    mapPreviewMaterial.transparent = viewMode === 'cloudTexture'
    mapPreviewMaterial.needsUpdate = true
  })

  $effect(() => {
    if (!renderer || baseFeatures === undefined) return

    const shape = shapeParameters
    const textureSize = normalTextureSize
    const currentNormalStrength = normalStrength
    const currentEnableCraters = enableCraters
    const currentCraterCount = craterCount
    const currentCraterScale = craterScale
    const currentCraterStrength = craterStrength
    const currentCraterSharpness = craterSharpness
    const volcanoesEnabled = enableVolcanoes
    const currentVolcanoCount = volcanoCount
    const currentVolcanoScale = volcanoScale
    const currentVolcanoStrength = volcanoStrength
    const ridgesEnabled = enableRidges
    const riftsEnabled = enableRifts
    const currentRidgeStrength = ridgeStrength
    const currentRidgeElevation = ridgeElevation
    const currentRidgeFrequency = ridgeFrequency
    const currentRidgeSharpness = ridgeSharpness
    const currentRiftStrength = riftStrength
    const currentRiftFrequency = riftFrequency
    const currentRiftWidth = riftWidth
    const currentRiftSharpness = riftSharpness
    const currentRidgesRiftsBlend = ridgesRiftsBlend
    const currentSwirliness = swirliness

    const detailOptions = {
      surfaceDetail,
      lava,
      liquid: liquidTerrain,
      enableIceCaps,
      iceCapCoverage,
      iceCapEdgeNoise,
      snowExtent,
      snowCoverage,
      craterCount: currentCraterCount,
      craterScale: currentCraterScale,
      craterStrength: currentCraterStrength,
      craterSharpness: currentCraterSharpness,
      enableCraters: currentEnableCraters,
      enableVolcanoes: volcanoesEnabled,
      volcanoCount: currentVolcanoCount,
      volcanoScale: currentVolcanoScale,
      volcanoStrength: currentVolcanoStrength,
      enableRidges: ridgesEnabled,
      enableRifts: riftsEnabled,
      ridgeStrength: currentRidgeStrength,
      ridgeElevation: currentRidgeElevation,
      ridgeFrequency: currentRidgeFrequency,
      ridgeSharpness: currentRidgeSharpness,
      riftStrength: currentRiftStrength,
      riftFrequency: currentRiftFrequency,
      riftWidth: currentRiftWidth,
      riftSharpness: currentRiftSharpness,
      ridgesRiftsBlend: currentRidgesRiftsBlend,
      swirliness: currentSwirliness,
    }

    const normalTexture = traceSpan('effect:normalTexture', () =>
      createPlanetoidNormalTexture(renderer, shape.noiseOffset, textureSize, {
        ...detailOptions,
        features: baseFeatures,
      })
    )
    surfaceNormalTexture = normalTexture

    // The lake mask fills the same basins as the normal map, so it is baked from the same options.
    const liquidMask =
      liquidTerrain && liquidFeatures !== undefined
        ? traceSpan('effect:liquidTexture', () =>
            createPlanetoidLiquidTexture(renderer, shape.noiseOffset, textureSize, {
              ...detailOptions,
              features: liquidFeatures,
            })
          )
        : undefined
    liquidTexture = liquidMask

    if (material) {
      material.bumpMap = null
      material.normalMap = normalTexture
      material.bumpScale = 0
      material.normalScale = new Vector2(currentNormalStrength, currentNormalStrength)
      material.needsUpdate = true
    }

    return () => {
      if (surfaceNormalTexture === normalTexture) {
        surfaceNormalTexture = undefined
      }
      disposeGeneratedTexture(normalTexture)
      if (liquidMask) {
        if (liquidTexture === liquidMask) liquidTexture = undefined
        disposeGeneratedTexture(liquidMask)
      }
    }
  })

  $effect(() => {
    if (!renderer || !showLava || !lavaProgramsReady) {
      lavaTexture = undefined
      return
    }

    const texture = traceSpan('effect:lavaTexture', () =>
      createPlanetoidLavaTexture(renderer, shapeParameters.noiseOffset, colorTextureSize, {
        lava,
        enableVolcanoes,
        volcanoCount,
        volcanoScale,
        volcanoStrength,
        volcanoColorStrength,
      })
    )
    lavaTexture = texture

    return () => {
      if (lavaTexture === texture) {
        lavaTexture = undefined
      }
      disposeGeneratedTexture(texture)
    }
  })

  // Emission is added after lighting, so the lava keeps glowing on the night side.
  $effect(() => {
    if (!material) return
    const emissiveMap = showLava ? (lavaTexture ?? null) : null
    if (material.emissiveMap !== emissiveMap) {
      material.emissiveMap = emissiveMap
      material.needsUpdate = true
    }
    material.emissive.set(emissiveMap ? 0xffffff : 0x000000)
    material.emissiveIntensity = lavaIntensity
  })

  // The lake mask is the roughness map: the surface shader mixes toward the liquid roughness on it.
  $effect(() => {
    if (!material) return
    const roughnessMap = enableLiquid ? (liquidTexture ?? null) : null
    if (material.roughnessMap !== roughnessMap) {
      material.roughnessMap = roughnessMap
      material.needsUpdate = true
    }
    liquidRoughnessUniform.value = liquidRoughness
    invalidate()
  })

  // Rendering is on demand, and Threlte cannot see textures, materials or geometry being changed
  // directly, so request a frame whenever one of them does.
  $effect(() => {
    void [
      surfaceColorTexture,
      surfaceNormalTexture,
      liquidTexture,
      lavaTexture,
      dustCloudTexture,
      dustCloudNormalTexture,
      dustCloudVolumeTexture,
      massCentre,
      lavaIntensity,
      viewMode,
    ]
    invalidate()
  })

  onDestroy(() => {
    geometry.dispose()
    dustCloudGeometry.dispose()
    cloudVolumeMaterial.dispose()
  })

  const traceFrame = createFrameMonitor('planetoid')

  // autoInvalidate is off so this task does not keep the scene redrawing every frame.
  useTask(
    (delta) => {
      traceFrame(delta, () => ({
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        programs: renderer.info.programs?.length,
        textures: renderer.info.memory.textures,
        geometries: renderer.info.memory.geometries,
      }))

      if (mesh) {
        mesh.position.x = -massCentre.x
        mesh.position.y = -massCentre.y
        mesh.position.z = -massCentre.z
      }
    },
    { autoInvalidate: false }
  )
</script>

{#if viewMode === 'mesh'}
  <T.Mesh bind:ref={mesh} {geometry} rotation={[0, 0, 0]}>
    <T.MeshStandardMaterial
      bind:ref={material}
      {color}
      {roughness}
      {metalness}
      oncreate={(created) => {
        // Threlte treats on* function props as event listeners, so the hook is set here.
        created.onBeforeCompile = configureSurfaceMaterial
      }}
    />
    {#if showCloudVolume && dustCloudTexture && dustCloudVolumeTexture}
      <!-- The vertex shader grows the shell to the volume's top, past the geometry's bounds. -->
      <T.Mesh
        bind:ref={dustCloudMesh}
        geometry={dustCloudGeometry}
        material={cloudVolumeMaterial}
        scale={[dustCloudRadius, dustCloudRadius, dustCloudRadius]}
        renderOrder={1}
        frustumCulled={false}
        oncreate={(created) => {
          created.onBeforeRender = (_renderer, scene, camera) =>
            updateCloudVolumeFrame(cloudVolumeMaterial, created, scene, camera)
        }}
      />
    {:else if showDustClouds && dustCloudTexture}
      <T.Mesh
        bind:ref={dustCloudMesh}
        geometry={dustCloudGeometry}
        scale={[dustCloudRadius, dustCloudRadius, dustCloudRadius]}
        renderOrder={1}
      >
        <T.MeshStandardMaterial
          map={dustCloudTexture}
          normalMap={dustCloudNormalTexture}
          normalScale={dustCloudNormalScale}
          transparent
          depthWrite={false}
          roughness={1}
          metalness={0}
          oncreate={(created) => {
            created.onBeforeCompile = configureNightSideLighting
          }}
        />
      </T.Mesh>
    {/if}
  </T.Mesh>

  {#if showAtmosphere}
    <PlanetoidAtmosphere
      planetRadius={atmospherePlanetRadius}
      thickness={atmosphereThickness}
      dropoff={atmosphereDropoff}
      intensity={atmosphereIntensity}
      terminatorWrap={atmosphereTerminatorWrap}
      palette={AtmospherePalettes[atmospherePalette]}
    />
  {/if}
{:else}
  <T.Mesh bind:ref={mapPreviewMesh} scale={[3.8, 3.8, 1]} renderOrder={10}>
    <T.PlaneGeometry args={[1.8, 0.9]} />
    <T.MeshBasicMaterial bind:ref={mapPreviewMaterial} toneMapped={false} />
  </T.Mesh>
{/if}
