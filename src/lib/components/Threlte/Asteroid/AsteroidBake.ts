import {
  CubeCamera,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLCubeRenderTarget,
  type BufferGeometry,
  type Texture,
  type WebGLRenderer,
} from 'three'
import { createBakeMaterial, type AsteroidBakeUniforms } from './AsteroidShaders'

export type AsteroidBakeResult = {
  texture: Texture
  size: number
  milliseconds: number
  megabytes: number
}

/**
 * Evaluates the procedural surface once into a half-float cube map instead of per pixel per
 * frame. The mesh is rendered from inside, from its star centre, so each texel stores the surface
 * point seen along that direction: RGB = object-space height gradient, A = albedo.
 */
export class AsteroidSurfaceBaker {
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly mesh: Mesh
  private readonly cameras = new Map<number, CubeCamera>()
  private readonly starCentre = new Vector3()
  private compiled: Promise<void> | undefined

  constructor(renderer: WebGLRenderer, uniforms: AsteroidBakeUniforms) {
    this.renderer = renderer
    this.mesh = new Mesh(undefined, createBakeMaterial(uniforms))
    this.mesh.frustumCulled = false
    this.scene.add(this.mesh)
  }

  setGeometry(geometry: BufferGeometry, starCentre: Vector3) {
    this.mesh.geometry = geometry
    this.starCentre.copy(starCentre)
    for (const camera of this.cameras.values()) {
      camera.position.copy(starCentre)
      camera.updateMatrixWorld(true)
    }
  }

  /** Compiles the bake program without blocking the page, where the browser supports it. */
  ready() {
    this.compiled ??= this.renderer
      .compileAsync(this.scene, new PerspectiveCamera())
      .then(() => undefined)
      .catch((error: unknown) => {
        console.warn('Asteroid bake shader pre-compile failed; compiling on first use', error)
      })
    return this.compiled
  }

  bake(size: number): AsteroidBakeResult {
    let camera = this.cameras.get(size)
    if (!camera) {
      const target = new WebGLCubeRenderTarget(size, {
        type: HalfFloatType,
        generateMipmaps: true,
        minFilter: LinearMipmapLinearFilter,
        magFilter: LinearFilter,
      })
      camera = new CubeCamera(0.01, 40, target)
      this.cameras.set(size, camera)
    }
    camera.position.copy(this.starCentre)
    camera.updateMatrixWorld(true)

    const startedAt = performance.now()
    camera.update(this.renderer, this.scene)
    // Wait for the GPU so the reported time is the real bake cost, not just command submission.
    this.renderer.getContext().finish()
    const milliseconds = performance.now() - startedAt

    return {
      texture: camera.renderTarget.texture,
      size,
      milliseconds,
      // 6 faces x RGBA16F, plus about a third more for the mip chain.
      megabytes: (size * size * 6 * 8 * (4 / 3)) / (1024 * 1024),
    }
  }

  /** Frees the targets of every size not listed, so a resolution change does not leak. */
  keepOnly(sizes: number[]) {
    for (const [size, camera] of this.cameras) {
      if (sizes.includes(size)) continue
      camera.renderTarget.dispose()
      this.cameras.delete(size)
    }
  }

  dispose() {
    this.keepOnly([])
    ;(this.mesh.material as { dispose(): void }).dispose()
  }
}
