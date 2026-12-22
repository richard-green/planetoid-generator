<script lang="ts">
  import Canvas from '../lib/components/Threlte/SceneCanvas.svelte'
  import '../styles/common.css'
  import CollapsibleControl from '../lib/components/Controls/CollapsibleControl.svelte'
  import ExportSplitButton from '../lib/components/Controls/ExportSplitButton.svelte'
  import FullscreenControl from '../lib/components/Controls/FullscreenControl.svelte'
  import WebGLFailure from '../lib/components/Threlte/WebGLFailure.svelte'
  import RenderViewport from '../lib/components/Threlte/RenderViewport.svelte'
  import PresetManager, {
    type PresetListItem,
  } from '../lib/components/Controls/PresetManager.svelte'
  import { registerSettingsAutomation } from '../lib/automation'
  import { setDiagnosticSettings } from '../lib/utils/gpuDiagnostics'
  import type { CameraView } from '../lib/utils/cameraView'
  import { downloadPresetJson } from '../lib/utils/downloadJson'
  import { fileTimestamp as getTimestamp } from '../lib/utils/fileTimestamp'
  import PalettePicker from '../lib/components/Controls/PalettePicker.svelte'
  import SeedControl from '../lib/components/Controls/SeedControl.svelte'
  import NumberInput from '../lib/components/Controls/NumberInput.svelte'
  import ColorPicker from '../lib/components/Controls/ColorPicker.svelte'
  import TextureSizeControl from '../lib/components/Controls/TextureSizeControl.svelte'
  import ViewModeControl from '../lib/components/Controls/ViewModeControl.svelte'
  import PageTitle from '../lib/components/Layout/PageTitle.svelte'
  import {
    IceCapPaletteLabels,
    IceCapPaletteNames,
    IceCapPalettes,
  } from '../lib/components/Threlte/Planetoid/IceCapPalettes'
  import {
    LiquidPaletteLabels,
    LiquidPaletteNames,
    LiquidPalettes,
  } from '../lib/components/Threlte/Planetoid/LiquidPalettes'
  import PlanetoidScene from '../lib/components/Threlte/PlanetoidScene.svelte'
  import {
    PlanetoidPalettes,
    PlanetoidPaletteNames,
  } from '../lib/components/Threlte/Planetoid/PlanetoidPalettes'
  import {
    DustCloudPaletteLabels,
    DustCloudPaletteNames,
    DustCloudPalettes,
  } from '../lib/components/Threlte/Planetoid/DustCloudPalettes'
  import {
    AtmospherePaletteLabels,
    AtmospherePaletteNames,
    AtmospherePalettes,
  } from '../lib/components/Threlte/Atmosphere/AtmospherePalettes'
  import {
    buildPlanetoidCliCommand,
    DefaultValues,
    DustCloudStyleLabels,
    DustCloudStyleNames,
    SurfaceDetailLayerLabels,
    SurfaceDetailLayerNames,
    type SurfaceDetailLayer,
    mergePlanetoidPresetSettings,
    PlanetoidNumericControls as controls,
    PlanetoidRangeLabels,
    PlanetoidSchema as schema,
    PlanetoidViewModeLabels,
    PlanetoidViewModeNames,
    sanitizePlanetoidPresetSettings,
    PlanetoidUiLabels,
    sanitizePlanetoidSettings,
    type PlanetoidRangeKey,
    type PlanetoidSettings,
    toPlanetoidPresetSettings,
    type PlanetoidViewMode,
    PlanetoidSchema,
  } from '../lib/components/Threlte/Planetoid/PlanetoidSettings'
  import {
    DefaultSceneValues,
    SceneSchema,
    sanitizeSceneSettings,
    type SceneSettings,
  } from '../lib/components/Threlte/SceneSettings'
  import {
    reportMissingSettingControls,
    settingControlId as controlId,
  } from '../lib/types/settingsSchema'
  import { BUILTIN_PRESETS, type PlanetoidPreset } from '../presets/Planetoids'

  const { onOpenWelcome = () => {} }: { onOpenWelcome?: () => void } = $props()

  const PLANETOID_SETTINGS_STORAGE_KEY = 'planetoid-view-settings-v1'
  const PLANETOID_UI_STORAGE_KEY = 'planetoid-view-ui-v1'
  const PLANETOID_PRESETS_STORAGE_KEY = 'planetoid-view-presets-v1'

  type PlanetoidUiState = {
    viewMode: PlanetoidViewMode
    autoRotate?: boolean
    sceneSettings?: SceneSettings
    viewModeSectionOpen: boolean
    cratersEnabled: boolean
    volcanoesEnabled: boolean
    ridgesEnabled: boolean
    riftsEnabled: boolean
    colorSettingsSectionOpen: boolean
    textureResolutionSectionOpen: boolean
    materialPropertiesSectionOpen: boolean
    geometryPropertiesSectionOpen: boolean
    craterSectionOpen: boolean
    volcanoSectionOpen: boolean
    ridgeSectionOpen: boolean
    riftSectionOpen: boolean
  }

  const DEFAULT_VALUES: PlanetoidSettings = { ...DefaultValues }

  let planetoid = $state<PlanetoidSettings>({ ...DEFAULT_VALUES })
  let sceneSettings = $state<SceneSettings>({ ...DefaultSceneValues })
  let settingsHydrated = $state(false)

  type PlanetoidSceneExports = {
    setCameraView: (view: CameraView) => void
    getCameraView: () => CameraView | undefined
    downloadScenePng: (fileName?: string, exportSettings?: SceneSettings) => boolean
    downloadTextureMapPng: (fileName?: string) => Promise<boolean>
    downloadNormalMapPng: (fileName?: string) => Promise<boolean>
    downloadDustCloudTexturePng: (fileName?: string) => Promise<boolean>
    downloadDustCloudNormalMapPng: (fileName?: string) => Promise<boolean>
  }

  let canvasShell: HTMLDivElement | undefined = $state(undefined)
  let planetoidScene: PlanetoidSceneExports | undefined = $state(undefined)
  let isSaving = $state(false)
  let sceneViewMode = $state<PlanetoidViewMode>('mesh')
  let autoRotate = $state(false)
  let viewModeSectionOpen = $state(true)
  let cratersEnabled = $state(true)
  let volcanoesEnabled = $state(false)
  let ridgesEnabled = $state(true)
  let riftsEnabled = $state(true)
  let colorSettingsSectionOpen = $state(true)
  let craterSectionOpen = $state(true)
  let volcanoSectionOpen = $state(false)
  let ridgeSectionOpen = $state(true)
  let riftSectionOpen = $state(true)
  let dustCloudSectionOpen = $state(true)
  let surfaceDetailSectionOpen = $state(true)
  let surfaceDetailLayerOpen = $state<Record<SurfaceDetailLayer, boolean>>(
    Object.fromEntries(SurfaceDetailLayerNames.map((layer) => [layer, false])) as Record<
      SurfaceDetailLayer,
      boolean
    >
  )
  let iceCapSectionOpen = $state(false)
  let lavaSectionOpen = $state(true)
  let liquidSectionOpen = $state(true)
  let atmosphereSectionOpen = $state(true)
  let textureResolutionSectionOpen = $state(false)
  let materialPropertiesSectionOpen = $state(true)
  let geometryPropertiesSectionOpen = $state(true)
  let sectionTogglesHydrated = $state(false)
  let presetsHydrated = $state(false)
  let presetsMenuOpen = $state(false)
  let presetsMenuElement: HTMLDetailsElement | undefined = $state(undefined)
  let presetsManagerOpen = $state(false)
  let userPresets = $state<PlanetoidPreset[]>([])

  const effectiveCratersEnabled = $derived(cratersEnabled)
  const volcanoSectionEnabled = $derived(volcanoesEnabled)
  const effectiveVolcanoesEnabled = $derived(volcanoSectionEnabled)
  const ridgeSectionEnabled = $derived(ridgesEnabled)
  const riftSectionEnabled = $derived(riftsEnabled)
  const effectiveRidgesEnabled = $derived(ridgeSectionEnabled)
  const effectiveRiftsEnabled = $derived(riftSectionEnabled)

  function sanitizePresetName(input: unknown) {
    if (typeof input !== 'string') return ''

    return input.trim().replace(/\s+/g, ' ').slice(0, 48)
  }

  function createPresetId() {
    const random = Math.random().toString(36).slice(2, 8)
    return `preset-${Date.now()}-${random}`
  }

  function sanitizePreset(input: unknown): PlanetoidPreset | null {
    if (typeof input !== 'object' || input === null) return null

    const raw = input as Record<string, unknown>
    const name = sanitizePresetName(raw.name)
    if (!name) return null

    const id =
      typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id.trim() : createPresetId()

    return {
      id,
      name,
      settings: sanitizePlanetoidPresetSettings(raw.settings),
    }
  }

  function applyPlanetoidSettings(settings: unknown) {
    planetoid = sanitizePlanetoidSettings(settings)
    cratersEnabled = planetoid.enableCraters
    volcanoesEnabled = planetoid.enableVolcanoes
    ridgesEnabled = planetoid.enableRidges
    riftsEnabled = planetoid.enableRifts
  }

  function resetSceneToDefaults() {
    applyPlanetoidSettings(DEFAULT_VALUES)
    sceneSettings = { ...DefaultSceneValues }
    sceneViewMode = 'mesh'
  }

  // The volumetric clouds' settings sit below their toggle and are disabled while it is off.
  function isCloudVolumeControl(control: PlanetoidRangeKey) {
    return control.startsWith('dustCloudVolume')
  }

  function numberControlValue(control: PlanetoidRangeKey): number {
    if (control in SceneSchema) {
      return sceneSettings[control as keyof SceneSettings]
    }
    return planetoid[control as keyof PlanetoidSettings] as number
  }

  function updateNumberControl(control: PlanetoidRangeKey, value: number) {
    if (control in SceneSchema) {
      sceneSettings = sanitizeSceneSettings({
        ...sceneSettings,
        [control]: value,
      })
      return
    }
    planetoid = sanitizePlanetoidSettings({ ...planetoid, [control]: value })
  }

  function updateSurfaceDetailSize(layer: SurfaceDetailLayer, value: number) {
    planetoid = sanitizePlanetoidSettings({
      ...planetoid,
      surfaceDetailSizes: { ...planetoid.surfaceDetailSizes, [layer]: value },
    })
  }

  function closePresetsMenu() {
    presetsMenuOpen = false
  }

  function onResetSceneFromMenu() {
    closePresetsMenu()
    resetSceneToDefaults()
  }

  function saveCurrentPreset() {
    const enteredName = window.prompt('Name this preset:', 'My preset')
    const name = sanitizePresetName(enteredName)

    if (!name) return

    const nextPreset: PlanetoidPreset = {
      id: createPresetId(),
      name,
      settings: toPlanetoidPresetSettings(
        sanitizePlanetoidSettings({
          ...planetoid,
          enableCraters: effectiveCratersEnabled,
          enableRidges: effectiveRidgesEnabled,
          enableRifts: effectiveRiftsEnabled,
          enableVolcanoes: effectiveVolcanoesEnabled,
        })
      ),
    }

    userPresets = [nextPreset, ...userPresets]
  }

  function onSavePresetFromMenu() {
    closePresetsMenu()
    saveCurrentPreset()
  }

  function onManagePresetsFromMenu() {
    closePresetsMenu()
    presetsManagerOpen = true
  }

  function buildCliCommandFromPreset(
    settings: PlanetoidSettings,
    exportTextures: boolean,
    toggles: {
      cratersEnabled: boolean
      ridgesEnabled: boolean
      riftsEnabled: boolean
      volcanoesEnabled: boolean
    }
  ) {
    return buildPlanetoidCliCommand(
      {
        ...settings,
        enableCraters: toggles.cratersEnabled,
        enableRidges: toggles.ridgesEnabled,
        enableRifts: toggles.riftsEnabled,
        enableVolcanoes: toggles.volcanoesEnabled,
      },
      exportTextures,
      planetoidScene?.getCameraView(),
      sceneSettings
    )
  }

  async function copyTextToClipboard(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }

  async function exportCurrentPresetToCli() {
    closePresetsMenu()
    const command = buildCliCommandFromPreset(planetoid, sceneViewMode !== 'mesh', {
      cratersEnabled: effectiveCratersEnabled,
      ridgesEnabled: effectiveRidgesEnabled,
      riftsEnabled: effectiveRiftsEnabled,
      volcanoesEnabled: effectiveVolcanoesEnabled,
    })

    const copied = await copyTextToClipboard(command)
    if (copied) {
      window.alert('CLI command copied to clipboard.')
    } else {
      window.prompt('Copy this CLI command:', command)
    }
  }

  async function exportPresetToCli(preset: PlanetoidPreset) {
    const mergedPresetSettings = mergePlanetoidPresetSettings(planetoid, preset.settings)

    const command = buildCliCommandFromPreset(mergedPresetSettings, sceneViewMode !== 'mesh', {
      cratersEnabled:
        mergedPresetSettings.enableCraters ||
        mergedPresetSettings.craterCount > 0 ||
        mergedPresetSettings.craterStrength > 0,
      ridgesEnabled: mergedPresetSettings.enableRidges || mergedPresetSettings.ridgeStrength > 0,
      riftsEnabled: mergedPresetSettings.enableRifts || mergedPresetSettings.riftStrength > 0,
      volcanoesEnabled:
        mergedPresetSettings.enableVolcanoes || mergedPresetSettings.volcanoCount > 0,
    })

    const copied = await copyTextToClipboard(command)
    if (copied) {
      window.alert(`CLI command copied for preset: ${preset.name}`)
    } else {
      window.prompt(`Copy CLI command for ${preset.name}:`, command)
    }
  }

  function onWindowPointerDown(event: PointerEvent) {
    const target = event.target
    if (!(target instanceof Node)) return

    if (presetsMenuOpen && presetsMenuElement && !presetsMenuElement.contains(target)) {
      closePresetsMenu()
    }
  }

  function applyPreset(preset: PlanetoidPreset) {
    applyPlanetoidSettings(mergePlanetoidPresetSettings(planetoid, preset.settings))
  }

  function applyPresetAndCloseManager(preset: PlanetoidPreset) {
    applyPreset(preset)
    presetsManagerOpen = false
  }

  function findPresetById(presetId: string) {
    return (
      BUILTIN_PRESETS.find((preset) => preset.id === presetId) ??
      userPresets.find((preset) => preset.id === presetId)
    )
  }

  function deleteUserPreset(presetId: string) {
    userPresets = userPresets.filter((entry) => entry.id !== presetId)
  }

  function closePresetManager() {
    presetsManagerOpen = false
  }

  function sanitizePlanetoidUiState(input: unknown): PlanetoidUiState | null {
    if (typeof input !== 'object' || input === null) return null

    const raw = input as Record<string, unknown>
    const hasAllKeys =
      typeof raw.viewMode === 'string' &&
      typeof raw.viewModeSectionOpen === 'boolean' &&
      typeof raw.cratersEnabled === 'boolean' &&
      typeof raw.volcanoesEnabled === 'boolean' &&
      typeof raw.ridgesEnabled === 'boolean' &&
      typeof raw.riftsEnabled === 'boolean' &&
      typeof raw.colorSettingsSectionOpen === 'boolean' &&
      typeof raw.textureResolutionSectionOpen === 'boolean' &&
      typeof raw.materialPropertiesSectionOpen === 'boolean' &&
      typeof raw.geometryPropertiesSectionOpen === 'boolean' &&
      typeof raw.craterSectionOpen === 'boolean' &&
      typeof raw.volcanoSectionOpen === 'boolean' &&
      typeof raw.ridgeSectionOpen === 'boolean' &&
      typeof raw.riftSectionOpen === 'boolean'

    if (!hasAllKeys) return null

    const isValidViewMode = PlanetoidViewModeNames.includes(raw.viewMode as PlanetoidViewMode)

    if (!isValidViewMode) return null

    return {
      viewMode: raw.viewMode as PlanetoidViewMode,
      autoRotate: typeof raw.autoRotate === 'boolean' ? raw.autoRotate : undefined,
      sceneSettings:
        typeof raw.sceneSettings === 'object' && raw.sceneSettings !== null
          ? sanitizeSceneSettings(raw.sceneSettings)
          : undefined,
      viewModeSectionOpen: raw.viewModeSectionOpen as boolean,
      cratersEnabled: raw.cratersEnabled as boolean,
      volcanoesEnabled: raw.volcanoesEnabled as boolean,
      ridgesEnabled: raw.ridgesEnabled as boolean,
      riftsEnabled: raw.riftsEnabled as boolean,
      colorSettingsSectionOpen: raw.colorSettingsSectionOpen as boolean,
      textureResolutionSectionOpen: raw.textureResolutionSectionOpen as boolean,
      materialPropertiesSectionOpen: raw.materialPropertiesSectionOpen as boolean,
      geometryPropertiesSectionOpen: raw.geometryPropertiesSectionOpen as boolean,
      craterSectionOpen: raw.craterSectionOpen as boolean,
      volcanoSectionOpen: raw.volcanoSectionOpen as boolean,
      ridgeSectionOpen: raw.ridgeSectionOpen as boolean,
      riftSectionOpen: raw.riftSectionOpen as boolean,
    }
  }

  $effect(() => {
    if (import.meta.env.DEV) reportMissingSettingControls(schema, 'Planetoid', document)
  })

  $effect(() =>
    setDiagnosticSettings(() => ({
      settings: $state.snapshot(planetoid),
      scene: $state.snapshot(sceneSettings),
    }))
  )

  $effect(() =>
    registerSettingsAutomation(
      (overrides) => {
        const sceneOverrides = Object.fromEntries(
          Object.keys(SceneSchema)
            .filter((key) => key in overrides)
            .map((key) => [key, overrides[key]])
        )
        if (Object.keys(sceneOverrides).length > 0) {
          sceneSettings = sanitizeSceneSettings({ ...sceneSettings, ...sceneOverrides })
        }
        applyPlanetoidSettings({
          ...$state.snapshot(planetoid),
          enableCraters: cratersEnabled,
          enableVolcanoes: volcanoesEnabled,
          enableRidges: ridgesEnabled,
          enableRifts: riftsEnabled,
          ...overrides,
        })
      },
      (view) => planetoidScene?.setCameraView(view)
    )
  )

  $effect(() => {
    if (settingsHydrated) return

    try {
      const raw = localStorage.getItem(PLANETOID_SETTINGS_STORAGE_KEY)

      if (raw) {
        const storedSettings: unknown = JSON.parse(raw)
        sceneSettings = sanitizeSceneSettings(storedSettings)
        if (
          typeof storedSettings === 'object' &&
          storedSettings !== null &&
          'autoRotate' in storedSettings &&
          typeof storedSettings.autoRotate === 'boolean'
        ) {
          autoRotate = storedSettings.autoRotate
        }
        planetoid = sanitizePlanetoidSettings(storedSettings)
      }
    } catch (error) {
      console.warn('Failed to restore planetoid settings from localStorage', error)
    } finally {
      settingsHydrated = true
    }
  })

  $effect(() => {
    if (!settingsHydrated) return

    try {
      localStorage.setItem(PLANETOID_SETTINGS_STORAGE_KEY, JSON.stringify(planetoid))
    } catch (error) {
      console.warn('Failed to persist planetoid settings to localStorage', error)
    }
  })

  $effect(() => {
    if (!settingsHydrated || sectionTogglesHydrated) return

    let restoredUiState: PlanetoidUiState | null = null
    try {
      const rawUi = localStorage.getItem(PLANETOID_UI_STORAGE_KEY)
      if (rawUi) {
        restoredUiState = sanitizePlanetoidUiState(JSON.parse(rawUi))
      }
    } catch (error) {
      console.warn('Failed to restore planetoid UI state from localStorage', error)
    }

    if (restoredUiState) {
      sceneViewMode = restoredUiState.viewMode
      if (restoredUiState.sceneSettings) {
        sceneSettings = restoredUiState.sceneSettings
      }
      if (restoredUiState.autoRotate !== undefined) {
        autoRotate = restoredUiState.autoRotate
      }
      viewModeSectionOpen = restoredUiState.viewModeSectionOpen
      cratersEnabled = restoredUiState.cratersEnabled
      volcanoesEnabled = restoredUiState.volcanoesEnabled
      ridgesEnabled = restoredUiState.ridgesEnabled
      riftsEnabled = restoredUiState.riftsEnabled
      colorSettingsSectionOpen = restoredUiState.colorSettingsSectionOpen
      textureResolutionSectionOpen = restoredUiState.textureResolutionSectionOpen
      materialPropertiesSectionOpen = restoredUiState.materialPropertiesSectionOpen
      geometryPropertiesSectionOpen = restoredUiState.geometryPropertiesSectionOpen
      craterSectionOpen = restoredUiState.craterSectionOpen
      volcanoSectionOpen = restoredUiState.volcanoSectionOpen
      ridgeSectionOpen = restoredUiState.ridgeSectionOpen
      riftSectionOpen = restoredUiState.riftSectionOpen
    } else {
      cratersEnabled = planetoid.enableCraters
      volcanoesEnabled = planetoid.enableVolcanoes
      ridgesEnabled = planetoid.enableRidges
      riftsEnabled = planetoid.enableRifts
    }

    sectionTogglesHydrated = true
  })

  $effect(() => {
    if (!settingsHydrated || !sectionTogglesHydrated) return

    try {
      const uiState: PlanetoidUiState = {
        viewMode: sceneViewMode,
        autoRotate,
        sceneSettings,
        viewModeSectionOpen,
        cratersEnabled,
        volcanoesEnabled,
        ridgesEnabled,
        riftsEnabled,
        colorSettingsSectionOpen,
        textureResolutionSectionOpen,
        materialPropertiesSectionOpen,
        geometryPropertiesSectionOpen,
        craterSectionOpen,
        volcanoSectionOpen,
        ridgeSectionOpen,
        riftSectionOpen,
      }

      localStorage.setItem(PLANETOID_UI_STORAGE_KEY, JSON.stringify(uiState))
    } catch (error) {
      console.warn('Failed to persist planetoid UI state to localStorage', error)
    }
  })

  $effect(() => {
    if (presetsHydrated) return

    try {
      const raw = localStorage.getItem(PLANETOID_PRESETS_STORAGE_KEY)

      if (raw) {
        const parsed = JSON.parse(raw)
        const list = Array.isArray(parsed) ? parsed : []
        const sanitized: PlanetoidPreset[] = []

        for (const entry of list) {
          const preset = sanitizePreset(entry)
          if (preset) sanitized.push(preset)
        }

        userPresets = sanitized
      }
    } catch (error) {
      console.warn('Failed to restore planetoid presets from localStorage', error)
    } finally {
      presetsHydrated = true
    }
  })

  $effect(() => {
    if (!presetsHydrated) return

    try {
      localStorage.setItem(PLANETOID_PRESETS_STORAGE_KEY, JSON.stringify(userPresets))
    } catch (error) {
      console.warn('Failed to persist planetoid presets to localStorage', error)
    }
  })

  function saveScenePng() {
    if (!planetoidScene || isSaving) return

    isSaving = true
    try {
      const fileName = `generated-planetoid-${getTimestamp()}.png`
      planetoidScene.downloadScenePng(fileName, $state.snapshot(sceneSettings))
    } catch (error) {
      console.error(error)
    } finally {
      isSaving = false
    }
  }

  async function downloadTextureMapPng() {
    if (!planetoidScene || isSaving) return

    isSaving = true
    try {
      const fileName = `generated-planetoid-texture-${getTimestamp()}.png`
      await planetoidScene.downloadTextureMapPng(fileName)
    } catch (error) {
      console.error(error)
    } finally {
      isSaving = false
    }
  }

  async function downloadNormalMapPng() {
    if (!planetoidScene || isSaving) return

    isSaving = true
    try {
      const fileName = `generated-planetoid-normal-${getTimestamp()}.png`
      await planetoidScene.downloadNormalMapPng(fileName)
    } catch (error) {
      console.error(error)
    } finally {
      isSaving = false
    }
  }

  async function downloadDustCloudTexturePng() {
    if (!planetoidScene || isSaving) return

    isSaving = true
    try {
      const fileName = `generated-planetoid-dust-cloud-${getTimestamp()}.png`
      await planetoidScene.downloadDustCloudTexturePng(fileName)
    } catch (error) {
      console.error(error)
    } finally {
      isSaving = false
    }
  }

  async function downloadDustCloudNormalMapPng() {
    if (!planetoidScene || isSaving) return

    isSaving = true
    try {
      const fileName = `generated-planetoid-dust-cloud-normal-${getTimestamp()}.png`
      await planetoidScene.downloadDustCloudNormalMapPng(fileName)
    } catch (error) {
      console.error(error)
    } finally {
      isSaving = false
    }
  }
</script>

<svelte:window onpointerdown={onWindowPointerDown} />

<div class="page">
  <PageTitle title="Planetoid Generator" activeHref="#/planetoids" {onOpenWelcome} />

  <section class="threlte-view">
    <div class="canvas-shell" bind:this={canvasShell}>
      <RenderViewport title="planetoid">
        <svelte:boundary>
          <Canvas>
            <PlanetoidScene
              bind:this={planetoidScene}
              enableIceCaps={planetoid.enableIceCaps}
              iceCapCoverage={planetoid.iceCapCoverage}
              iceCapEdgeNoise={planetoid.iceCapEdgeNoise}
              snowExtent={planetoid.snowExtent}
              snowCoverage={planetoid.snowCoverage}
              iceCapColor={planetoid.iceCapColor}
              iceCapPalette={planetoid.iceCapPalette}
              palette={planetoid.palette}
              surfaceTint={planetoid.surfaceTint}
              colorScale={planetoid.colorScale}
              tintShadowFloor={planetoid.tintShadowFloor}
              swirliness={planetoid.swirliness}
              colorNoiseFrequency={planetoid.colorNoiseFrequency}
              colorNoiseOctaves={planetoid.colorNoiseOctaves}
              colorNoisePersistence={planetoid.colorNoisePersistence}
              colorNoiseLacunarity={planetoid.colorNoiseLacunarity}
              colorSwirlFrequency={planetoid.colorSwirlFrequency}
              colorSwirlOctaves={planetoid.colorSwirlOctaves}
              colorSwirlPersistence={planetoid.colorSwirlPersistence}
              colorSwirlLacunarity={planetoid.colorSwirlLacunarity}
              enableDustClouds={planetoid.enableDustClouds}
              dustCloudCoverage={planetoid.dustCloudCoverage}
              dustCloudWeights={planetoid.dustCloudWeights}
              dustCloudPalette={planetoid.dustCloudPalette}
              dustCloudOpacity={planetoid.dustCloudOpacity}
              dustCloudElevation={planetoid.dustCloudElevation}
              dustCloudFrequency={planetoid.dustCloudFrequency}
              dustCloudSwirliness={planetoid.dustCloudSwirliness}
              dustCloudCoriolis={planetoid.dustCloudCoriolis}
              dustCloudBanding={planetoid.dustCloudBanding}
              dustCloudStormCount={planetoid.dustCloudStormCount}
              dustCloudStormSize={planetoid.dustCloudStormSize}
              dustCloudWispiness={planetoid.dustCloudWispiness}
              dustCloudNormalStrength={planetoid.dustCloudNormalStrength}
              dustCloudVolumetric={planetoid.dustCloudVolumetric}
              dustCloudVolumeDepth={planetoid.dustCloudVolumeDepth}
              dustCloudVolumeDensity={planetoid.dustCloudVolumeDensity}
              dustCloudVolumeEffort={planetoid.dustCloudVolumeEffort}
              dustCloudVolumeExportEffort={planetoid.dustCloudVolumeExportEffort}
              enableSurfaceDetail={planetoid.enableSurfaceDetail}
              surfaceDetailWeights={planetoid.surfaceDetailWeights}
              surfaceDetailSizes={planetoid.surfaceDetailSizes}
              surfaceDetailScale={planetoid.surfaceDetailScale}
              surfaceDetailStrength={planetoid.surfaceDetailStrength}
              surfaceDetailAlbedo={planetoid.surfaceDetailAlbedo}
              surfaceDetailStrata={planetoid.surfaceDetailStrata}
              enableLava={planetoid.enableLava}
              lavaCrackCoverage={planetoid.lavaCrackCoverage}
              lavaCrackWidth={planetoid.lavaCrackWidth}
              lavaCrackScale={planetoid.lavaCrackScale}
              lavaLakeCoverage={planetoid.lavaLakeCoverage}
              lavaLakeSize={planetoid.lavaLakeSize}
              lavaTemperature={planetoid.lavaTemperature}
              lavaIntensity={planetoid.lavaIntensity}
              lavaCrust={planetoid.lavaCrust}
              lavaEdgeGlow={planetoid.lavaEdgeGlow}
              lavaCoolColor={planetoid.lavaCoolColor}
              lavaHotColor={planetoid.lavaHotColor}
              lavaCoreColor={planetoid.lavaCoreColor}
              lavaBloomStrength={planetoid.lavaBloomStrength}
              lavaBloomRadius={planetoid.lavaBloomRadius}
              lavaBloomThreshold={planetoid.lavaBloomThreshold}
              enableLiquid={planetoid.enableLiquid}
              liquidPalette={planetoid.liquidPalette}
              liquidColor={planetoid.liquidColor}
              liquidCoverage={planetoid.liquidCoverage}
              liquidSize={planetoid.liquidSize}
              liquidDepthFalloff={planetoid.liquidDepthFalloff}
              liquidRoughness={planetoid.liquidRoughness}
              liquidShore={planetoid.liquidShore}
              liquidSaturation={planetoid.liquidSaturation}
              atmospherePalette={planetoid.atmospherePalette}
              enableAtmosphere={planetoid.enableAtmosphere}
              atmosphereIntensity={planetoid.atmosphereIntensity}
              atmosphereThickness={planetoid.atmosphereThickness}
              atmosphereDropoff={planetoid.atmosphereDropoff}
              atmosphereTerminatorWrap={planetoid.atmosphereTerminatorWrap}
              seed={planetoid.seed}
              largeScale={planetoid.largeScale}
              mediumScale={planetoid.mediumScale}
              smallScale={planetoid.smallScale}
              mediumFrequency={planetoid.mediumFrequency}
              smallFrequency={planetoid.smallFrequency}
              triangleDetail={planetoid.triangleDetail}
              normalStrength={planetoid.normalStrength}
              craterCount={planetoid.craterCount}
              craterScale={planetoid.craterScale}
              craterStrength={planetoid.craterStrength}
              craterSharpness={planetoid.craterSharpness}
              craterColorStrength={planetoid.craterColorStrength}
              enableCraters={effectiveCratersEnabled}
              enableVolcanoes={effectiveVolcanoesEnabled}
              volcanoCount={effectiveVolcanoesEnabled ? planetoid.volcanoCount : 0}
              volcanoScale={planetoid.volcanoScale}
              volcanoStrength={effectiveVolcanoesEnabled ? planetoid.volcanoStrength : 0}
              volcanoColorStrength={effectiveVolcanoesEnabled ? planetoid.volcanoColorStrength : 0}
              ridgeColorWeight={planetoid.ridgeColorWeight}
              riftColorWeight={planetoid.riftColorWeight}
              enableRidges={effectiveRidgesEnabled}
              enableRifts={effectiveRiftsEnabled}
              ridgeStrength={effectiveRidgesEnabled ? planetoid.ridgeStrength : 0}
              ridgeElevation={planetoid.ridgeElevation}
              ridgeFrequency={planetoid.ridgeFrequency}
              ridgeSharpness={planetoid.ridgeSharpness}
              riftStrength={effectiveRiftsEnabled ? planetoid.riftStrength : 0}
              riftFrequency={planetoid.riftFrequency}
              riftWidth={planetoid.riftWidth}
              riftSharpness={planetoid.riftSharpness}
              ridgesRiftsBlend={planetoid.ridgesRiftsBlend}
              normalTextureSize={planetoid.normalTextureSize}
              colorTextureSize={planetoid.colorTextureSize}
              roughness={planetoid.roughness}
              metalness={planetoid.metalness}
              {autoRotate}
              axialTilt={sceneSettings.axialTilt}
              sunElevation={sceneSettings.sunElevation}
              sunAscension={sceneSettings.sunAscension}
              viewMode={sceneViewMode}
            />
          </Canvas>
          {#snippet failed(error)}
            <WebGLFailure {error} />
          {/snippet}
        </svelte:boundary>
      </RenderViewport>
      <FullscreenControl target={canvasShell} />
    </div>

    <div class="controls">
      <fieldset>
        <legend>{PlanetoidUiLabels.scene}</legend>
        <div class="save-actions" aria-label="Save and export actions">
          <ExportSplitButton
            primaryAction={saveScenePng}
            primaryAriaLabel="Export scene PNG"
            disabled={isSaving}
            menuItems={[
              { label: 'Surface color map', onSelect: downloadTextureMapPng },
              { label: 'Surface normal map', onSelect: downloadNormalMapPng },
              { label: 'Dust-cloud color map', onSelect: downloadDustCloudTexturePng },
              { label: 'Dust-cloud normal map', onSelect: downloadDustCloudNormalMapPng },
            ]}
          />
          <details class="preset-menu" bind:this={presetsMenuElement} bind:open={presetsMenuOpen}>
            <summary class="action preset-menu-trigger" aria-label="Preset actions">
              PRESETS
            </summary>
            <div class="preset-menu-dropdown" role="menu" aria-label="Preset actions menu">
              <button
                type="button"
                class="preset-menu-item"
                role="menuitem"
                onclick={onResetSceneFromMenu}
              >
                Reset scene to defaults
              </button>
              <button
                type="button"
                class="preset-menu-item"
                role="menuitem"
                onclick={onSavePresetFromMenu}
              >
                Save a preset
              </button>
              <button
                type="button"
                class="preset-menu-item"
                role="menuitem"
                onclick={onManagePresetsFromMenu}
              >
                Manage presets
              </button>
              <button
                type="button"
                class="preset-menu-item"
                role="menuitem"
                onclick={exportCurrentPresetToCli}
              >
                Copy current as CLI command
              </button>
            </div>
          </details>
        </div>
        <ViewModeControl
          title={PlanetoidUiLabels.viewMode}
          bind:open={viewModeSectionOpen}
          name="scene-view-mode"
          bind:value={sceneViewMode}
          options={PlanetoidViewModeNames.map((mode) => ({
            value: mode,
            label: PlanetoidViewModeLabels[mode],
          }))}
        />
        <label class="toggle-row">
          <span>Auto-rotate</span>
          <input id="auto-rotate" type="checkbox" bind:checked={autoRotate} />
        </label>
        <div class="control-grid">
          {#each controls.scene.filter((control) => control !== 'seed') as control (control)}
            {@render numberInput(control, sceneViewMode !== 'mesh')}
          {/each}
          {#each controls.export as control (control)}
            {@render numberInput(control)}
          {/each}
        </div>
        <label class="toggle-row">
          <span>{schema.fitToFrame.label}</span>
          <input
            id={controlId('fitToFrame')}
            type="checkbox"
            bind:checked={sceneSettings.fitToFrame}
          />
        </label>
        <SeedControl
          id={controlId('seed')}
          label={PlanetoidSchema.seed.label}
          min={PlanetoidSchema.seed.min}
          max={PlanetoidSchema.seed.max}
          step={PlanetoidSchema.seed.step}
          bind:value={planetoid.seed}
        />
      </fieldset>

      <fieldset>
        <legend>{PlanetoidUiLabels.texture}</legend>
        <CollapsibleControl
          title={PlanetoidUiLabels.baseTexture}
          bind:open={colorSettingsSectionOpen}
        >
          <PalettePicker
            id={controlId('palette')}
            title={schema.palette.label}
            options={PlanetoidPaletteNames}
            palettes={PlanetoidPalettes}
            bind:value={planetoid.palette}
          />
          <ColorPicker
            id={controlId('surfaceTint')}
            label={schema.surfaceTint.label}
            bind:value={planetoid.surfaceTint}
          />
          <div class="control-grid">
            {#each controls.color as control (control)}
              {@render numberInput(control)}
            {/each}
          </div>
        </CollapsibleControl>
        <CollapsibleControl
          title={PlanetoidUiLabels.textureResolution}
          bind:open={textureResolutionSectionOpen}
        >
          <div class="control-grid">
            <TextureSizeControl
              id={controlId('normalTextureSize')}
              label={schema.normalTextureSize.label}
              bind:value={planetoid.normalTextureSize}
            />
            <TextureSizeControl
              id={controlId('colorTextureSize')}
              label={schema.colorTextureSize.label}
              bind:value={planetoid.colorTextureSize}
            />
          </div>
        </CollapsibleControl>
      </fieldset>

      <fieldset>
        <legend>{PlanetoidUiLabels.material}</legend>
        <CollapsibleControl
          title={PlanetoidUiLabels.properties}
          bind:open={materialPropertiesSectionOpen}
        >
          <div class="control-grid">
            {#each controls.material as control (control)}
              {@render numberInput(control)}
            {/each}
          </div>
        </CollapsibleControl>
      </fieldset>

      <fieldset>
        <legend>{PlanetoidUiLabels.features}</legend>
        <CollapsibleControl
          title={schema.enableSurfaceDetail.label}
          bind:open={surfaceDetailSectionOpen}
          bind:enabled={planetoid.enableSurfaceDetail}
          toggleId={controlId('enableSurfaceDetail')}
        >
          <div inert={!planetoid.enableSurfaceDetail}>
            <div class="control-grid">
              <div
                id={controlId('surfaceDetailWeights')}
                class="cloud-mix-grid"
                role="group"
                aria-label={schema.surfaceDetailWeights.label}
              >
                {#each SurfaceDetailLayerNames as layer (layer)}
                  <label>
                    <span>{SurfaceDetailLayerLabels[layer]}</span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      aria-label={`${SurfaceDetailLayerLabels[layer]} weight`}
                      bind:value={planetoid.surfaceDetailWeights[layer]}
                    />
                    <output>{Math.round(planetoid.surfaceDetailWeights[layer] * 100)}%</output>
                  </label>
                {/each}
              </div>
              {#each controls.surfaceDetail.filter((control) => control !== 'surfaceDetailStrata') as control (control)}
                {@render numberInput(control)}
              {/each}
            </div>
          </div>
        </CollapsibleControl>
        <CollapsibleControl
          title={schema.enableIceCaps.label}
          bind:open={iceCapSectionOpen}
          bind:enabled={planetoid.enableIceCaps}
          toggleId={controlId('enableIceCaps')}
        >
          <div inert={!planetoid.enableIceCaps}>
            <PalettePicker
              id={controlId('iceCapPalette')}
              title={schema.iceCapPalette.label}
              options={IceCapPaletteNames}
              palettes={IceCapPalettes}
              labels={IceCapPaletteLabels}
              bind:value={planetoid.iceCapPalette}
            />
            <ColorPicker
              id={controlId('iceCapColor')}
              label={schema.iceCapColor.label}
              bind:value={planetoid.iceCapColor}
            />
            <div class="control-grid">
              {#each controls.iceCaps as control (control)}
                {@render numberInput(control)}
              {/each}
            </div>
          </div>
        </CollapsibleControl>
        <CollapsibleControl
          title={schema.enableLava.label}
          bind:open={lavaSectionOpen}
          bind:enabled={planetoid.enableLava}
          toggleId={controlId('enableLava')}
        >
          <div inert={!planetoid.enableLava}>
            {#each ['lavaCoolColor', 'lavaHotColor', 'lavaCoreColor'] as const as key (key)}
              <ColorPicker
                id={controlId(key)}
                label={schema[key].label}
                bind:value={planetoid[key]}
              />
            {/each}
            <div class="control-grid">
              {#each controls.lava as control (control)}
                {@render numberInput(control)}
              {/each}
            </div>
          </div>
        </CollapsibleControl>
        <CollapsibleControl
          title={schema.enableLiquid.label}
          bind:open={liquidSectionOpen}
          bind:enabled={planetoid.enableLiquid}
          toggleId={controlId('enableLiquid')}
        >
          <div inert={!planetoid.enableLiquid}>
            <PalettePicker
              id={controlId('liquidPalette')}
              title={schema.liquidPalette.label}
              options={LiquidPaletteNames}
              palettes={LiquidPalettes}
              labels={LiquidPaletteLabels}
              bind:value={planetoid.liquidPalette}
            />
            <ColorPicker
              id={controlId('liquidColor')}
              label={schema.liquidColor.label}
              bind:value={planetoid.liquidColor}
            />
            <div class="control-grid">
              {#each controls.liquid as control (control)}
                {@render numberInput(control)}
              {/each}
            </div>
          </div>
        </CollapsibleControl>
        <CollapsibleControl
          title={schema.enableDustClouds.label}
          bind:open={dustCloudSectionOpen}
          bind:enabled={planetoid.enableDustClouds}
          toggleId={controlId('enableDustClouds')}
        >
          <div inert={!planetoid.enableDustClouds}>
            <PalettePicker
              id={controlId('dustCloudPalette')}
              title={schema.dustCloudPalette.label}
              options={DustCloudPaletteNames}
              palettes={DustCloudPalettes}
              labels={DustCloudPaletteLabels}
              bind:value={planetoid.dustCloudPalette}
            />
            <div class="control-grid">
              <div
                id={controlId('dustCloudWeights')}
                class="cloud-mix-grid"
                role="group"
                aria-label={`${schema.dustCloudWeights.label} weights`}
              >
                {#each DustCloudStyleNames as style (style)}
                  <label>
                    <span>{DustCloudStyleLabels[style]}</span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      aria-label={`${DustCloudStyleLabels[style]} weight`}
                      bind:value={planetoid.dustCloudWeights[style]}
                    />
                    <output>{Math.round(planetoid.dustCloudWeights[style] * 100)}%</output>
                  </label>
                {/each}
              </div>
              {#each controls.dustClouds.filter((control) => !isCloudVolumeControl(control)) as control (control)}
                {@render numberInput(control)}
              {/each}
              <label class="toggle-row">
                <span>{schema.dustCloudVolumetric.label}</span>
                <input
                  id={controlId('dustCloudVolumetric')}
                  type="checkbox"
                  bind:checked={planetoid.dustCloudVolumetric}
                />
              </label>
              {#each controls.dustClouds.filter(isCloudVolumeControl) as control (control)}
                {@render numberInput(control, !planetoid.dustCloudVolumetric)}
              {/each}
            </div>
          </div>
        </CollapsibleControl>

        <CollapsibleControl
          title={schema.enableAtmosphere.label}
          bind:open={atmosphereSectionOpen}
          bind:enabled={planetoid.enableAtmosphere}
          toggleId={controlId('enableAtmosphere')}
        >
          <div inert={!planetoid.enableAtmosphere}>
            <PalettePicker
              id={controlId('atmospherePalette')}
              title={schema.atmospherePalette.label}
              options={AtmospherePaletteNames}
              palettes={AtmospherePalettes}
              labels={AtmospherePaletteLabels}
              bind:value={planetoid.atmospherePalette}
            />
            <div class="control-grid">
              {#each controls.atmosphere as control (control)}
                {@render numberInput(control)}
              {/each}
            </div>
          </div>
        </CollapsibleControl>

        <CollapsibleControl
          title={schema.enableCraters.label}
          bind:open={craterSectionOpen}
          bind:enabled={cratersEnabled}
          toggleId={controlId('enableCraters')}
        >
          <div class="control-grid">
            {#each controls.craters as control (control)}
              {@render numberInput(control, !effectiveCratersEnabled)}
            {/each}
          </div>
        </CollapsibleControl>

        <CollapsibleControl
          title={schema.enableVolcanoes.label}
          bind:open={volcanoSectionOpen}
          bind:enabled={volcanoesEnabled}
          toggleId={controlId('enableVolcanoes')}
        >
          <div class="control-grid">
            {#each controls.volcanoes as control (control)}
              {@render numberInput(control, !volcanoSectionEnabled)}
            {/each}
          </div>
        </CollapsibleControl>

        <CollapsibleControl
          title={schema.enableRidges.label}
          bind:open={ridgeSectionOpen}
          bind:enabled={ridgesEnabled}
          toggleId={controlId('enableRidges')}
        >
          <div class="control-grid">
            {#each controls.ridges as control (control)}
              {@render numberInput(control, !ridgeSectionEnabled)}
            {/each}
          </div>
        </CollapsibleControl>

        <CollapsibleControl
          title={schema.enableRifts.label}
          bind:open={riftSectionOpen}
          bind:enabled={riftsEnabled}
          toggleId={controlId('enableRifts')}
        >
          <div class="control-grid">
            {#each controls.rifts as control (control)}
              {@render numberInput(control, !riftSectionEnabled)}
            {/each}
          </div>
        </CollapsibleControl>
      </fieldset>

      <fieldset id={controlId('surfaceDetailSizes')} inert={!planetoid.enableSurfaceDetail}>
        <legend>{PlanetoidUiLabels.surfaceDetailLayers}</legend>
        {#each SurfaceDetailLayerNames as layer (layer)}
          <CollapsibleControl
            title={SurfaceDetailLayerLabels[layer]}
            bind:open={surfaceDetailLayerOpen[layer]}
          >
            <div class="control-grid">
              <label class="compact-number-row">
                <span>Size</span>
                <NumberInput
                  id={`${controlId('surfaceDetailSizes')}-${layer}`}
                  step={0.05}
                  value={planetoid.surfaceDetailSizes[layer]}
                  oninput={(value) => updateSurfaceDetailSize(layer, value)}
                />
              </label>
              {#if layer === 'strata'}
                {@render numberInput('surfaceDetailStrata')}
              {/if}
            </div>
          </CollapsibleControl>
        {/each}
      </fieldset>

      <fieldset>
        <legend>{PlanetoidUiLabels.geometry}</legend>
        <CollapsibleControl
          title={PlanetoidUiLabels.deformation}
          bind:open={geometryPropertiesSectionOpen}
        >
          <div class="control-grid">
            {#each controls.geometry as control (control)}
              {@render numberInput(control)}
            {/each}
          </div>
        </CollapsibleControl>
      </fieldset>
    </div>
  </section>
</div>

{#snippet numberInput(control: PlanetoidRangeKey, disabled = false)}
  <label class="compact-number-row">
    <span>{PlanetoidRangeLabels[control]}</span>
    <NumberInput
      id={controlId(control)}
      step={PlanetoidSchema[control].step}
      value={numberControlValue(control)}
      oninput={(value) => updateNumberControl(control, value)}
      {disabled}
    />
  </label>
{/snippet}

{#if presetsManagerOpen}
  <PresetManager
    builtInPresets={BUILTIN_PRESETS}
    {userPresets}
    onClose={closePresetManager}
    onApplyPreset={(entry: PresetListItem) => {
      const preset = findPresetById(entry.id)
      if (preset) applyPresetAndCloseManager(preset)
    }}
    onExportPreset={(entry: PresetListItem) => {
      const preset = findPresetById(entry.id)
      if (preset) exportPresetToCli(preset)
    }}
    onExportUserPresetJson={(entry: PresetListItem) => {
      const preset = userPresets.find((candidate) => candidate.id === entry.id)
      if (preset) {
        downloadPresetJson('planetoid', {
          ...preset,
          settings: sanitizePlanetoidPresetSettings(preset.settings),
        })
      }
    }}
    onDeleteUserPreset={(entry: PresetListItem) => deleteUserPreset(entry.id)}
  />
{/if}

<style>
</style>
