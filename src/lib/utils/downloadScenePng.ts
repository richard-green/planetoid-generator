import { PerspectiveCamera, Vector2, type Camera, type Scene, type WebGLRenderer } from 'three'

export function downloadScenePng(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  fileName: string,
  size = 1200,
  supersample = 1
) {
  const previousSize = renderer.getSize(new Vector2())
  const previousPixelRatio = renderer.getPixelRatio()
  const previousAspect = camera instanceof PerspectiveCamera ? camera.aspect : undefined

  // Rendering at size * factor and averaging down anti-aliases shader detail that MSAA cannot.
  const factor = Math.max(
    1,
    Math.min(Math.round(supersample), Math.floor(renderer.capabilities.maxTextureSize / size))
  )

  try {
    renderer.setPixelRatio(1)
    renderer.setSize(size * factor, size * factor, false)

    if (camera instanceof PerspectiveCamera) {
      camera.aspect = 1
      camera.updateProjectionMatrix()
    }

    renderer.render(scene, camera)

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
      camera.updateProjectionMatrix()
    }

    renderer.render(scene, camera)
  }
}
