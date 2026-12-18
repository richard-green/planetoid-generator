<script module lang="ts">
  import type { Snippet } from 'svelte'
  import { logGpuEvent, releaseAllRenderers } from '../../utils/gpuDiagnostics'

  export const canvasHostKey = Symbol('canvas-host')

  export type CanvasHostState = {
    target?: HTMLDivElement
    scene?: Snippet
  }

  if (import.meta.hot) {
    import.meta.hot.accept(() => {
      // Hand the context back first, so back-to-back reloads do not pile up live contexts.
      logGpuEvent('hmr-reload')
      releaseAllRenderers()
      window.location.reload()
    })
  }
</script>

<script lang="ts">
  import { Canvas } from '@threlte/core'
  import { setContext } from 'svelte'
  import { WebGLRenderer } from 'three'
  import { trackRenderer, untrackRenderer } from '../../utils/gpuDiagnostics'
  import { retainShaderPrograms } from '../../utils/rendererProgramCache'
  import { shaderStatus } from '../../utils/shaderStatus.svelte'
  import WebGLFailure from './WebGLFailure.svelte'

  let { children }: { children: Snippet } = $props()
  const host: CanvasHostState = $state({})
  setContext(canvasHostKey, host)
  let canvasRoot: HTMLDivElement | undefined = $state(undefined)
  let failedScene: Snippet | undefined = $state(undefined)
  let resetFailure: (() => void) | undefined = $state(undefined)
  // Set while the GPU has taken the context away, until the browser gives it back.
  let contextFailure: Error | undefined = $state(undefined)
  // Set when an error escapes the render loop, which Svelte's boundary cannot see.
  let frameFailure: unknown = $state(undefined)
  // Bumped to rebuild the renderer, because a restored context has lost every GPU resource.
  let canvasGeneration = $state(0)

  function createRenderer(canvas: HTMLCanvasElement | OffscreenCanvas) {
    let renderer: WebGLRenderer
    try {
      renderer = retainShaderPrograms(
        new WebGLRenderer({
          canvas,
          powerPreference: 'high-performance',
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
        })
      )
    } catch (error) {
      logGpuEvent('renderer-create-failed', {
        message: error instanceof Error ? error.message : String(error),
      })
      throw error
    }
    trackRenderer(renderer)
    const target = renderer.domElement

    const onContextLost = (event: Event) => {
      event.preventDefault()
      logGpuEvent('context-lost')
      const error = new Error(
        'The GPU reset or ran out of memory, so the WebGL context was lost. ' +
          'The viewport rebuilds itself if the browser restores it; otherwise reload the page.'
      )
      error.name = 'ContextLost'
      console.error('WebGL context lost')
      contextFailure = error
    }
    const onContextRestored = () => {
      console.warn('WebGL context restored; rebuilding the viewport')
      logGpuEvent('context-restored')
      contextFailure = undefined
      canvasGeneration++
    }
    target.addEventListener('webglcontextlost', onContextLost)
    target.addEventListener('webglcontextrestored', onContextRestored)

    // An exception thrown from the frame callback would stop three.js from scheduling any
    // further frame, leaving a frozen canvas with nothing on screen to say why.
    const setAnimationLoop = renderer.setAnimationLoop.bind(renderer)
    let lastFrameError = ''
    renderer.setAnimationLoop = (callback) =>
      setAnimationLoop(
        callback &&
          ((time, frame) => {
            try {
              callback(time, frame)
            } catch (error) {
              const message = error instanceof Error ? error.message : String(error)
              if (message !== lastFrameError) {
                console.error('WebGL frame failed', error)
                logGpuEvent('frame-error', { message })
              }
              lastFrameError = message
              frameFailure = error
            }
          })
      )

    // Without this, the context of a torn-down viewport lingers until garbage collection, and
    // enough of them make the browser refuse to create the next one.
    const dispose = renderer.dispose.bind(renderer)
    renderer.dispose = () => {
      target.removeEventListener('webglcontextlost', onContextLost)
      target.removeEventListener('webglcontextrestored', onContextRestored)
      dispose()
      renderer.forceContextLoss()
      untrackRenderer(renderer)
    }
    return renderer
  }

  $effect(() => {
    void host.scene
    frameFailure = undefined
  })

  $effect(() => {
    const target = host.target
    if (target && canvasRoot && canvasRoot.parentElement !== target) {
      target.appendChild(canvasRoot)
    }
  })

  $effect(() => {
    if (resetFailure && host.scene && host.scene !== failedScene) {
      const reset = resetFailure
      resetFailure = undefined
      reset()
    }
  })
</script>

{@render children()}

<div class="canvas-host" bind:this={canvasRoot} hidden={!host.target}>
  <svelte:boundary
    onerror={(error, reset) => {
      logGpuEvent('boundary-error', {
        message: error instanceof Error ? error.message : String(error),
      })
      failedScene = host.scene
      resetFailure = reset
    }}
  >
    {#key canvasGeneration}
      <Canvas dpr={1} {createRenderer}>
        {#if host.scene}
          {@render host.scene()}
        {/if}
      </Canvas>
    {/key}
    {#if shaderStatus.pending.length > 0}
      <div class="shader-status" role="status">Compiling shaders…</div>
    {/if}
    {#if contextFailure ?? frameFailure}
      <WebGLFailure error={contextFailure ?? frameFailure} />
    {/if}
    {#snippet failed(error, reset)}
      <WebGLFailure {error} onRetry={reset} />
    {/snippet}
  </svelte:boundary>
</div>

<style>
  .canvas-host {
    position: absolute;
    inset: 0;
  }

  .shader-status {
    position: absolute;
    left: 0.75rem;
    bottom: 0.75rem;
    padding: 0.3rem 0.7rem;
    border: 1px solid rgba(120, 170, 220, 0.4);
    border-radius: 999px;
    background: rgba(5, 10, 25, 0.75);
    color: #cfe3f5;
    font-size: 0.85rem;
    pointer-events: none;
  }
</style>
