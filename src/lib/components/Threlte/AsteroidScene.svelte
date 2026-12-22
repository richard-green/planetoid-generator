<script lang="ts">
  import { T, useThrelte } from '@threlte/core'
  import { OrbitControls } from '@threlte/extras'
  import {
    Camera,
    Group,
    MathUtils,
    Object3D,
    PerspectiveCamera,
    Quaternion,
    Vector3,
    type DirectionalLight,
  } from 'three'
  import type { OrbitControls as OrbitControlsImpl } from 'three/examples/jsm/controls/OrbitControls.js'
  import { onDestroy } from 'svelte'
  import {
    applyCameraView,
    CameraViewLimits,
    readCameraView,
    type CameraView,
  } from '../../utils/cameraView'
  import { downloadScenePng as downloadScenePngFile } from '../../utils/downloadScenePng'
  import { createRandom } from '../../utils/math'
  import Asteroid from './Asteroid/Asteroid.svelte'
  import {
    DefaultAsteroidSceneValues,
    DefaultAsteroidValues,
    type AsteroidSettings,
  } from './Asteroid/AsteroidSettings'
  import { asteroidStats } from './Asteroid/AsteroidStats.svelte'
  import { sunPosition, type SceneSettings } from './SceneSettings'

  const SHADOW_MAP_SIZE = 4096

  type Props = {
    settings?: AsteroidSettings
    sceneSettings?: SceneSettings
    /** Preview-only animation; not part of the settings schema or the CLI. */
    tumble?: boolean
    tumbleSpeed?: number
    tumbleWobble?: number
  }

  let {
    settings = DefaultAsteroidValues,
    sceneSettings = DefaultAsteroidSceneValues,
    tumble = false,
    tumbleSpeed = 12,
    tumbleWobble = 0.4,
  }: Props = $props()

  const { camera, renderer, scene, invalidate, dpr } = useThrelte()

  let asteroid: { flushBake: () => Promise<void> } | undefined = $state(undefined)
  let boundingRadius = $state(0)
  // Set while baking so the stats wrapper does not count these renders as frames.
  let baking = false

  // The shared canvas defaults to a pixel ratio of 1, which aliases fine shader detail.
  $effect(() => {
    dpr.set(settings.previewQuality)
    invalidate()
  })

  $effect(() => {
    asteroidStats.shadowMapSize = SHADOW_MAP_SIZE
  })

  // Wraps renderer.render to time frames on the CPU and, where the browser allows it, the GPU.
  $effect(() => {
    const gl = renderer.getContext() as WebGL2RenderingContext
    const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
    asteroidStats.gpuTimerSupported = Boolean(timer)
    asteroidStats.gpuName = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
      : 'unknown'

    const previousRender = renderer.render
    const queries: WebGLQuery[] = []
    // Gaps longer than this are idle time (rendering is on demand), not slow frames.
    const IDLE_GAP_MS = 250
    let lastFinishedAt = 0
    let frames = 0
    let intervalTotal = 0
    let intervalWorst = 0
    let cpuTotal = 0
    let gpuTotal = 0
    let gpuCount = 0
    let gpuWorst = 0
    let windowStart = performance.now()

    function pollQueries() {
      if (!timer) return
      const disjoint = gl.getParameter(timer.GPU_DISJOINT_EXT)
      while (queries.length > 0) {
        const query = queries[0]
        if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) break
        if (!disjoint) {
          const milliseconds = (gl.getQueryParameter(query, gl.QUERY_RESULT) as number) / 1e6
          gpuTotal += milliseconds
          gpuCount++
          gpuWorst = Math.max(gpuWorst, milliseconds)
        }
        gl.deleteQuery(query)
        queries.shift()
      }
    }

    const wrapped = (renderScene: Object3D, renderCamera: Camera) => {
      if (baking) {
        previousRender.call(renderer, renderScene, renderCamera)
        return
      }
      const startedAt = performance.now()
      let query: WebGLQuery | null = null
      if (timer && queries.length < 8) {
        query = gl.createQuery()
        gl.beginQuery(timer.TIME_ELAPSED_EXT, query)
      }

      previousRender.call(renderer, renderScene, renderCamera)

      if (query) {
        gl.endQuery(timer!.TIME_ELAPSED_EXT)
        queries.push(query)
      }
      const finishedAt = performance.now()
      cpuTotal += finishedAt - startedAt
      asteroidStats.cpuRenderMsMax = Math.max(asteroidStats.cpuRenderMsMax, finishedAt - startedAt)
      if (lastFinishedAt > 0 && startedAt - lastFinishedAt < IDLE_GAP_MS) {
        const interval = finishedAt - lastFinishedAt
        intervalTotal += interval
        intervalWorst = Math.max(intervalWorst, interval)
        if (interval > 33) asteroidStats.hitchFrames++
      }
      lastFinishedAt = finishedAt
      frames++
      asteroidStats.frameTriangles = renderer.info.render.triangles
      asteroidStats.drawCalls = renderer.info.render.calls
      pollQueries()
    }
    renderer.render = wrapped

    const interval = window.setInterval(() => {
      pollQueries()
      const elapsed = (performance.now() - windowStart) / 1000
      asteroidStats.fps = frames / elapsed
      asteroidStats.frameMsAverage = frames > 1 ? intervalTotal / (frames - 1) : 0
      asteroidStats.frameMsWorst = intervalWorst
      asteroidStats.cpuRenderMs = frames > 0 ? cpuTotal / frames : 0
      asteroidStats.gpuMs = gpuCount > 0 ? gpuTotal / gpuCount : null
      asteroidStats.gpuMsWorst = gpuCount > 0 ? gpuWorst : null
      asteroidStats.canvasWidth = renderer.domElement.width
      asteroidStats.canvasHeight = renderer.domElement.height
      const view = $camera
      if (view instanceof PerspectiveCamera) {
        const distance = view.position.length()
        const radius = boundingRadius
        if (radius > 0 && distance > radius) {
          const tanHalfFov = Math.tan(MathUtils.degToRad(view.fov / 2))
          const radiusPixels =
            (Math.tan(Math.asin(radius / distance)) / tanHalfFov) * (renderer.domElement.height / 2)
          asteroidStats.shadedPixelsMax = Math.PI * radiusPixels * radiusPixels
        }
      }
      asteroidStats.pixelRatio = renderer.getPixelRatio()
      asteroidStats.textures = renderer.info.memory.textures
      asteroidStats.geometries = renderer.info.memory.geometries
      asteroidStats.programs = renderer.info.programs?.length ?? 0
      frames = 0
      intervalTotal = 0
      intervalWorst = 0
      cpuTotal = 0
      gpuTotal = 0
      gpuCount = 0
      gpuWorst = 0
      windowStart = performance.now()
    }, 500)

    return () => {
      window.clearInterval(interval)
      if (renderer.render === wrapped) renderer.render = previousRender
      for (const query of queries) gl.deleteQuery(query)
    }
  })

  let light: DirectionalLight | undefined = $state(undefined)
  const lightPosition = $derived(
    sunPosition(sceneSettings.sunElevation, sceneSettings.sunAscension)
  )

  // Fit the shadow frustum to the body so self-shadowing stays crisp for every seed.
  $effect(() => {
    if (!light || boundingRadius <= 0) return
    const radius = boundingRadius * 1.08
    const shadowCamera = light.shadow.camera
    shadowCamera.left = -radius
    shadowCamera.right = radius
    shadowCamera.top = radius
    shadowCamera.bottom = -radius
    shadowCamera.near = 0.5
    shadowCamera.far = 14
    shadowCamera.updateProjectionMatrix()
    invalidate()
  })

  let controlsRef: OrbitControlsImpl | undefined = $state(undefined)
  let spinGroup: Group | undefined = $state(undefined)

  function randomAxis(random: () => number) {
    const z = random() * 2 - 1
    const theta = random() * Math.PI * 2
    const radius = Math.sqrt(1 - z * z)
    return new Vector3(radius * Math.cos(theta), z, radius * Math.sin(theta))
  }

  let spinAngle = 0
  let wobblePhase = 0

  // A steady spin about a seeded axis, plus a slow oscillation about a second axis so the
  // rotation axis wanders like a real tumbling body.
  $effect(() => {
    if (!tumble || !spinGroup) return

    const group = spinGroup
    const random = createRandom(Math.round(settings.seed) * 131 + 7)
    const spinAxis = randomAxis(random)
    const wobbleAxis = randomAxis(random)
    const speed = (tumbleSpeed * Math.PI) / 180
    const wobble = tumbleWobble
    const wobbleRotation = new Quaternion()
    let previous = performance.now()
    let frame = 0

    const step = (time: number) => {
      const delta = Math.min((time - previous) / 1000, 0.1)
      previous = time
      spinAngle += speed * delta
      wobblePhase += speed * 0.37 * delta
      group.quaternion.setFromAxisAngle(spinAxis, spinAngle)
      wobbleRotation.setFromAxisAngle(wobbleAxis, Math.sin(wobblePhase) * wobble * 0.7)
      group.quaternion.premultiply(wobbleRotation)
      invalidate()
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)

    return () => cancelAnimationFrame(frame)
  })

  scene.background = null
  onDestroy(() => {
    scene.background = null
    dpr.set(1)
  })

  export async function downloadScenePng(fileName = 'asteroid-render.png') {
    // Make sure the full-resolution surface is baked before capturing.
    await asteroid?.flushBake()
    return downloadScenePngFile(renderer, scene, $camera, fileName, {
      size: sceneSettings.exportSize,
      supersample: settings.exportSupersampling,
      framing:
        sceneSettings.fitToFrame && boundingRadius > 0
          ? { radius: boundingRadius, target: controlsRef?.target }
          : undefined,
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
</script>

<T.PerspectiveCamera makeDefault position={[0, 0, 6.2]}>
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
<T.AmbientLight intensity={0.015} />
<T.DirectionalLight
  bind:ref={light}
  position={lightPosition}
  intensity={6}
  castShadow
  shadow.mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
  shadow.bias={-0.0004}
  shadow.normalBias={0.02}
/>

<T.Group rotation={[0, 0, (sceneSettings.axialTilt * Math.PI) / 180]}>
  <T.Group bind:ref={spinGroup}>
    <Asteroid
      bind:this={asteroid}
      bind:boundingRadius
      {settings}
      onBakingChange={(value) => (baking = value)}
    />
  </T.Group>
</T.Group>
