import {
  MathUtils,
  PerspectiveCamera,
  Vector2,
  Vector3,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from 'three'
import { fittedCameraDistance, type ExportFraming } from './exportFraming'

// 8192 x 8192 multisampled is already about 1 GB of GPU memory.
const MAX_EXPORT_DIMENSION = 8192

export type ScenePngOptions = {
  size?: number
  supersample?: number
  /** Widens a wide viewport's FOV so the square export keeps what the viewport shows. */
  fitViewport?: boolean
  /** Zooms the camera so this sphere fills the image less the padding; overrides fitViewport. */
  framing?: ExportFraming
  /** Draws post-processing, such as bloom, over each frame the export renders. */
  afterRender?: () => void
}

export function downloadScenePng(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  fileName: string,
  {
    size: requestedSize = 1200,
    supersample = 1,
    fitViewport = false,
    framing,
    afterRender,
  }: ScenePngOptions = {}
) {
  const size = Math.round(MathUtils.clamp(requestedSize || 1200, 64, MAX_EXPORT_DIMENSION))
  const previousSize = renderer.getSize(new Vector2())
  const previousPixelRatio = renderer.getPixelRatio()
  const previousAspect = camera instanceof PerspectiveCamera ? camera.aspect : undefined
  const previousFov = camera instanceof PerspectiveCamera ? camera.fov : undefined
  const previousPosition = camera.position.clone()

  // Rendering at size * factor and averaging down anti-aliases shader detail that MSAA cannot.
  // Bounds the canvas, which is multisampled, so a large export cannot exhaust GPU memory and
  // take the whole WebGL context down with it.
  const factor = Math.max(
    1,
    Math.min(
      Math.round(supersample),
      Math.floor(Math.min(renderer.capabilities.maxTextureSize, MAX_EXPORT_DIMENSION) / size)
    )
  )

  try {
    renderer.setPixelRatio(1)
    renderer.setSize(size * factor, size * factor, false)

    if (camera instanceof PerspectiveCamera) {
      camera.aspect = 1
      if (framing && framing.radius > 0) {
        // Slide the camera along its line of sight, so the view angle is kept and only the
        // zoom changes. The camera already looks at the target, so its rotation still holds.
        const target = framing.target ?? new Vector3()
        const direction = previousPosition.clone().sub(target)
        if (direction.lengthSq() < 1e-12) direction.set(0, 0, 1)
        direction.normalize()
        const distance = fittedCameraDistance(framing.radius, camera.fov)
        camera.position.copy(target).addScaledVector(direction, distance)
        camera.updateMatrixWorld()
      } else if (fitViewport && previousFov !== undefined && previousAspect && previousAspect > 1) {
        // The vertical FOV is fixed, so squaring a wide viewport would crop the sides. Widen the
        // FOV so the square covers everything visible horizontally in the viewport.
        camera.fov =
          2 *
          MathUtils.radToDeg(
            Math.atan(Math.tan(MathUtils.degToRad(previousFov / 2)) * previousAspect)
          )
      }
      camera.updateProjectionMatrix()
    }

    renderer.render(scene, camera)
    afterRender?.()

    let source: HTMLCanvasElement = renderer.domElement
    if (factor > 1) {
      const target = document.createElement('canvas')
      target.width = size
      target.height = size
      const context = target.getContext('2d')
      if (!context) return false
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      context.drawImage(renderer.domElement, 0, 0, size, size)
      source = target
    }

    const link = document.createElement('a')
    link.href = source.toDataURL('image/png')
    link.download = fileName
    link.click()
    return true
  } finally {
    renderer.setPixelRatio(previousPixelRatio)
    renderer.setSize(previousSize.x, previousSize.y, false)
    camera.position.copy(previousPosition)
    camera.updateMatrixWorld()

    if (camera instanceof PerspectiveCamera && previousAspect !== undefined) {
      camera.aspect = previousAspect
      if (previousFov !== undefined) camera.fov = previousFov
      camera.updateProjectionMatrix()
    }

    renderer.render(scene, camera)
    afterRender?.()
  }
}
