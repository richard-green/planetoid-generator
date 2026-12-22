<script lang="ts">
  import { T, useThrelte } from '@threlte/core'
  import { OrbitControls, interactivity } from '@threlte/extras'
  import { Group, MOUSE } from 'three'
  import type { OrbitControls as OrbitControlsImpl } from 'three/examples/jsm/controls/OrbitControls.js'
  import { onDestroy } from 'svelte'
  import { downloadScenePng as downloadScenePngFile } from '../../utils/downloadScenePng'
  import {
    applyCameraView,
    CameraViewLimits,
    readCameraView,
    type CameraView,
  } from '../../utils/cameraView'
  import Planetoid from './Planetoid/Planetoid.svelte'
  import EmissiveBloom from './Bloom/EmissiveBloom.svelte'
  import { DefaultValues, type PlanetoidViewMode } from './Planetoid/PlanetoidSettings'
  import type {
    DustCloudWeights,
    SurfaceDetailSizes,
    SurfaceDetailWeights,
  } from './Planetoid/PlanetoidSettings'
  import type { PlanetoidPaletteName } from './Planetoid/PlanetoidPalettes'
  import type { DustCloudPaletteName } from './Planetoid/DustCloudPalettes'
  import type { AtmospherePaletteName } from './Atmosphere/AtmospherePalettes'
  import type { TextureSize } from '../../types/textureSize'
  import type { IceCapPaletteName } from './Planetoid/IceCapPalettes'
  import type { LiquidPaletteName } from './Planetoid/LiquidPalettes'
  import { DefaultExportValues, DefaultSceneValues, type ExportSettings } from './SceneSettings'
  import { sunPosition } from './SceneSettings'

  type Props = {
    enableIceCaps?: boolean
    iceCapCoverage?: number
    iceCapEdgeNoise?: number
    snowExtent?: number
    snowCoverage?: number
    iceCapColor?: string
    iceCapPalette?: IceCapPaletteName
    viewMode?: PlanetoidViewMode
    palette?: PlanetoidPaletteName
    surfaceTint?: string
    colorScale?: number
    tintShadowFloor?: number
    swirliness?: number
    colorNoiseFrequency?: number
    colorNoiseOctaves?: number
    colorNoisePersistence?: number
    colorNoiseLacunarity?: number
    colorSwirlFrequency?: number
    colorSwirlOctaves?: number
    colorSwirlPersistence?: number
    colorSwirlLacunarity?: number
    enableDustClouds?: boolean
    dustCloudCoverage?: number
    dustCloudWeights?: DustCloudWeights
    dustCloudPalette?: DustCloudPaletteName
    dustCloudOpacity?: number
    dustCloudElevation?: number
    dustCloudFrequency?: number
    dustCloudSwirliness?: number
    dustCloudCoriolis?: number
    dustCloudBanding?: number
    dustCloudStormCount?: number
    dustCloudStormSize?: number
    dustCloudWispiness?: number
    dustCloudNormalStrength?: number
    dustCloudVolumetric?: boolean
    dustCloudVolumeDepth?: number
    dustCloudVolumeDensity?: number
    dustCloudVolumeEffort?: number
    dustCloudVolumeExportEffort?: number
    enableSurfaceDetail?: boolean
    surfaceDetailWeights?: SurfaceDetailWeights
    surfaceDetailSizes?: SurfaceDetailSizes
    surfaceDetailScale?: number
    surfaceDetailStrength?: number
    surfaceDetailAlbedo?: number
    surfaceDetailStrata?: number
    enableLava?: boolean
    lavaCrackCoverage?: number
    lavaCrackWidth?: number
    lavaCrackScale?: number
    lavaLakeCoverage?: number
    lavaLakeSize?: number
    lavaTemperature?: number
    lavaIntensity?: number
    lavaCrust?: number
    lavaEdgeGlow?: number
    lavaCoolColor?: string
    lavaHotColor?: string
    lavaCoreColor?: string
    lavaBloomStrength?: number
    lavaBloomRadius?: number
    lavaBloomThreshold?: number
    enableLiquid?: boolean
    liquidPalette?: LiquidPaletteName
    liquidColor?: string
    liquidCoverage?: number
    liquidSize?: number
    liquidDepthFalloff?: number
    liquidRoughness?: number
    liquidShore?: number
    liquidSaturation?: number
    atmospherePalette?: AtmospherePaletteName
    enableAtmosphere?: boolean
    atmosphereIntensity?: number
    atmosphereThickness?: number
    atmosphereDropoff?: number
    atmosphereTerminatorWrap?: number
    seed?: number
    largeScale?: number
    mediumScale?: number
    smallScale?: number
    mediumFrequency?: number
    smallFrequency?: number
    normalStrength?: number
    enableCraters?: boolean
    craterCount?: number
    craterScale?: number
    craterStrength?: number
    craterSharpness?: number
    craterColorStrength?: number
    enableVolcanoes?: boolean
    volcanoCount?: number
    volcanoScale?: number
    volcanoStrength?: number
    volcanoColorStrength?: number
    ridgeColorWeight?: number
    riftColorWeight?: number
    enableRidges?: boolean
    enableRifts?: boolean
    ridgeStrength?: number
    ridgeElevation?: number
    ridgeFrequency?: number
    ridgeSharpness?: number
    riftStrength?: number
    riftFrequency?: number
    riftWidth?: number
    riftSharpness?: number
    ridgesRiftsBlend?: number
    roughness?: number
    metalness?: number
    autoRotate?: boolean
    axialTilt?: number
    sunElevation?: number
    sunAscension?: number
    triangleDetail?: number
    normalTextureSize?: TextureSize
    colorTextureSize?: TextureSize
  }

  let {
    enableIceCaps = DefaultValues.enableIceCaps,
    iceCapCoverage = DefaultValues.iceCapCoverage,
    iceCapEdgeNoise = DefaultValues.iceCapEdgeNoise,
    snowExtent = DefaultValues.snowExtent,
    snowCoverage = DefaultValues.snowCoverage,
    iceCapColor = DefaultValues.iceCapColor,
    iceCapPalette = DefaultValues.iceCapPalette,
    viewMode = 'mesh',
    palette = DefaultValues.palette,
    surfaceTint = DefaultValues.surfaceTint,
    colorScale = DefaultValues.colorScale,
    tintShadowFloor = DefaultValues.tintShadowFloor,
    swirliness = DefaultValues.swirliness,
    colorNoiseFrequency = DefaultValues.colorNoiseFrequency,
    colorNoiseOctaves = DefaultValues.colorNoiseOctaves,
    colorNoisePersistence = DefaultValues.colorNoisePersistence,
    colorNoiseLacunarity = DefaultValues.colorNoiseLacunarity,
    colorSwirlFrequency = DefaultValues.colorSwirlFrequency,
    colorSwirlOctaves = DefaultValues.colorSwirlOctaves,
    colorSwirlPersistence = DefaultValues.colorSwirlPersistence,
    colorSwirlLacunarity = DefaultValues.colorSwirlLacunarity,
    enableDustClouds = DefaultValues.enableDustClouds,
    dustCloudCoverage = DefaultValues.dustCloudCoverage,
    dustCloudWeights = DefaultValues.dustCloudWeights,
    dustCloudPalette = DefaultValues.dustCloudPalette,
    dustCloudOpacity = DefaultValues.dustCloudOpacity,
    dustCloudElevation = DefaultValues.dustCloudElevation,
    dustCloudFrequency = DefaultValues.dustCloudFrequency,
    dustCloudSwirliness = DefaultValues.dustCloudSwirliness,
    dustCloudCoriolis = DefaultValues.dustCloudCoriolis,
    dustCloudBanding = DefaultValues.dustCloudBanding,
    dustCloudStormCount = DefaultValues.dustCloudStormCount,
    dustCloudStormSize = DefaultValues.dustCloudStormSize,
    dustCloudWispiness = DefaultValues.dustCloudWispiness,
    dustCloudNormalStrength = DefaultValues.dustCloudNormalStrength,
    dustCloudVolumetric = DefaultValues.dustCloudVolumetric,
    dustCloudVolumeDepth = DefaultValues.dustCloudVolumeDepth,
    dustCloudVolumeDensity = DefaultValues.dustCloudVolumeDensity,
    dustCloudVolumeEffort = DefaultValues.dustCloudVolumeEffort,
    dustCloudVolumeExportEffort = DefaultValues.dustCloudVolumeExportEffort,
    enableSurfaceDetail = DefaultValues.enableSurfaceDetail,
    surfaceDetailWeights = DefaultValues.surfaceDetailWeights,
    surfaceDetailSizes = DefaultValues.surfaceDetailSizes,
    surfaceDetailScale = DefaultValues.surfaceDetailScale,
    surfaceDetailStrength = DefaultValues.surfaceDetailStrength,
    surfaceDetailAlbedo = DefaultValues.surfaceDetailAlbedo,
    surfaceDetailStrata = DefaultValues.surfaceDetailStrata,
    enableLava = DefaultValues.enableLava,
    lavaCrackCoverage = DefaultValues.lavaCrackCoverage,
    lavaCrackWidth = DefaultValues.lavaCrackWidth,
    lavaCrackScale = DefaultValues.lavaCrackScale,
    lavaLakeCoverage = DefaultValues.lavaLakeCoverage,
    lavaLakeSize = DefaultValues.lavaLakeSize,
    lavaTemperature = DefaultValues.lavaTemperature,
    lavaIntensity = DefaultValues.lavaIntensity,
    lavaCrust = DefaultValues.lavaCrust,
    lavaEdgeGlow = DefaultValues.lavaEdgeGlow,
    lavaCoolColor = DefaultValues.lavaCoolColor,
    lavaHotColor = DefaultValues.lavaHotColor,
    lavaCoreColor = DefaultValues.lavaCoreColor,
    lavaBloomStrength = DefaultValues.lavaBloomStrength,
    lavaBloomRadius = DefaultValues.lavaBloomRadius,
    lavaBloomThreshold = DefaultValues.lavaBloomThreshold,
    enableLiquid = DefaultValues.enableLiquid,
    liquidPalette = DefaultValues.liquidPalette,
    liquidColor = DefaultValues.liquidColor,
    liquidCoverage = DefaultValues.liquidCoverage,
    liquidSize = DefaultValues.liquidSize,
    liquidDepthFalloff = DefaultValues.liquidDepthFalloff,
    liquidRoughness = DefaultValues.liquidRoughness,
    liquidShore = DefaultValues.liquidShore,
    liquidSaturation = DefaultValues.liquidSaturation,
    atmospherePalette = DefaultValues.atmospherePalette,
    enableAtmosphere = DefaultValues.enableAtmosphere,
    atmosphereIntensity = DefaultValues.atmosphereIntensity,
    atmosphereThickness = DefaultValues.atmosphereThickness,
    atmosphereDropoff = DefaultValues.atmosphereDropoff,
    atmosphereTerminatorWrap = DefaultValues.atmosphereTerminatorWrap,
    seed = DefaultValues.seed,
    largeScale = DefaultValues.largeScale,
    mediumScale = DefaultValues.mediumScale,
    smallScale = DefaultValues.smallScale,
    mediumFrequency = DefaultValues.mediumFrequency,
    smallFrequency = DefaultValues.smallFrequency,
    normalStrength = DefaultValues.normalStrength,
    enableCraters = DefaultValues.enableCraters,
    craterCount = DefaultValues.craterCount,
    craterScale = DefaultValues.craterScale,
    craterStrength = DefaultValues.craterStrength,
    craterSharpness = DefaultValues.craterSharpness,
    craterColorStrength = DefaultValues.craterColorStrength,
    enableVolcanoes = DefaultValues.enableVolcanoes,
    volcanoCount = DefaultValues.volcanoCount,
    volcanoScale = DefaultValues.volcanoScale,
    volcanoStrength = DefaultValues.volcanoStrength,
    volcanoColorStrength = DefaultValues.volcanoColorStrength,
    ridgeColorWeight = DefaultValues.ridgeColorWeight,
    riftColorWeight = DefaultValues.riftColorWeight,
    enableRidges = DefaultValues.enableRidges,
    enableRifts = DefaultValues.enableRifts,
    ridgeStrength = DefaultValues.ridgeStrength,
    ridgeElevation = DefaultValues.ridgeElevation,
    ridgeFrequency = DefaultValues.ridgeFrequency,
    ridgeSharpness = DefaultValues.ridgeSharpness,
    riftStrength = DefaultValues.riftStrength,
    riftFrequency = DefaultValues.riftFrequency,
    riftWidth = DefaultValues.riftWidth,
    riftSharpness = DefaultValues.riftSharpness,
    ridgesRiftsBlend = DefaultValues.ridgesRiftsBlend,
    roughness = DefaultValues.roughness,
    metalness = DefaultValues.metalness,
    autoRotate = false,
    axialTilt = DefaultSceneValues.axialTilt,
    sunElevation = DefaultSceneValues.sunElevation,
    sunAscension = DefaultSceneValues.sunAscension,
    triangleDetail = DefaultValues.triangleDetail,
    normalTextureSize = DefaultValues.normalTextureSize,
    colorTextureSize = DefaultValues.colorTextureSize,
  }: Props = $props()

  const settings = $derived({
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
    lavaBloomStrength,
    lavaBloomRadius,
    lavaBloomThreshold,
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
  })

  type PlanetoidExports = {
    downloadTextureMapPng: (fileName?: string) => Promise<boolean>
    downloadNormalMapPng: (fileName?: string) => Promise<boolean>
    downloadDustCloudTexturePng: (fileName?: string) => Promise<boolean>
    downloadDustCloudNormalMapPng: (fileName?: string) => Promise<boolean>
    framingRadius: () => number
    spinClouds: (radians: number) => void
    setCloudExportQuality: (exporting: boolean) => void
  }

  type ViewCameraState = {
    position: [number, number, number]
    target: [number, number, number]
  }

  type ViewCameraStateKey = 'mesh' | 'map'

  let planetoidRef: PlanetoidExports | undefined = $state(undefined)
  let controlsRef: OrbitControlsImpl | undefined = $state(undefined)
  let planetarySystem: Group | undefined = $state(undefined)
  let previousViewMode: PlanetoidViewMode = 'mesh'
  const viewCameraStateByKey: Record<ViewCameraStateKey, ViewCameraState> = {
    mesh: {
      position: [0, 0, 7],
      target: [0, 0, 0],
    },
    map: {
      position: [0, 0, 7],
      target: [0, 0, 0],
    },
  }

  const { camera, renderer, scene, invalidate } = useThrelte()
  let bloomRef: EmissiveBloom | undefined = $state(undefined)
  const tiltRadians = $derived(viewMode === 'mesh' ? (axialTilt * Math.PI) / 180 : 0)
  const lightPosition = $derived(sunPosition(sunElevation, sunAscension))

  // Radians per second.
  const AUTO_ROTATE_SPEED = 0.18
  // The cloud layer's extra spin, as a share of the planet's rate.
  const CLOUD_EXTRA_SPIN = 0.2

  $effect(() => {
    if (viewMode !== 'mesh' || !autoRotate) return
    let previousTime = performance.now()
    let frame: number
    function rotate(time: number) {
      const delta = Math.min((time - previousTime) / 1000, 0.1)
      previousTime = time
      if (planetarySystem) planetarySystem.rotation.y += delta * AUTO_ROTATE_SPEED
      // The clouds turn with the planet plus a little more, so the weather drifts.
      planetoidRef?.spinClouds(delta * AUTO_ROTATE_SPEED * CLOUD_EXTRA_SPIN)
      invalidate()
      frame = requestAnimationFrame(rotate)
    }
    frame = requestAnimationFrame(rotate)
    return () => cancelAnimationFrame(frame)
  })

  interactivity()

  scene.background = null

  onDestroy(() => {
    scene.background = null
  })

  function viewCameraStateKey(mode: PlanetoidViewMode): ViewCameraStateKey {
    return mode === 'mesh' ? 'mesh' : 'map'
  }

  function saveCurrentViewCameraState(mode: PlanetoidViewMode) {
    if (!controlsRef) return

    const stateKey = viewCameraStateKey(mode)

    const position = $camera.position
    const target = controlsRef.target

    viewCameraStateByKey[stateKey] = {
      position: [position.x, position.y, position.z],
      target: [target.x, target.y, target.z],
    }
  }

  function restoreViewCameraState(mode: PlanetoidViewMode) {
    if (!controlsRef) return

    const stateKey = viewCameraStateKey(mode)

    const state = viewCameraStateByKey[stateKey]
    $camera.position.set(state.position[0], state.position[1], state.position[2])
    controlsRef.target.set(state.target[0], state.target[1], state.target[2])
    controlsRef.update()
  }

  $effect(() => {
    if (!controlsRef) return

    const currentViewMode = viewMode
    const previousStateKey = viewCameraStateKey(previousViewMode)
    const currentStateKey = viewCameraStateKey(currentViewMode)

    if (previousViewMode !== currentViewMode) {
      saveCurrentViewCameraState(previousViewMode)
      planetarySystem?.rotation.set(0, 0, 0)
      if (previousStateKey !== currentStateKey) {
        restoreViewCameraState(currentViewMode)
      }
    }

    previousViewMode = currentViewMode
  })

  $effect(() => {
    if (!controlsRef) return

    const isMeshMode = viewMode === 'mesh'

    controlsRef.enableRotate = isMeshMode
    controlsRef.enablePan = !isMeshMode
    controlsRef.screenSpacePanning = true
    controlsRef.minDistance = isMeshMode
      ? CameraViewLimits.distance.min
      : CameraViewLimits.mapDistance.min
    controlsRef.maxDistance = isMeshMode
      ? CameraViewLimits.distance.max
      : CameraViewLimits.mapDistance.max
    controlsRef.zoomToCursor = !isMeshMode
    controlsRef.mouseButtons.LEFT = isMeshMode ? MOUSE.ROTATE : MOUSE.PAN
    controlsRef.mouseButtons.RIGHT = isMeshMode ? MOUSE.ROTATE : MOUSE.PAN
    controlsRef.update()
  })

  export async function downloadTextureMapPng(fileName?: string) {
    return (await planetoidRef?.downloadTextureMapPng(fileName)) ?? false
  }

  export async function downloadNormalMapPng(fileName?: string) {
    return (await planetoidRef?.downloadNormalMapPng(fileName)) ?? false
  }

  export async function downloadDustCloudTexturePng(fileName?: string) {
    return (await planetoidRef?.downloadDustCloudTexturePng(fileName)) ?? false
  }

  export async function downloadDustCloudNormalMapPng(fileName?: string) {
    return (await planetoidRef?.downloadDustCloudNormalMapPng(fileName)) ?? false
  }

  export function downloadScenePng(
    fileName = 'planetoid-render.png',
    { exportSize, fitToFrame }: ExportSettings = DefaultExportValues
  ) {
    const radius = planetoidRef?.framingRadius() ?? 0
    // Volumetric clouds render the export at their export effort; the preview's resumes after.
    planetoidRef?.setCloudExportQuality(true)
    try {
      return downloadScenePngFile(renderer, scene, $camera, fileName, {
        size: exportSize,
        framing: fitToFrame && radius > 0 ? { radius, target: controlsRef?.target } : undefined,
        afterRender: () => bloomRef?.render(),
      })
    } finally {
      planetoidRef?.setCloudExportQuality(false)
    }
  }

  export function setCameraView(view: CameraView) {
    if (!controlsRef) return
    applyCameraView($camera, controlsRef, view)
    invalidate()
  }

  export function getCameraView(): CameraView | undefined {
    return controlsRef ? readCameraView($camera, controlsRef) : undefined
  }
</script>

<T.PerspectiveCamera makeDefault position={[0, 0, 6]}>
  <OrbitControls
    bind:ref={controlsRef}
    enableRotate={viewMode === 'mesh'}
    enableZoom={true}
    enablePan={viewMode !== 'mesh'}
    zoomToCursor={false}
    minDistance={CameraViewLimits.distance.min}
    maxDistance={CameraViewLimits.distance.max}
    zoomSpeed={1.2}
    enableDamping={true}
    dampingFactor={0.2}
  />
</T.PerspectiveCamera>

<T.AmbientLight intensity={0.05} />
<T.DirectionalLight position={lightPosition} intensity={6} />

<T.Group rotation={[0, 0, tiltRadians]}>
  <T.Group bind:ref={planetarySystem}>
    <Planetoid bind:this={planetoidRef} {settings} />
  </T.Group>
</T.Group>

{#if viewMode === 'mesh' && enableLava && lavaBloomStrength > 0}
  <EmissiveBloom
    bind:this={bloomRef}
    strength={lavaBloomStrength}
    radius={lavaBloomRadius}
    threshold={lavaBloomThreshold}
  />
{/if}
