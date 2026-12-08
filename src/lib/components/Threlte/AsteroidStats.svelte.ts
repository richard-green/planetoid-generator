export type AsteroidStats = {
  /** Frames actually rendered per second (the scene renders on demand, so idle is 0). */
  fps: number
  frameMsAverage: number
  frameMsWorst: number
  /** CPU time spent inside renderer.render (draw submission plus shadow pass setup). */
  cpuRenderMs: number
  /** Slowest CPU render since load; the first frame includes shader compile and link. */
  cpuRenderMsMax: number
  /** Frames that took longer than 33 ms to arrive while rendering was active, since load. */
  hitchFrames: number
  /** GPU time per frame from timer queries; null when the browser does not expose them. */
  gpuMs: number | null
  gpuMsWorst: number | null
  gpuTimerSupported: boolean
  meshTriangles: number
  meshVertices: number
  /** Everything drawn in one renderer.render call, including the shadow pass. */
  frameTriangles: number
  drawCalls: number
  geometryBuildMs: number
  geometryMegabytes: number
  /** Last cube-map bake: wall time including GPU wait, face resolution and texture memory. */
  bakeMs: number
  bakeSize: number
  bakeMegabytes: number
  canvasWidth: number
  canvasHeight: number
  /** Upper bound on pixels the surface shader runs on: the body's bounding disc on screen. */
  shadedPixelsMax: number
  pixelRatio: number
  shadowMapSize: number
  textures: number
  geometries: number
  programs: number
  gpuName: string
}

export const asteroidStats = $state<AsteroidStats>({
  fps: 0,
  frameMsAverage: 0,
  frameMsWorst: 0,
  cpuRenderMs: 0,
  cpuRenderMsMax: 0,
  hitchFrames: 0,
  gpuMs: null,
  gpuMsWorst: null,
  gpuTimerSupported: false,
  meshTriangles: 0,
  meshVertices: 0,
  frameTriangles: 0,
  drawCalls: 0,
  geometryBuildMs: 0,
  geometryMegabytes: 0,
  bakeMs: 0,
  bakeSize: 0,
  bakeMegabytes: 0,
  canvasWidth: 0,
  canvasHeight: 0,
  shadedPixelsMax: 0,
  pixelRatio: 1,
  shadowMapSize: 0,
  textures: 0,
  geometries: 0,
  programs: 0,
  gpuName: '',
})
