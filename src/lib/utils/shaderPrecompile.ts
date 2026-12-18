import type { Camera, Material, Object3D, WebGLRenderer } from 'three'
import { logGpuEvent } from './gpuDiagnostics'
import { tracingEnabled } from './perfTrace'
import { beginShaderWork } from './shaderStatus.svelte'

export type PrecompileJob = {
  scene: Object3D
  camera: Camera
  /** Runs before the scene is compiled, e.g. to assign the material this job should compile. */
  prepare?: () => void
}

type ProgramHandle = { isReady(): boolean; getUniforms?: () => unknown }

const started = new WeakMap<WebGLRenderer, Map<string, Promise<void>>>()

/**
 * Starts compiling every job's programs and resolves once they can be used without stalling.
 *
 * `renderer.compile` only submits the shaders. Where `KHR_parallel_shader_compile` exists the browser
 * compiles them off the main thread and `isReady` can be polled without blocking, so the page stays
 * responsive for the whole compile. Without it the browser compiles at first use and the page stalls
 * for all of it; there the page is allowed to paint (with the "Compiling shaders" indicator) and the
 * first-use work is done here, ahead of texture generation. This polls instead of calling
 * `compileAsync`, whose own poll throws from a timer when a material is disposed mid-compile, which
 * happens when the user leaves the page.
 *
 * The result is cached per renderer and label, so asking again (a revisited page) is free. Each run
 * is written to the GPU log with `parallel`, `blockedMs` (main thread stalled) and `readyMs`.
 */
export function precompilePrograms(
  renderer: WebGLRenderer,
  label: string,
  jobs: PrecompileJob[]
): Promise<void> {
  let byLabel = started.get(renderer)
  if (!byLabel) {
    byLabel = new Map()
    started.set(renderer, byLabel)
  }
  const existing = byLabel.get(label)
  if (existing) return existing

  const promise = new Promise<void>((resolve) => {
    const finishStatus = beginShaderWork(label)
    const done = () => {
      finishStatus()
      resolve()
    }
    const fail = (error: unknown) => {
      logGpuEvent('shader-precompile-failed', {
        label,
        message: error instanceof Error ? error.message : String(error),
      })
      console.warn(`Shader pre-compile of ${label} failed; compiling on first use`, error)
      done()
    }

    try {
      const gl = renderer.getContext()
      const parallel = gl.getExtension('KHR_parallel_shader_compile') !== null
      const startedAt = performance.now()
      const materials = new Set<Material>()
      for (const job of jobs) {
        job.prepare?.()
        for (const material of renderer.compile(job.scene, job.camera)) materials.add(material)
      }
      const submitMs = performance.now() - startedAt
      const programCount = materials.size

      const programsOf = () =>
        [...materials].map(
          (material) =>
            (renderer.properties.get(material) as { currentProgram?: ProgramHandle }).currentProgram
        )

      const finish = (blockedMs: number) => {
        const readyMs = performance.now() - startedAt
        logGpuEvent('shader-precompile', {
          label,
          programs: programCount,
          parallel,
          blockedMs: Math.round(blockedMs),
          readyMs: Math.round(readyMs),
        })
        if (tracingEnabled) {
          console.debug(
            `[trace] precompile ${label}: ${programCount} programs, blocked ${blockedMs.toFixed(0)} ms, ready after ${readyMs.toFixed(0)} ms (parallel=${parallel})`
          )
        }
        done()
      }

      const poll = () => {
        if (gl.isContextLost()) return done()
        try {
          for (const material of materials) {
            const program = (
              renderer.properties.get(material) as { currentProgram?: ProgramHandle }
            ).currentProgram
            if (!program || program.isReady()) materials.delete(material)
          }
        } catch (error) {
          return fail(error)
        }
        if (materials.size === 0) return finish(submitMs)
        window.setTimeout(poll, 10)
      }

      if (parallel) {
        poll()
      } else {
        // No background compile: the browser compiles when a program is first used and the page
        // stalls for all of it. Let the page paint, with the indicator, then take that stall here
        // rather than inside the first texture render.
        void nextPaint().then(() => {
          const forceStart = performance.now()
          try {
            for (const program of programsOf()) program?.getUniforms?.()
          } catch (error) {
            return fail(error)
          }
          finish(submitMs + (performance.now() - forceStart))
        })
      }
    } catch (error) {
      fail(error)
    }
  })

  byLabel.set(label, promise)
  return promise
}

/** Resolves after the browser has painted, or after a short timeout when frames are throttled. */
function nextPaint() {
  return new Promise<void>((resolve) => {
    const timeout = window.setTimeout(resolve, 150)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        window.clearTimeout(timeout)
        resolve()
      })
    )
  })
}
