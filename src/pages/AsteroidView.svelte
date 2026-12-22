<script lang="ts">
  import Canvas from '../lib/components/Threlte/SceneCanvas.svelte'
  import '../styles/common.css'
  import CollapsibleControl from '../lib/components/Controls/CollapsibleControl.svelte'
  import ColorPicker from '../lib/components/Controls/ColorPicker.svelte'
  import PaletteControl from '../lib/components/Controls/PaletteControl.svelte'
  import NumberInput from '../lib/components/Controls/NumberInput.svelte'
  import PresetManager, {
    type PresetListItem,
  } from '../lib/components/Controls/PresetManager.svelte'
  import {
    AsteroidPaletteNames,
    AsteroidPalettePreviews,
  } from '../lib/components/Threlte/Asteroid/AsteroidPalettes'
  import ExportSplitButton from '../lib/components/Controls/ExportSplitButton.svelte'
  import FullscreenControl from '../lib/components/Controls/FullscreenControl.svelte'
  import SeedControl from '../lib/components/Controls/SeedControl.svelte'
  import PageTitle from '../lib/components/Layout/PageTitle.svelte'
  import AsteroidScene from '../lib/components/Threlte/AsteroidScene.svelte'
  import { asteroidStats } from '../lib/components/Threlte/Asteroid/AsteroidStats.svelte'
  import {
    AsteroidNumericControls as controls,
    AsteroidRangeLabels,
    AsteroidSchema as schema,
    AsteroidUiLabels,
    buildAsteroidCliCommand,
    DefaultAsteroidSceneValues,
    DefaultAsteroidValues,
    sanitizeAsteroidPresetSettings,
    sanitizeAsteroidSceneSettings,
    sanitizeAsteroidSettings,
    type AsteroidRangeKey,
    type AsteroidSettings,
  } from '../lib/components/Threlte/Asteroid/AsteroidSettings'
  import { SceneSchema, type SceneSettings } from '../lib/components/Threlte/SceneSettings'
  import RenderViewport from '../lib/components/Threlte/RenderViewport.svelte'
  import WebGLFailure from '../lib/components/Threlte/WebGLFailure.svelte'
  import { registerSettingsAutomation } from '../lib/automation'
  import { setDiagnosticSettings } from '../lib/utils/gpuDiagnostics'
  import type { CameraView } from '../lib/utils/cameraView'
  import { fileTimestamp as getTimestamp } from '../lib/utils/fileTimestamp'
  import { downloadPresetJson } from '../lib/utils/downloadJson'
  import { BUILTIN_ASTEROID_PRESETS, type AsteroidPreset } from '../presets/Asteroids'
  import { ASTEROID_PRESETS_STORAGE_KEY } from '../presets/userPresets'
  import {
    reportMissingSettingControls,
    settingControlId as controlId,
  } from '../lib/types/settingsSchema'

  const { onOpenWelcome = () => {} }: { onOpenWelcome?: () => void } = $props()

  const SETTINGS_STORAGE_KEY = 'asteroid-view-settings-v1'
  const UI_STORAGE_KEY = 'asteroid-view-ui-v1'

  type AsteroidSceneExports = {
    setCameraView: (view: CameraView) => void
    getCameraView: () => CameraView | undefined
    downloadScenePng: (fileName?: string) => Promise<boolean>
  }

  let asteroid = $state<AsteroidSettings>({ ...DefaultAsteroidValues })
  let sceneSettings = $state<SceneSettings>({ ...DefaultAsteroidSceneValues })
  let settingsHydrated = $state(false)
  let canvasShell: HTMLDivElement | undefined = $state(undefined)
  let asteroidScene: AsteroidSceneExports | undefined = $state(undefined)
  let isSaving = $state(false)
  let sceneOpen = $state(true)
  let shapeOpen = $state(true)
  let cratersOpen = $state(true)
  let surfaceOpen = $state(true)
  let colorOpen = $state(true)
  let uiHydrated = $state(false)
  let tumble = $state(false)
  let tumbleSpeed = $state(12)
  let tumbleWobble = $state(0.4)
  let showStats = $state(false)

  const formatMs = (value: number | null) => (value === null ? 'n/a' : `${value.toFixed(1)} ms`)
  const formatCount = (value: number) => Math.round(value).toLocaleString()

  const statRows = $derived<[string, string][]>([
    ['FPS (rendered)', asteroidStats.fps.toFixed(1)],
    [
      'Frame time avg / worst',
      `${asteroidStats.frameMsAverage.toFixed(1)} / ${asteroidStats.frameMsWorst.toFixed(1)} ms`,
    ],
    ['CPU render submit', formatMs(asteroidStats.cpuRenderMs)],
    [
      'Slowest CPU render / hitches (>33 ms)',
      `${formatMs(asteroidStats.cpuRenderMsMax)} / ${asteroidStats.hitchFrames}`,
    ],
    [
      'GPU time avg / worst',
      asteroidStats.gpuTimerSupported
        ? `${formatMs(asteroidStats.gpuMs)} / ${formatMs(asteroidStats.gpuMsWorst)}`
        : 'unsupported by browser',
    ],
    ['Mesh triangles', formatCount(asteroidStats.meshTriangles)],
    ['Mesh vertices', formatCount(asteroidStats.meshVertices)],
    ['Triangles per frame (incl. shadow)', formatCount(asteroidStats.frameTriangles)],
    ['Draw calls per frame', formatCount(asteroidStats.drawCalls)],
    ['Geometry build (CPU)', formatMs(asteroidStats.geometryBuildMs)],
    ['Geometry memory', `${asteroidStats.geometryMegabytes.toFixed(1)} MB`],
    [
      'Surface bake (cube face / time / memory)',
      `${asteroidStats.bakeSize} px / ${formatMs(asteroidStats.bakeMs)} / ${asteroidStats.bakeMegabytes.toFixed(0)} MB`,
    ],
    [
      'Canvas backing',
      `${asteroidStats.canvasWidth} x ${asteroidStats.canvasHeight} (${(
        (asteroidStats.canvasWidth * asteroidStats.canvasHeight) /
        1e6
      ).toFixed(2)} MP)`,
    ],
    ['Pixel ratio', asteroidStats.pixelRatio.toFixed(2)],
    ['Shaded pixels (upper bound)', `${(asteroidStats.shadedPixelsMax / 1e6).toFixed(2)} MP`],
    [
      'Shadow map',
      `${asteroidStats.shadowMapSize} x ${asteroidStats.shadowMapSize} (${(
        (asteroidStats.shadowMapSize ** 2 * 4) /
        (1024 * 1024)
      ).toFixed(0)} MB)`,
    ],
    [
      'Textures / geometries / programs',
      `${asteroidStats.textures} / ${asteroidStats.geometries} / ${asteroidStats.programs}`,
    ],
    ['GPU', asteroidStats.gpuName || 'unknown'],
  ])

  async function copyStats() {
    const report = JSON.stringify(
      {
        stats: $state.snapshot(asteroidStats),
        settings: $state.snapshot(asteroid),
        scene: $state.snapshot(sceneSettings),
        tumble,
        devicePixelRatio: window.devicePixelRatio,
        screen: `${screen.width}x${screen.height}`,
        userAgent: navigator.userAgent,
      },
      null,
      2
    )
    try {
      await navigator.clipboard.writeText(report)
    } catch {
      window.prompt('Copy these stats:', report)
    }
  }
  let presetsMenuOpen = $state(false)
  let presetsMenuElement: HTMLDetailsElement | undefined = $state(undefined)
  let presetsManagerOpen = $state(false)
  let presetsHydrated = $state(false)
  let presetsHydrationFailed = $state(false)
  let userPresets = $state<AsteroidPreset[]>([])

  function numberControlValue(control: AsteroidRangeKey): number {
    if (control in SceneSchema) return sceneSettings[control as keyof SceneSettings]
    return asteroid[control as keyof AsteroidSettings] as number
  }

  function updateNumberControl(control: AsteroidRangeKey, value: number) {
    if (control in SceneSchema) {
      sceneSettings = sanitizeAsteroidSceneSettings({ ...sceneSettings, [control]: value })
      return
    }
    asteroid = sanitizeAsteroidSettings({ ...asteroid, [control]: value })
  }

  function resetToDefaults() {
    presetsMenuOpen = false
    asteroid = { ...DefaultAsteroidValues }
    sceneSettings = { ...DefaultAsteroidSceneValues }
  }

  function sanitizePresetName(input: unknown): string {
    return typeof input === 'string' ? input.trim().replace(/\s+/g, ' ').slice(0, 48) : ''
  }

  function createPresetId(): string {
    return `asteroid-preset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  }

  function sanitizePreset(input: unknown): AsteroidPreset | null {
    if (typeof input !== 'object' || input === null) return null
    const raw = input as Record<string, unknown>
    const name = sanitizePresetName(raw.name)
    if (!name) return null
    const id =
      typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id.trim() : createPresetId()
    return { id, name, settings: sanitizeAsteroidPresetSettings(raw.settings) }
  }

  function saveCurrentPreset() {
    presetsMenuOpen = false
    if (presetsHydrationFailed) {
      window.alert('Asteroid presets could not be read from browser storage. No preset was saved.')
      return
    }
    const name = sanitizePresetName(window.prompt('Name this preset:', 'My asteroid preset'))
    if (!name) return
    userPresets = [
      {
        id: createPresetId(),
        name,
        settings: sanitizeAsteroidPresetSettings({ ...asteroid, ...sceneSettings }),
      },
      ...userPresets,
    ]
  }

  function findPresetById(id: string): AsteroidPreset | undefined {
    return (
      BUILTIN_ASTEROID_PRESETS.find((preset) => preset.id === id) ??
      userPresets.find((preset) => preset.id === id)
    )
  }

  async function copyCliCommand(settings: AsteroidSettings, scene: SceneSettings, label = '') {
    const command = buildAsteroidCliCommand(settings, asteroidScene?.getCameraView(), scene)
    try {
      await navigator.clipboard.writeText(command)
      window.alert(`CLI command copied${label}.`)
    } catch {
      window.prompt(`Copy this CLI command${label}:`, command)
    }
  }

  function copyCurrentCliCommand() {
    presetsMenuOpen = false
    void copyCliCommand(asteroid, sceneSettings)
  }

  function onWindowPointerDown(event: PointerEvent) {
    const target = event.target
    if (!(target instanceof Node)) return
    if (presetsMenuOpen && presetsMenuElement && !presetsMenuElement.contains(target)) {
      presetsMenuOpen = false
    }
  }

  async function saveScenePng() {
    if (!asteroidScene || isSaving) return

    isSaving = true
    try {
      await asteroidScene.downloadScenePng(`generated-asteroid-${getTimestamp()}.png`)
    } catch (error) {
      console.error(error)
    } finally {
      isSaving = false
    }
  }

  $effect(() => {
    if (import.meta.env.DEV) reportMissingSettingControls(schema, 'Asteroid', document)
  })

  $effect(() => {
    if (presetsHydrated) return
    try {
      const raw = localStorage.getItem(ASTEROID_PRESETS_STORAGE_KEY)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        if (!Array.isArray(parsed)) throw new Error('Stored asteroid presets must be an array')
        userPresets = parsed.flatMap((entry) => {
          const preset = sanitizePreset(entry)
          if (preset) return [preset]
          console.warn('Skipping invalid asteroid preset from localStorage')
          return []
        })
      }
    } catch (error) {
      presetsHydrationFailed = true
      console.warn('Failed to restore asteroid presets from localStorage', error)
    } finally {
      presetsHydrated = true
    }
  })

  $effect(() => {
    if (!presetsHydrated || presetsHydrationFailed) return
    try {
      localStorage.setItem(ASTEROID_PRESETS_STORAGE_KEY, JSON.stringify(userPresets))
    } catch (error) {
      console.warn('Failed to persist asteroid presets to localStorage', error)
      window.alert('Could not save asteroid presets to browser storage.')
    }
  })

  $effect(() =>
    setDiagnosticSettings(() => ({
      settings: $state.snapshot(asteroid),
      scene: $state.snapshot(sceneSettings),
    }))
  )

  $effect(() =>
    registerSettingsAutomation(
      async (overrides) => {
        const sceneOverrides = Object.fromEntries(
          Object.keys(SceneSchema)
            .filter((key) => key in overrides)
            .map((key) => [key, overrides[key]])
        )
        if (Object.keys(sceneOverrides).length > 0) {
          sceneSettings = sanitizeAsteroidSceneSettings({ ...sceneSettings, ...sceneOverrides })
        }
        asteroid = sanitizeAsteroidSettings({ ...$state.snapshot(asteroid), ...overrides })
      },
      (view) => asteroidScene?.setCameraView(view)
    )
  )

  $effect(() => {
    if (settingsHydrated) return

    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
      if (raw) {
        const stored: unknown = JSON.parse(raw)
        asteroid = sanitizeAsteroidSettings(stored)
        sceneSettings = sanitizeAsteroidSceneSettings(stored)
      }
    } catch (error) {
      console.warn('Failed to restore asteroid settings from localStorage', error)
    } finally {
      settingsHydrated = true
    }
  })

  $effect(() => {
    if (!settingsHydrated) return

    try {
      localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify({ ...$state.snapshot(asteroid), ...$state.snapshot(sceneSettings) })
      )
    } catch (error) {
      console.warn('Failed to persist asteroid settings to localStorage', error)
    }
  })

  $effect(() => {
    if (uiHydrated) return

    try {
      const raw = localStorage.getItem(UI_STORAGE_KEY)
      const ui = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
      if (typeof ui.sceneOpen === 'boolean') sceneOpen = ui.sceneOpen
      if (typeof ui.shapeOpen === 'boolean') shapeOpen = ui.shapeOpen
      if (typeof ui.cratersOpen === 'boolean') cratersOpen = ui.cratersOpen
      if (typeof ui.surfaceOpen === 'boolean') surfaceOpen = ui.surfaceOpen
      if (typeof ui.colorOpen === 'boolean') colorOpen = ui.colorOpen
      if (typeof ui.tumble === 'boolean') tumble = ui.tumble
      if (typeof ui.showStats === 'boolean') showStats = ui.showStats
      if (typeof ui.tumbleSpeed === 'number' && Number.isFinite(ui.tumbleSpeed)) {
        tumbleSpeed = Math.min(Math.max(ui.tumbleSpeed, 1), 90)
      }
      if (typeof ui.tumbleWobble === 'number' && Number.isFinite(ui.tumbleWobble)) {
        tumbleWobble = Math.min(Math.max(ui.tumbleWobble, 0), 1)
      }
    } catch (error) {
      console.warn('Failed to restore asteroid UI state from localStorage', error)
    } finally {
      uiHydrated = true
    }
  })

  $effect(() => {
    if (!uiHydrated) return

    try {
      localStorage.setItem(
        UI_STORAGE_KEY,
        JSON.stringify({
          sceneOpen,
          shapeOpen,
          cratersOpen,
          surfaceOpen,
          colorOpen,
          tumble,
          tumbleSpeed,
          tumbleWobble,
          showStats,
        })
      )
    } catch (error) {
      console.warn('Failed to persist asteroid UI state to localStorage', error)
    }
  })
</script>

<svelte:window onpointerdown={onWindowPointerDown} />

<div class="page">
  <PageTitle title="Asteroid Generator" activeHref="#/asteroids" {onOpenWelcome} />

  <section class="threlte-view">
    <div class="canvas-shell" bind:this={canvasShell}>
      <RenderViewport title="asteroid">
        <svelte:boundary>
          <Canvas>
            <AsteroidScene
              bind:this={asteroidScene}
              settings={asteroid}
              {sceneSettings}
              {tumble}
              {tumbleSpeed}
              {tumbleWobble}
            />
          </Canvas>
          {#snippet failed(error)}
            <WebGLFailure {error} />
          {/snippet}
        </svelte:boundary>
      </RenderViewport>
      <FullscreenControl target={canvasShell} />
      {#if showStats}
        <div class="stats-overlay" role="status" aria-label="Performance statistics">
          <dl>
            {#each statRows as [label, value] (label)}
              <dt>{label}</dt>
              <dd>{value}</dd>
            {/each}
          </dl>
          <button type="button" onclick={copyStats}>Copy stats as JSON</button>
        </div>
      {/if}
    </div>

    <div class="controls">
      <fieldset>
        <legend>{AsteroidUiLabels.scene}</legend>
        <div class="save-actions" aria-label="Save and export actions">
          <ExportSplitButton
            primaryAction={saveScenePng}
            primaryAriaLabel="Export scene PNG"
            disabled={isSaving}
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
                onclick={resetToDefaults}
              >
                Reset scene to defaults
              </button>
              <button
                type="button"
                class="preset-menu-item"
                role="menuitem"
                onclick={saveCurrentPreset}
              >
                Save a preset
              </button>
              <button
                type="button"
                class="preset-menu-item"
                role="menuitem"
                onclick={() => {
                  presetsMenuOpen = false
                  presetsManagerOpen = true
                }}
              >
                Manage presets
              </button>
              <button
                type="button"
                class="preset-menu-item"
                role="menuitem"
                onclick={copyCurrentCliCommand}
              >
                Copy current as CLI command
              </button>
            </div>
          </details>
        </div>
        <label class="toggle-row">
          <span>Show performance stats</span>
          <input id="show-stats" type="checkbox" bind:checked={showStats} />
        </label>
        <label class="toggle-row">
          <span>Tumble</span>
          <input id="tumble" type="checkbox" bind:checked={tumble} />
        </label>
        <div class="control-grid">
          <label class="compact-number-row">
            <span>Tumble speed (degrees/s)</span>
            <NumberInput
              id="tumble-speed"
              step={1}
              value={tumbleSpeed}
              oninput={(value) => (tumbleSpeed = Math.min(Math.max(value, 1), 90))}
              disabled={!tumble}
            />
          </label>
          <label class="compact-number-row">
            <span>Tumble wobble</span>
            <NumberInput
              id="tumble-wobble"
              step={0.05}
              value={tumbleWobble}
              oninput={(value) => (tumbleWobble = Math.min(Math.max(value, 0), 1))}
              disabled={!tumble}
            />
          </label>
        </div>
        <div class="control-grid">
          {#each controls.scene.filter((control) => control !== 'seed') as control (control)}
            {@render numberInput(control)}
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
          label={schema.seed.label}
          min={schema.seed.min}
          max={schema.seed.max}
          step={schema.seed.step}
          bind:value={asteroid.seed}
        />
      </fieldset>

      <fieldset>
        <legend>{AsteroidUiLabels.shape}</legend>
        <CollapsibleControl title={AsteroidUiLabels.shape} bind:open={shapeOpen}>
          <div class="control-grid">
            {#each controls.shape as control (control)}
              {@render numberInput(control)}
            {/each}
          </div>
        </CollapsibleControl>
        <CollapsibleControl title={AsteroidUiLabels.craters} bind:open={cratersOpen}>
          <div class="control-grid">
            {#each controls.craters as control (control)}
              {@render numberInput(control)}
            {/each}
          </div>
        </CollapsibleControl>
      </fieldset>

      <fieldset>
        <legend>Texture</legend>
        <CollapsibleControl title={AsteroidUiLabels.surface} bind:open={surfaceOpen}>
          <div class="control-grid">
            {#each controls.surface as control (control)}
              {@render numberInput(control)}
            {/each}
          </div>
        </CollapsibleControl>
        <CollapsibleControl title={AsteroidUiLabels.color} bind:open={colorOpen}>
          <PaletteControl
            id={controlId('colorPalette')}
            title={schema.colorPalette.label}
            options={AsteroidPaletteNames}
            palettes={AsteroidPalettePreviews}
            bind:value={asteroid.colorPalette}
          />
          <ColorPicker
            id={controlId('tint')}
            label={schema.tint.label}
            bind:value={asteroid.tint}
          />
          <div class="control-grid">
            {#each controls.color as control (control)}
              {@render numberInput(control)}
            {/each}
          </div>
        </CollapsibleControl>
      </fieldset>
    </div>
  </section>
</div>

{#snippet numberInput(control: AsteroidRangeKey)}
  <label class="compact-number-row">
    <span>{AsteroidRangeLabels[control]}</span>
    <NumberInput
      id={controlId(control)}
      step={schema[control].step}
      value={numberControlValue(control)}
      oninput={(value) => updateNumberControl(control, value)}
    />
  </label>
{/snippet}

{#if presetsManagerOpen}
  <PresetManager
    title="Manage Asteroid Presets"
    builtInPresets={BUILTIN_ASTEROID_PRESETS}
    {userPresets}
    onClose={() => (presetsManagerOpen = false)}
    onApplyPreset={(entry: PresetListItem) => {
      const preset = findPresetById(entry.id)
      if (!preset) return
      asteroid = sanitizeAsteroidSettings(preset.settings)
      sceneSettings = sanitizeAsteroidSceneSettings(preset.settings)
      presetsManagerOpen = false
    }}
    onExportPreset={(entry: PresetListItem) => {
      const preset = findPresetById(entry.id)
      if (preset) {
        void copyCliCommand(preset.settings, preset.settings, ` for preset: ${preset.name}`)
      }
    }}
    onExportUserPresetJson={(entry: PresetListItem) => {
      const preset = userPresets.find((candidate) => candidate.id === entry.id)
      if (preset) {
        downloadPresetJson('asteroid', {
          ...preset,
          settings: sanitizeAsteroidPresetSettings(preset.settings),
        })
      }
    }}
    onDeleteUserPreset={(entry: PresetListItem) => {
      userPresets = userPresets.filter((preset) => preset.id !== entry.id)
    }}
  />
{/if}

<style>
  .canvas-shell {
    background: #000;
  }

  .stats-overlay {
    position: absolute;
    left: 0.6rem;
    bottom: 0.6rem;
    z-index: 3;
    max-width: calc(100% - 1.2rem);
    padding: 0.5rem 0.65rem;
    border: 1px solid rgba(142, 180, 221, 0.4);
    border-radius: 8px;
    background: rgba(2, 8, 20, 0.82);
    color: #dbe9f7;
    font:
      0.68rem/1.35 ui-monospace,
      Consolas,
      monospace;
  }

  .stats-overlay dl {
    display: grid;
    grid-template-columns: auto auto;
    column-gap: 0.9rem;
    margin: 0 0 0.4rem;
  }

  .stats-overlay dt {
    color: #8eb4dd;
  }

  .stats-overlay dd {
    margin: 0;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .stats-overlay button {
    border: 1px solid rgba(176, 208, 239, 0.45);
    border-radius: 6px;
    padding: 0.2rem 0.5rem;
    background: rgba(10, 18, 34, 0.95);
    color: #f0f6ff;
    font: inherit;
    cursor: pointer;
  }
</style>
