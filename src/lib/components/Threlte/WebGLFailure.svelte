<script lang="ts">
  import { readGpuLog } from '../../utils/gpuDiagnostics'

  let { error, onRetry }: { error: unknown; onRetry?: () => void } = $props()

  const title = $derived(error instanceof Error ? error.name : 'Error')
  const description = $derived(error instanceof Error ? error.message : String(error))
  let copied = $state(false)

  async function copyDiagnostics() {
    try {
      await navigator.clipboard.writeText(readGpuLog())
      copied = true
      window.setTimeout(() => (copied = false), 2000)
    } catch (copyError) {
      console.warn('Could not copy GPU diagnostics', copyError)
    }
  }
</script>

<div class="webgl-failure" role="alert">
  <span class="webgl-failure-cross" aria-hidden="true"></span>
  <div class="webgl-failure-details">
    <p class="webgl-failure-title">WebGL viewport failed: {title}</p>
    <p class="webgl-failure-message">{description}</p>
    {#if onRetry}
      <button type="button" class="webgl-failure-retry" onclick={onRetry}>Retry</button>
    {/if}
    <button type="button" class="webgl-failure-retry" onclick={copyDiagnostics}>
      {copied ? 'Copied' : 'Copy diagnostics'}
    </button>
  </div>
</div>

<style>
  .webgl-failure {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1.25rem;
    padding: 1.5rem;
    background: #01040b;
    pointer-events: none;
  }

  .webgl-failure-details {
    max-width: min(90%, 36rem);
    max-height: 40%;
    overflow: auto;
    text-align: center;
    color: #dbe9f7;
    pointer-events: auto;
    user-select: text;
  }

  .webgl-failure-title {
    margin: 0 0 0.4rem;
    font-weight: 600;
    color: #ff8a93;
  }

  .webgl-failure-message {
    margin: 0;
    font-family: ui-monospace, Consolas, monospace;
    font-size: 0.85rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .webgl-failure-retry {
    margin: 0.8rem 0.3rem 0;
    border: 1px solid rgba(176, 208, 239, 0.45);
    border-radius: 10px;
    padding: 0.4rem 0.9rem;
    background: rgba(10, 18, 34, 0.95);
    color: #f0f6ff;
    cursor: pointer;
  }

  .webgl-failure-cross {
    position: relative;
    width: min(58%, 20rem);
    aspect-ratio: 1;
  }

  .webgl-failure-cross::before,
  .webgl-failure-cross::after {
    content: '';
    position: absolute;
    top: 47%;
    left: 0;
    width: 100%;
    height: 6%;
    border-radius: 999px;
    background: #ff3947;
    box-shadow: 0 0 24px rgba(255, 57, 71, 0.55);
  }

  .webgl-failure-cross::before {
    transform: rotate(45deg);
  }

  .webgl-failure-cross::after {
    transform: rotate(-45deg);
  }
</style>
