<script lang="ts">
  import { T, useThrelte } from '@threlte/core'
  import { OrbitControls } from '@threlte/extras'
  import {
    Color,
    Group,
    MeshStandardMaterial,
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
  import { configureAsteroidShader, createAsteroidUniforms } from './AsteroidShaders'
  import { sunPosition, type SceneSettings } from './SceneSettings'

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

  const uniforms = createAsteroidUniforms()
  const material = new MeshStandardMaterial({ color: '#ffffff', metalness: 0, toneMapped: false })
  material.onBeforeCompile = (shader) => configureAsteroidShader(shader, uniforms)
  material.customProgramCacheKey = () => 'asteroid-surface-v2'

  // The shared canvas defaults to a pixel ratio of 1, which aliases fine shader detail.
  $effect(() => {
    dpr.set(settings.previewQuality)
    invalidate()
  })

  $effect(() => {
    uniforms.uNoiseOffset.value.copy(shape.noiseOffset)
    uniforms.uLayerAxis.value.copy(shape.layerAxis)
    uniforms.uDetailScale.value = settings.detailScale
    uniforms.uBump.value = settings.bumpStrength
    uniforms.uCrack.value = settings.crackAmount
    uniforms.uBoulder.value = settings.boulderAmount
    uniforms.uMicroCrater.value = settings.microCraterAmount
    uniforms.uLayering.value = settings.layering
    uniforms.uLayerFrequency.value = settings.layerFrequency
    uniforms.uTint.value = new Color(settings.tint)
    uniforms.uBrightness.value = settings.brightness
    uniforms.uContrast.value = settings.contrast
    uniforms.uMottling.value = settings.mottling
    uniforms.uFlecks.value = settings.flecks
    uniforms.uExposure.value = settings.exposure
    material.roughness = settings.roughness
    invalidate()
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

  export function downloadScenePng(fileName = 'asteroid-render.png') {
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
  shadow.mapSize={[4096, 4096]}
  shadow.bias={-0.0004}
  shadow.normalBias={0.02}
/>

<T.Group rotation={[0, 0, (sceneSettings.axialTilt * Math.PI) / 180]}>
  <T.Group bind:ref={spinGroup}>
    <T.Mesh geometry={shape.geometry} {material} castShadow receiveShadow />
  </T.Group>
</T.Group>
