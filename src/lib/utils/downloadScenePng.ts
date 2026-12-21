import {
  MathUtils,
  PerspectiveCamera,
  Vector2,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from 'three'

// 8192 x 8192 multisampled is already about 1 GB of GPU memory.
const MAX_EXPORT_DIMENSION = 8192

export function downloadScenePng(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  fileName: string,
  size = 1200,
  supersample = 1,
  fitViewport = false,
  // Draws post-processing, such as bloom, over each frame the export renders.
  afterRender?: () => void
) {
  const previousSize = renderer.getSize(new Vector2())
  const previousPixelRatio = renderer.getPixelRatio()
  const previousAspect = camera instanceof PerspectiveCamera ? camera.aspect : undefined
  const previousFov = camera instanceof PerspectiveCamera ? camera.fov : undefined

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
      // The vertical FOV is fixed, so squaring a wide viewport would crop the sides. Widen the FOV
      // so the square covers everything visible horizontally in the viewport.
      if (fitViewport && previousFov !== undefined && previousAspect && previousAspect > 1) {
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

    if (camera instanceof PerspectiveCamera && previousAspect !== undefined) {
      camera.aspect = previousAspect
      if (previousFov !== undefined) camera.fov = previousFov
      camera.updateProjectionMatrix()
    }

    renderer.render(scene, camera)
    afterRender?.()
  }
}
