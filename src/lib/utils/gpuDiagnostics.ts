import type { WebGLRenderer } from 'three'

const LOG_KEY = 'planetoid-generator-gpu-log-v1'
const SESSION_KEY = 'planetoid-generator-gpu-session-v1'
const MAX_ENTRIES = 40
const HEARTBEAT_MS = 5000

export type GpuLogEntry = {
  time: string
  event: string
  route: string
  loadId: string
  sinceLoadMs: number
  liveContexts: number
  detail?: Record<string, unknown>
  gpu?: Record<string, unknown>
  settings?: unknown
}

type SessionRecord = {
  loadId: string
  startedAt: number
  lastAlive: number
  route: string
  clean: boolean
}

declare global {
  interface Window {
    /** Returns the persisted GPU event log as JSON. */
    __gpuLog?: () => string
  }
}

const loadId = Math.random().toString(36).slice(2, 8)
const loadedAt = performance.now()
const liveRenderers = new Set<WebGLRenderer>()
let currentRenderer: WebGLRenderer | undefined
let settingsGetter: (() => unknown) | undefined
let installed = false

function readEntries(): GpuLogEntry[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(LOG_KEY) ?? '[]')
    return Array.isArray(parsed) ? (parsed as GpuLogEntry[]) : []
  } catch {
    return []
  }
}

function writeEntries(entries: GpuLogEntry[]) {
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(entries.slice(-MAX_ENTRIES)))
  } catch {
    // Storage can be full or blocked; diagnostics must never break rendering.
  }
}

function gpuSnapshot(): Record<string, unknown> | undefined {
  const renderer = currentRenderer
  if (!renderer) return undefined
  try {
    const { memory, programs } = renderer.info
    const canvas = renderer.domElement
    return {
      textures: memory.textures,
      geometries: memory.geometries,
      programs: programs?.length,
      canvas: `${canvas.width}x${canvas.height}`,
      pixelRatio: renderer.getPixelRatio(),
    }
  } catch {
    return undefined
  }
}

/** Events that mean the GPU is in trouble also record the settings that were being rendered. */
const SETTINGS_EVENTS = new Set([
  'context-lost',
  'frame-error',
  'renderer-create-failed',
  'boundary-error',
  'previous-page-ended-uncleanly',
])

export function logGpuEvent(event: string, detail?: Record<string, unknown>) {
  const entry: GpuLogEntry = {
    time: new Date().toISOString(),
    event,
    route: window.location.hash,
    loadId,
    sinceLoadMs: Math.round(performance.now() - loadedAt),
    liveContexts: liveRenderers.size,
    detail,
    gpu: gpuSnapshot(),
  }
  if (SETTINGS_EVENTS.has(event)) {
    try {
      entry.settings = settingsGetter?.()
    } catch {
      // The settings are best-effort context.
    }
  }
  writeEntries([...readEntries(), entry])
}

export function readGpuLog(limit = 20) {
  return JSON.stringify(readEntries().slice(-limit), null, 2)
}

/** Lets a page say which settings were being rendered when something goes wrong. */
export function setDiagnosticSettings(getter: () => unknown) {
  settingsGetter = getter
  return () => {
    if (settingsGetter === getter) settingsGetter = undefined
  }
}

export function trackRenderer(renderer: WebGLRenderer) {
  liveRenderers.add(renderer)
  currentRenderer = renderer
  const gl = renderer.getContext()
  // Firefox deprecates the debug extension and reports the real name from RENDERER instead.
  const debugInfo = navigator.userAgent.includes('Firefox')
    ? null
    : gl.getExtension('WEBGL_debug_renderer_info')
  logGpuEvent('renderer-created', {
    gpu: String(gl.getParameter(debugInfo ? debugInfo.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
    maxTextureSize: renderer.capabilities.maxTextureSize,
  })
}

export function untrackRenderer(renderer: WebGLRenderer) {
  liveRenderers.delete(renderer)
  if (currentRenderer === renderer) currentRenderer = undefined
}

/** Hands every WebGL context back to the browser straight away rather than at garbage collection. */
export function releaseAllRenderers() {
  for (const renderer of liveRenderers) {
    try {
      renderer.forceContextLoss()
    } catch {
      // Already lost.
    }
  }
  liveRenderers.clear()
  currentRenderer = undefined
}

function readSession(): SessionRecord | undefined {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as SessionRecord) : undefined
  } catch {
    return undefined
  }
}

function writeSession(clean: boolean) {
  try {
    const record: SessionRecord = {
      loadId,
      startedAt: Date.now() - Math.round(performance.now() - loadedAt),
      lastAlive: Date.now(),
      route: window.location.hash,
      clean,
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(record))
  } catch {
    // Diagnostics only.
  }
}

/**
 * Records main-thread stalls over 250 ms, which is what a blocking shader compile looks like from
 * outside. Only Chromium-based browsers report long tasks; elsewhere this does nothing.
 */
function logLongTasks() {
  if (typeof PerformanceObserver === 'undefined') return
  if (!PerformanceObserver.supportedEntryTypes?.includes('longtask')) return
  let logged = 0
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.duration < 250 || logged >= 25) continue
      logged++
      logGpuEvent('long-task', {
        durationMs: Math.round(entry.duration),
        startMs: Math.round(entry.startTime),
      })
    }
  }).observe({ type: 'longtask', buffered: true })
}

/**
 * Records page loads, uncaught errors and how the previous page ended. A page that never fired
 * `pagehide` was killed (tab crash, GPU process loss, force quit); its `lastAlive` heartbeat says
 * roughly when. Many `page-load` entries in a short span are a hot-reload storm.
 */
export function installGpuDiagnostics() {
  if (installed) return
  installed = true

  const previous = readSession()
  const now = Date.now()
  const recentLoads = readEntries().filter(
    (entry) => entry.event === 'page-load' && now - Date.parse(entry.time) < 60_000
  ).length
  logGpuEvent('page-load', {
    msSincePreviousLoad: previous ? now - previous.startedAt : null,
    loadsInLastMinute: recentLoads + 1,
  })
  if (previous && !previous.clean) {
    logGpuEvent('previous-page-ended-uncleanly', {
      previousLoadId: previous.loadId,
      previousRoute: previous.route,
      lastAliveAgoMs: now - previous.lastAlive,
      previousRanMs: previous.lastAlive - previous.startedAt,
    })
  }

  writeSession(false)
  window.setInterval(() => writeSession(false), HEARTBEAT_MS)
  logLongTasks()
  window.addEventListener('pagehide', () => {
    writeSession(true)
    releaseAllRenderers()
  })
  window.addEventListener('error', (event) =>
    logGpuEvent('window-error', { message: event.message, source: event.filename })
  )
  window.addEventListener('unhandledrejection', (event) =>
    logGpuEvent('unhandled-rejection', {
      message: event.reason instanceof Error ? event.reason.message : String(event.reason),
    })
  )
  window.__gpuLog = () => readGpuLog(MAX_ENTRIES)
}
