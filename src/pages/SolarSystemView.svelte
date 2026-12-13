<script lang="ts">
  import Canvas from '../lib/components/Threlte/SceneCanvas.svelte'
  import '../styles/common.css'
  import PageTitle from '../lib/components/Layout/PageTitle.svelte'
  import FullscreenControl from '../lib/components/Controls/FullscreenControl.svelte'
  import WebGLFailure from '../lib/components/Threlte/WebGLFailure.svelte'
  import RenderViewport from '../lib/components/Threlte/RenderViewport.svelte'
  import ExportSplitButton from '../lib/components/Controls/ExportSplitButton.svelte'
  import TextureSizeControl from '../lib/components/Controls/TextureSizeControl.svelte'
  import SeedControl from '../lib/components/Controls/SeedControl.svelte'
  import NumberInput from '../lib/components/Controls/NumberInput.svelte'
  import { DefaultTextureSize, type TextureSize } from '../lib/types/textureSize'
  import SolarSystemScene from '../lib/components/Threlte/SolarSystemScene.svelte'
  import {
    createSystemBody,
    defaultPresetId,
    defaultScaleForKind,
    DefaultSystemBodies,
    presetOptionsForKind,
    SystemBodyKindLabels,
    SystemBodyKinds,
    type SystemBody,
    type SystemBodyKind,
  } from '../lib/components/Threlte/SolarSystem/SolarSystemBodies'
  import {
    DefaultValues as StarDefaults,
    type StarSettings,
  } from '../lib/components/Threlte/Star/StarSettings'
  import { BUILTIN_PRESETS, type PlanetoidPreset } from '../presets/Planetoids'
  import { BUILTIN_GAS_GIANT_PRESETS, type GasGiantPreset } from '../presets/GasGiants'
  import { BUILTIN_STAR_PRESETS, type StarPreset } from '../presets/Stars'
  import {
    loadUserGasGiantPresets,
    loadUserPlanetoidPresets,
    loadUserStarPresets,
  } from '../presets/userPresets'
  import { fileTimestamp } from '../lib/utils/fileTimestamp'

  const { onOpenWelcome = () => {} }: { onOpenWelcome?: () => void } = $props()

  type SolarSystemSceneExports = {
    downloadScenePng: (fileName?: string) => boolean
  }

  let solarSystemScene = $state<SolarSystemSceneExports | undefined>(undefined)
  let canvasShell = $state<HTMLDivElement | undefined>(undefined)
  let autoRotate = $state(true)
  let animateOrbits = $state(true)
  let showOrbits = $state(true)
  let cinematic = $state(false)
  let starPresetId = $state(BUILTIN_STAR_PRESETS[0]?.id ?? '')
  let userRockyPresets = $state<PlanetoidPreset[]>([])
  let userGiantPresets = $state<GasGiantPreset[]>([])
  let userStarPresets = $state<StarPreset[]>([])
  let bodies = $state<SystemBody[]>(DefaultSystemBodies.map((body) => ({ ...body })))
  let orbitScale = $state(1)
  let textureSize = $state<TextureSize>(DefaultTextureSize)
  let seed = $state(1)
  let isSaving = $state(false)

  const rockyPresets = $derived([...BUILTIN_PRESETS, ...userRockyPresets])
  const giantPresets = $derived([...BUILTIN_GAS_GIANT_PRESETS, ...userGiantPresets])
  const starPresets = $derived([...BUILTIN_STAR_PRESETS, ...userStarPresets])
  const starSettings: StarSettings = $derived(
    starPresets.find((preset) => preset.id === starPresetId)?.settings ??
      BUILTIN_STAR_PRESETS[0]?.settings ??
      StarDefaults
  )

  // Presets saved in the other generators live in localStorage, so pick them up on mount.
  $effect(() => {
    userRockyPresets = loadUserPlanetoidPresets()
    userGiantPresets = loadUserGasGiantPresets()
    userStarPresets = loadUserStarPresets()
  })

  function userPresetOptions(kind: SystemBodyKind) {
    const presets = kind === 'rocky' ? userRockyPresets : userGiantPresets
    return presets.map((preset) => ({ id: preset.id, name: preset.name }))
  }

  function changeBodyKind(index: number, kind: SystemBodyKind): void {
    const body = bodies[index]
    if (!body) return

    bodies[index] = {
      ...body,
      kind,
      presetId: defaultPresetId(kind),
      scale: defaultScaleForKind(kind),
    }
  }

  function addBody(): void {
    bodies = [...bodies, createSystemBody(bodies)]
  }

  function removeBody(id: string): void {
    bodies = bodies.filter((body) => body.id !== id)
  }

  function downloadRender(): void {
    if (!solarSystemScene) return

    isSaving = true
    try {
      solarSystemScene.downloadScenePng(`generated-solar-system-${fileTimestamp()}.png`)
    } finally {
      isSaving = false
    }
  }
</script>

<div class="page">
  <PageTitle title="Solar System" activeHref="#/system" {onOpenWelcome} />

  <section class="threlte-view">
    <div class="canvas-shell" bind:this={canvasShell}>
      <RenderViewport title="solar system">
        <svelte:boundary>
          <Canvas>
            <SolarSystemScene
              bind:this={solarSystemScene}
              {bodies}
              {rockyPresets}
              {giantPresets}
              {starSettings}
              {autoRotate}
              {animateOrbits}
              {showOrbits}
              {cinematic}
              {orbitScale}
              {textureSize}
              {seed}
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
        <legend>Scene</legend>
        <p class="hint">
          Drag to orbit, right-drag to pan, scroll to fly forwards, double-click a body to focus it.
        </p>
        <div class="save-actions" aria-label="Save and export actions">
          <div class="export-actions">
            <ExportSplitButton
              primaryAction={downloadRender}
              primaryAriaLabel="Export scene PNG"
              disabled={isSaving}
            />
            <button
              class="action"
              type="button"
              onclick={() => (cinematic = !cinematic)}
              aria-pressed={cinematic}
              aria-label={cinematic ? 'Stop cinematic flyover' : 'Play cinematic flyover'}
            >
              {cinematic ? 'Stop tour' : 'Tour'}
            </button>
          </div>
        </div>
        <label class="toggle-row">
          <span>Auto-rotate bodies</span>
          <input type="checkbox" bind:checked={autoRotate} />
        </label>
        <label class="toggle-row">
          <span>Animate orbits</span>
          <input type="checkbox" bind:checked={animateOrbits} />
        </label>
        <p class="hint">Orbital motion pauses during cinematic tours.</p>
        <label class="toggle-row">
          <span>Show orbit lines</span>
          <input type="checkbox" bind:checked={showOrbits} />
        </label>
        <label class="compact-number-row">
          <span>Orbit spacing</span>
          <NumberInput
            id="orbit-scale"
            step={0.25}
            value={orbitScale}
            oninput={(value) => (orbitScale = Math.min(Math.max(value, 0.25), 10))}
          />
        </label>
        <TextureSizeControl
          id="solar-system-texture-size"
          label="Texture size"
          bind:value={textureSize}
        />
        <SeedControl id="solar-system-seed" min={1} max={999999} bind:value={seed} />
      </fieldset>

      <fieldset>
        <legend>Star</legend>
        <label class="compact-number-row">
          <span>Preset</span>
          <select bind:value={starPresetId}>
            <optgroup label="Preconfigured">
              {#each BUILTIN_STAR_PRESETS as preset (preset.id)}
                <option value={preset.id}>{preset.name}</option>
              {/each}
            </optgroup>
            {#if userStarPresets.length > 0}
              <optgroup label="Saved">
                {#each userStarPresets as preset (preset.id)}
                  <option value={preset.id}>{preset.name}</option>
                {/each}
              </optgroup>
            {/if}
          </select>
        </label>
      </fieldset>

      <fieldset>
        <legend>Bodies</legend>
        <ul class="body-list">
          {#each bodies as body, index (body.id)}
            <li class="body-row">
              <select
                aria-label="Body type"
                value={body.kind}
                onchange={(event) =>
                  changeBodyKind(index, event.currentTarget.value as SystemBodyKind)}
              >
                {#each SystemBodyKinds as kind (kind)}
                  <option value={kind}>{SystemBodyKindLabels[kind]}</option>
                {/each}
              </select>
              <select aria-label="Preset" bind:value={bodies[index].presetId}>
                <optgroup label="Preconfigured">
                  {#each presetOptionsForKind(body.kind) as option (option.id)}
                    <option value={option.id}>{option.name}</option>
                  {/each}
                </optgroup>
                {#if userPresetOptions(body.kind).length > 0}
                  <optgroup label="Saved">
                    {#each userPresetOptions(body.kind) as option (option.id)}
                      <option value={option.id}>{option.name}</option>
                    {/each}
                  </optgroup>
                {/if}
              </select>
              <button
                class="remove"
                type="button"
                onclick={() => removeBody(body.id)}
                aria-label="Remove body"
                title="Remove body"
              >
                ✕
              </button>
            </li>
          {/each}
        </ul>
        <button class="action" type="button" onclick={addBody} aria-label="Add a body">
          ADD BODY
        </button>
      </fieldset>
    </div>
  </section>
</div>

<style>
  .hint {
    margin: 0;
    font-size: 0.85rem;
    line-height: 1.4;
    color: #a9c0da;
  }

  .body-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.5rem;
  }

  .body-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.4rem;
  }

  .body-row select {
    min-width: 0;
    padding: 0.35rem 0.4rem;
    font-size: 0.8rem;
  }

  .remove {
    padding: 0.35rem 0.5rem;
    font-size: 0.8rem;
    line-height: 1;
    cursor: pointer;
  }
</style>
