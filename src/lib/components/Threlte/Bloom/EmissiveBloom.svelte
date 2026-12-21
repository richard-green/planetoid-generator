<script lang="ts">
  import { useTask, useThrelte } from '@threlte/core'
  import { onDestroy } from 'svelte'
  import { EmissiveBloom, type BloomSettings } from './EmissiveBloom'

  let { strength, radius, threshold }: BloomSettings = $props()

  const { renderer, scene, camera, renderStage, autoRenderTask, invalidate } = useThrelte()
  const bloom = new EmissiveBloom()

  /** Adds the glow over the frame on the canvas; the scene's PNG export calls this too. */
  export function render() {
    bloom.render(renderer, scene, camera.current, { strength, radius, threshold })
  }

  useTask(render, { stage: renderStage, after: autoRenderTask, autoInvalidate: false })

  $effect(() => {
    void strength
    void radius
    void threshold
    invalidate()
  })

  onDestroy(() => {
    bloom.dispose()
    invalidate()
  })
</script>
