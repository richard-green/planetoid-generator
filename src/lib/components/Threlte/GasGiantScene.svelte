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
  import GasGiant from './GasGiant/GasGiant.svelte'
  import {
    DefaultValues,
    type GasGiantSettings,
    type GasGiantViewMode,
  } from './GasGiant/GasGiantSettings'
  import { DefaultExportValues, DefaultSceneValues, type ExportSettings } from './SceneSettings'
  import PlanetaryRingShadow from './Rings/RingShadow.svelte'
  import PlanetaryRings from './Rings/Rings.svelte'
  import type { RingSettings } from './Rings/RingSettings'
  import { sunPosition } from './SceneSettings'

  type Props = Partial<GasGiantSettings> & {
    autoRotate?: boolean
    axialTilt?: number
    sunElevation?: number
    sunAscension?: number
    viewMode?: GasGiantViewMode
  }

  let {
    viewMode = 'mesh',
    palette = DefaultValues.palette,
    surfaceTint = DefaultValues.surfaceTint,
    colorScale = DefaultValues.colorScale,
    tintShadowFloor = DefaultValues.tintShadowFloor,
    seed = DefaultValues.seed,
    cloudBandCount = DefaultValues.cloudBandCount,
    cloudBandSharpness = DefaultValues.cloudBandSharpness,
    cloudChaos = DefaultValues.cloudChaos,
    cloudTurbulence = DefaultValues.cloudTurbulence,
    enableStorms = DefaultValues.enableStorms,
    stormCount = DefaultValues.stormCount,
    stormScale = DefaultValues.stormScale,
    stormPower = DefaultValues.stormPower,
    stormStrength = DefaultValues.stormStrength,
    stormColorStrength = DefaultValues.stormColorStrength,
    normalStrength = DefaultValues.normalStrength,
    roughness = DefaultValues.roughness,
    metalness = DefaultValues.metalness,
    enableAtmosphere = DefaultValues.enableAtmosphere,
    atmospherePalette = DefaultValues.atmospherePalette,
    atmosphereIntensity = DefaultValues.atmosphereIntensity,
    atmosphereThickness = DefaultValues.atmosphereThickness,
    atmosphereDropoff = DefaultValues.atmosphereDropoff,
    atmosphereTerminatorWrap = DefaultValues.atmosphereTerminatorWrap,
    autoRotate = false,
    axialTilt = DefaultSceneValues.axialTilt,
    sunElevation = DefaultSceneValues.sunElevation,
    sunAscension = DefaultSceneValues.sunAscension,
    normalTextureSize = DefaultValues.normalTextureSize,
    colorTextureSize = DefaultValues.colorTextureSize,
    enableRings = DefaultValues.enableRings,
    ringPalette = DefaultValues.ringPalette,
    ringInnerRadius = DefaultValues.ringInnerRadius,
    ringOuterRadius = DefaultValues.ringOuterRadius,
    ringBandCount = DefaultValues.ringBandCount,
    ringBandSharpness = DefaultValues.ringBandSharpness,
    ringBandRegularity = DefaultValues.ringBandRegularity,
    ringDensity = DefaultValues.ringDensity,
    ringTextureScale = DefaultValues.ringTextureScale,
    ringGranularity = DefaultValues.ringGranularity,
    ringPaletteInfluence = DefaultValues.ringPaletteInfluence,
    ringSolarization = DefaultValues.ringSolarization,
    ringOpacity = DefaultValues.ringOpacity,
    ringNoise = DefaultValues.ringNoise,
    ringParticleContrast = DefaultValues.ringParticleContrast,
    ringParticleDensity = DefaultValues.ringParticleDensity,
    ringParticleSize = DefaultValues.ringParticleSize,
  }: Props = $props()

  let controlsRef: OrbitControlsImpl | undefined = $state(undefined)
  let planetarySystem: Group | undefined = $state(undefined)
  let previousViewMode: GasGiantViewMode = 'mesh'
  const viewCameraState = {
    mesh: { position: [0, 2, 9] as const, target: [0, 0, 0] as const },
    map: { position: [0, 0, 7] as const, target: [0, 0, 0] as const },
  }
  type GasGiantExports = {
    downloadTextureMapPng: (fileName?: string) => Promise<boolean>
    downloadNormalMapPng: (fileName?: string) => Promise<boolean>
  }
  let gasGiantRef: GasGiantExports | undefined = $state(undefined)
  const { camera, renderer, scene, invalidate } = useThrelte()

  interactivity()

  scene.background = null

  onDestroy(() => {
    scene.background = null
  })

  $effect(() => {
    if (!controlsRef) return

    const isMeshMode = viewMode === 'mesh'
    const previousKey = previousViewMode === 'mesh' ? 'mesh' : 'map'
    const currentKey = isMeshMode ? 'mesh' : 'map'

    if (previousViewMode !== viewMode) {
      const position = $camera.position
      const target = controlsRef.target
      viewCameraState[previousKey] = {
        position: [position.x, position.y, position.z],
        target: [target.x, target.y, target.z],
      }

      if (previousKey !== currentKey) {
        const state = viewCameraState[currentKey]
        $camera.position.set(...state.position)
        controlsRef.target.set(...state.target)
      }
      planetarySystem?.rotation.set(0, 0, 0)
      ringSpin = 0
    }

    previousViewMode = viewMode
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
    return (await gasGiantRef?.downloadTextureMapPng(fileName)) ?? false
  }

  export async function downloadNormalMapPng(fileName?: string) {
    return (await gasGiantRef?.downloadNormalMapPng(fileName)) ?? false
  }

  // Matches the planet and ring radius the scene renders with.
  const PLANET_RADIUS = 2

  /** Radius that holds the planet, its atmosphere shell and its rings at any tilt. */
  function framingRadius() {
    if (viewMode !== 'mesh') return 0
    const ringOuter = Math.max(ringOuterRadius, ringInnerRadius + 0.05) * PLANET_RADIUS
    const showAtmosphere = enableAtmosphere && atmosphereIntensity > 0
    return Math.max(
      PLANET_RADIUS,
      enableRings ? ringOuter : 0,
      showAtmosphere ? PLANET_RADIUS + atmosphereThickness * 2 : 0
    )
  }

  export function downloadScenePng(
    fileName = 'gas-giant-render.png',
    { exportSize, fitToFrame }: ExportSettings = DefaultExportValues
  ) {
    const radius = framingRadius()
    return downloadScenePngFile(renderer, scene, $camera, fileName, {
      size: exportSize,
      supersample: 2,
      fitViewport: true,
      framing: fitToFrame && radius > 0 ? { radius, target: controlsRef?.target } : undefined,
    })
  }

  export function setCameraView(view: CameraView) {
    if (!controlsRef) return
    applyCameraView($camera, controlsRef, view)
    invalidate()
  }

  export function getCameraView(): CameraView | undefined {
    return controlsRef ? readCameraView($camera, controlsRef) : undefined
  }

  const settings: GasGiantSettings = $derived({
    palette,
    surfaceTint,
    colorScale,
    tintShadowFloor,
    seed,
    cloudBandCount,
    cloudBandSharpness,
    cloudChaos,
    cloudTurbulence,
    enableStorms,
    stormCount,
    stormScale,
    stormPower,
    stormStrength,
    stormColorStrength,
    normalStrength,
    roughness,
    metalness,
    enableAtmosphere,
    atmospherePalette,
    atmosphereIntensity,
    atmosphereThickness,
    atmosphereDropoff,
    atmosphereTerminatorWrap,
    normalTextureSize,
    colorTextureSize,
    enableRings,
    ringPalette,
    ringInnerRadius,
    ringOuterRadius,
    ringBandCount,
    ringBandSharpness,
    ringBandRegularity,
    ringDensity,
    ringTextureScale,
    ringGranularity,
    ringPaletteInfluence,
    ringSolarization,
    ringOpacity,
    ringNoise,
    ringParticleContrast,
    ringParticleDensity,
    ringParticleSize,
  })

  const ringSettings: RingSettings = $derived({
    enableRings,
    ringPalette,
    ringInnerRadius,
    ringOuterRadius,
    ringBandCount,
    ringBandSharpness,
    ringBandRegularity,
    ringDensity,
    ringTextureScale,
    ringGranularity,
    ringPaletteInfluence,
    ringSolarization,
    ringOpacity,
    ringNoise,
    ringParticleContrast,
    ringParticleDensity,
    ringParticleSize,
  })

  const planetSettings: GasGiantSettings = $derived(settings)
  const tiltRadians = $derived(viewMode === 'mesh' ? (axialTilt * Math.PI) / 180 : 0)
  const lightPosition = $derived(sunPosition(sunElevation, sunAscension))

  let ringSpin = $state(0)

  $effect(() => {
    if (viewMode !== 'mesh' || !autoRotate) return
    let previousTime = performance.now()
    let frame: number
    function rotate(time: number) {
      const delta = Math.min((time - previousTime) / 1000, 0.1)
      previousTime = time
      if (planetarySystem) planetarySystem.rotation.y += delta * 0.18
      ringSpin += delta * 0.06
      invalidate()
      frame = requestAnimationFrame(rotate)
    }
    frame = requestAnimationFrame(rotate)
    return () => cancelAnimationFrame(frame)
  })
</script>

<T.PerspectiveCamera makeDefault position={[0, 2, 9]}>
  <OrbitControls
    bind:ref={controlsRef}
    enableRotate={true}
    enableZoom={true}
    enablePan={false}
    zoomToCursor={false}
    minDistance={CameraViewLimits.distance.min}
    maxDistance={CameraViewLimits.distance.max}
    zoomSpeed={1.2}
    enableDamping={true}
    dampingFactor={0.2}
  />
</T.PerspectiveCamera>

<T.AmbientLight intensity={0.08} />
<T.DirectionalLight position={lightPosition} intensity={6} />

<T.Group rotation={[0, 0, tiltRadians]}>
  <T.Group bind:ref={planetarySystem}>
    <GasGiant bind:this={gasGiantRef} settings={planetSettings} {viewMode} />
    {#if viewMode === 'mesh'}
      <PlanetaryRingShadow settings={ringSettings} {seed} planetRadius={2} {lightPosition} />
      <PlanetaryRings
        settings={ringSettings}
        {seed}
        planetRadius={2}
        {lightPosition}
        spin={ringSpin}
      />
    {/if}
  </T.Group>
</T.Group>
