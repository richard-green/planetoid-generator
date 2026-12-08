<script lang="ts">
  import { T, useThrelte } from '@threlte/core'
  import { OrbitControls } from '@threlte/extras'
  import {
    Camera,
    Color,
    Group,
    MathUtils,
    MeshStandardMaterial,
    Object3D,
    PerspectiveCamera,
    Quaternion,
    Vector3,
    type DirectionalLight,
  } from 'three'
  import type { OrbitControls as OrbitControlsImpl } from 'three/examples/jsm/controls/OrbitControls.js'
  import { onDestroy } from 'svelte'
  import { applyCameraView, readCameraView, type CameraView } from '../../utils/cameraView'
  import { downloadScenePng as downloadScenePngFile } from '../../utils/downloadScenePng'
  import { traceSpan } from '../../utils/perfTrace'
  import { createRandom } from '../../utils/math'
  import { createAsteroidGeometry } from './AsteroidGeometry'
  import {
    DefaultAsteroidSceneValues,
    DefaultAsteroidValues,
    type AsteroidSettings,
  } from './AsteroidSettings'
  import { AsteroidSurfaceBaker } from './AsteroidBake'
  import {
    configureAsteroidShader,
    createBakeUniforms,
    createRuntimeUniforms,
  } from './AsteroidShaders'
  import { asteroidStats } from './AsteroidStats.svelte'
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

  const shape = $derived(
    traceSpan(
      'cpu:createAsteroidGeometry',
      () =>
        createAsteroidGeometry({
          seed: settings.seed,
          elongation: settings.elongation,
          flatness: settings.flatness,
          facetCount: settings.facetCount,
          edgeSoftness: settings.edgeSoftness,
          lumpiness: settings.lumpiness,
          ruggedness: settings.ruggedness,
          layering: settings.layering,
          layerFrequency: settings.layerFrequency,
          craterDensity: settings.craterDensity,
          craterSize: settings.craterSize,
          craterDepth: settings.craterDepth,
          meshDetail: settings.meshDetail,
        }),
      { detail: settings.meshDetail }
    )
  )

  $effect(() => {
    const geometry = shape.geometry
    return () => geometry.dispose()
  })

  const bakeUniforms = createBakeUniforms()
  const runtimeUniforms = createRuntimeUniforms()
  const material = new MeshStandardMaterial({ color: '#ffffff', metalness: 0, toneMapped: false })
  material.onBeforeCompile = (shader) => configureAsteroidShader(shader, runtimeUniforms)
  material.customProgramCacheKey = () => 'asteroid-surface-v3'

  const baker = new AsteroidSurfaceBaker(renderer, bakeUniforms)
  onDestroy(() => baker.dispose())

  // Set while baking so the stats wrapper does not count these renders as frames.
  let baking = false
  let bakeReady = $state(false)
  let bakeGeneration = 0
  let flushBake: (() => Promise<void>) | undefined

  const PREVIEW_BAKE_SIZE = 512
  const FULL_BAKE_DELAY_MS = 350

  // The surface is evaluated once into a cube map. A coarse bake runs straight away so editing
  // stays responsive, then the full-resolution bake follows once the settings stop changing.
  $effect(() => {
    const geometry = shape.geometry
    const starCentre = shape.starCentre
    bakeUniforms.uNoiseOffset.value.copy(shape.noiseOffset)
    bakeUniforms.uLayerAxis.value.copy(shape.layerAxis)
    bakeUniforms.uDetailScale.value = settings.detailScale
    bakeUniforms.uCrack.value = settings.crackAmount
    bakeUniforms.uBoulder.value = settings.boulderAmount
    bakeUniforms.uMicroCrater.value = settings.microCraterAmount
    bakeUniforms.uLayering.value = settings.layering
    bakeUniforms.uLayerFrequency.value = settings.layerFrequency
    bakeUniforms.uMottling.value = settings.mottling
    bakeUniforms.uFlecks.value = settings.flecks
    runtimeUniforms.uStarCentre.value.copy(starCentre)

    const fullSize = settings.surfaceResolution
    const previewSize = Math.min(PREVIEW_BAKE_SIZE, fullSize)
    const generation = ++bakeGeneration
    let fullBaked = fullSize <= PREVIEW_BAKE_SIZE
    let timer = 0

    const runBake = (size: number) => {
      baking = true
      try {
        const result = baker.bake(size)
        runtimeUniforms.uBaked.value = result.texture
        asteroidStats.bakeMs = result.milliseconds
        asteroidStats.bakeSize = result.size
        asteroidStats.bakeMegabytes = result.megabytes
        bakeReady = true
      } finally {
        baking = false
      }
      invalidate()
    }

    const bakeFull = () => {
      if (generation !== bakeGeneration || fullBaked) return
      window.clearTimeout(timer)
      fullBaked = true
      runBake(fullSize)
    }

    baker.setGeometry(geometry, starCentre)
    const started = baker.ready().then(() => {
      if (generation !== bakeGeneration) return
      runBake(previewSize)
      baker.keepOnly([previewSize, fullSize])
      if (!fullBaked) timer = window.setTimeout(bakeFull, FULL_BAKE_DELAY_MS)
    })
    flushBake = async () => {
      await started
      bakeFull()
    }

    return () => window.clearTimeout(timer)
  })

  $effect(() => {
    runtimeUniforms.uBump.value = settings.bumpStrength
    runtimeUniforms.uTint.value = new Color(settings.tint)
    runtimeUniforms.uBrightness.value = settings.brightness
    runtimeUniforms.uContrast.value = settings.contrast
    runtimeUniforms.uExposure.value = settings.exposure
    material.roughness = settings.roughness
    invalidate()
  })

  // The shared canvas defaults to a pixel ratio of 1, which aliases fine shader detail.
  $effect(() => {
    dpr.set(settings.previewQuality)
    invalidate()
  })

  $effect(() => {
    const geometry = shape.geometry
    let bytes = geometry.index ? geometry.index.array.byteLength : 0
    for (const name of Object.keys(geometry.attributes)) {
      bytes += geometry.attributes[name].array.byteLength
    }
    asteroidStats.meshVertices = geometry.attributes.position.count
    asteroidStats.meshTriangles = Math.round(
      (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3
    )
    asteroidStats.geometryMegabytes = bytes / (1024 * 1024)
    asteroidStats.geometryBuildMs = shape.buildMs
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
        const radius = shape.boundingRadius
        if (distance > radius) {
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
    if (!light) return
    const radius = shape.boundingRadius * 1.08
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

  scene.background = new Color('#000000')
  onDestroy(() => {
    scene.background = null
    dpr.set(1)
  })

  export async function downloadScenePng(fileName = 'asteroid-render.png') {
    // Make sure the full-resolution surface is baked before capturing.
    await flushBake?.()
    return downloadScenePngFile(
      renderer,
      scene,
      $camera,
      fileName,
      settings.exportSize,
      settings.exportSupersampling
    )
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
    enableZoom={true}
    enablePan={false}
    minDistance={4}
    maxDistance={14}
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
    <T.Mesh geometry={shape.geometry} {material} visible={bakeReady} castShadow receiveShadow />
  </T.Group>
</T.Group>
