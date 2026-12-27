import {
  AddEquation,
  Color,
  CustomBlending,
  HalfFloatType,
  LinearFilter,
  OneFactor,
  ShaderMaterial,
  Uniform,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Light,
  type Material,
  type Object3D,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

export type BloomSettings = {
  /** How bright the glow is. */
  strength: number
  /** 0 keeps the glow tight around the source; 1 spreads it as wide as the mip chain allows. */
  radius: number
  /** Emission below this (linear) doesn't glow. */
  threshold: number
}

const MIP_COUNT = 6

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

// Five bilinear taps covering a 4x4 block, so each level halves without aliasing.
const downsampleShader = /* glsl */ `
  uniform sampler2D tSource;
  uniform vec2 uTexel;
  uniform float uThreshold;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tSource, vUv).rgb * 0.5;
    c += texture2D(tSource, vUv + uTexel * vec2(-1.0, -1.0)).rgb * 0.125;
    c += texture2D(tSource, vUv + uTexel * vec2(1.0, -1.0)).rgb * 0.125;
    c += texture2D(tSource, vUv + uTexel * vec2(-1.0, 1.0)).rgb * 0.125;
    c += texture2D(tSource, vUv + uTexel * vec2(1.0, 1.0)).rgb * 0.125;
    gl_FragColor = vec4(max(c - uThreshold, 0.0), 1.0);
  }
`

// A 3x3 tent filter of the smaller level, added onto the larger one.
const upsampleShader = /* glsl */ `
  uniform sampler2D tSource;
  uniform vec2 uTexel;
  uniform float uWeight;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tSource, vUv).rgb * 4.0;
    c += texture2D(tSource, vUv + uTexel * vec2(-1.0, 0.0)).rgb * 2.0;
    c += texture2D(tSource, vUv + uTexel * vec2(1.0, 0.0)).rgb * 2.0;
    c += texture2D(tSource, vUv + uTexel * vec2(0.0, -1.0)).rgb * 2.0;
    c += texture2D(tSource, vUv + uTexel * vec2(0.0, 1.0)).rgb * 2.0;
    c += texture2D(tSource, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
    c += texture2D(tSource, vUv + uTexel * vec2(1.0, -1.0)).rgb;
    c += texture2D(tSource, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
    c += texture2D(tSource, vUv + uTexel * vec2(1.0, 1.0)).rgb;
    gl_FragColor = vec4(c / 16.0 * uWeight, 1.0);
  }
`

// The frame on the canvas is already tone mapped and sRGB-encoded. The glow is softly limited
// and added as it is: encoding it as well would lift its faint tail across the whole frame.
// Alpha is raised too, so the glow shows over the transparent background as well as over the
// planet. It is added just as the colour is: the canvas is premultiplied, and where colour exceeds
// alpha, as it would over the atmosphere, PNG encoding overflows and corrupts the hue.
const compositeShader = /* glsl */ `
  uniform sampler2D tSource;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    vec3 glow = 1.0 - exp(-texture2D(tSource, vUv).rgb * uStrength);
    gl_FragColor = vec4(glow, max(glow.r, max(glow.g, glow.b)));
  }
`

function createTarget() {
  return new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  })
}

function isRenderable(object: Object3D) {
  const candidate = object as Object3D & {
    isMesh?: boolean
    isPoints?: boolean
    isLine?: boolean
    isSprite?: boolean
  }
  return Boolean(candidate.isMesh || candidate.isPoints || candidate.isLine || candidate.isSprite)
}

function isEmissive(object: Object3D) {
  const material = (object as Object3D & { material?: Material | Material[] }).material
  if (!material || Array.isArray(material)) return false
  const standard = material as Material & {
    emissiveMap?: Texture | null
    emissive?: Color
    emissiveIntensity?: number
  }
  return Boolean(
    standard.emissiveMap &&
    standard.emissive &&
    (standard.emissiveIntensity ?? 0) > 0 &&
    standard.emissive.getHex() !== 0
  )
}

/**
 * Glow around emissive surfaces. Only objects with an emissive map bloom: the scene is rendered a
 * second time, at half resolution, with every light off and every other object hidden, so the
 * target holds nothing but emission. That is blurred down and up a mip chain and added over the
 * frame already on the canvas, which leaves scenes without emission untouched.
 */
export class EmissiveBloom {
  private readonly emission = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  })
  private readonly mips = Array.from({ length: MIP_COUNT }, createTarget)
  private readonly quad = new FullScreenQuad()
  private readonly size = new Vector2()
  private readonly clearColor = new Color()

  private readonly downsample = new ShaderMaterial({
    vertexShader,
    fragmentShader: downsampleShader,
    uniforms: {
      tSource: new Uniform<Texture | null>(null),
      uTexel: new Uniform(new Vector2()),
      uThreshold: new Uniform(0),
    },
    depthTest: false,
    depthWrite: false,
  })

  private readonly upsample = new ShaderMaterial({
    vertexShader,
    fragmentShader: upsampleShader,
    uniforms: {
      tSource: new Uniform<Texture | null>(null),
      uTexel: new Uniform(new Vector2()),
      uWeight: new Uniform(1),
    },
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    depthTest: false,
    depthWrite: false,
  })

  private readonly composite = new ShaderMaterial({
    vertexShader,
    fragmentShader: compositeShader,
    uniforms: {
      tSource: new Uniform<Texture | null>(null),
      uStrength: new Uniform(1),
    },
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendEquationAlpha: AddEquation,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneFactor,
    depthTest: false,
    depthWrite: false,
  })

  /** Adds the glow over whatever the renderer last drew to the canvas. */
  render(renderer: WebGLRenderer, scene: Scene, camera: Camera, settings: BloomSettings) {
    if (settings.strength <= 0) return

    renderer.getDrawingBufferSize(this.size)
    const width = Math.max(1, Math.floor(this.size.x / 2))
    const height = Math.max(1, Math.floor(this.size.y / 2))
    if (!this.renderEmission(renderer, scene, camera, width, height)) return

    const previousTarget = renderer.getRenderTarget()
    const previousAutoClear = renderer.autoClear
    renderer.autoClear = false
    try {
      let source = this.emission
      for (let i = 0; i < MIP_COUNT; i++) {
        const target = this.mips[i]
        target.setSize(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1)))
        this.downsample.uniforms.tSource.value = source.texture
        this.downsample.uniforms.uTexel.value.set(1 / source.width, 1 / source.height)
        this.downsample.uniforms.uThreshold.value = i === 0 ? Math.max(0, settings.threshold) : 0
        this.quad.material = this.downsample
        renderer.setRenderTarget(target)
        this.quad.render(renderer)
        source = target
      }

      // Wider levels count for more as the radius grows.
      const radius = Math.min(1, Math.max(0, settings.radius))
      for (let i = MIP_COUNT - 2; i >= 0; i--) {
        const smaller = this.mips[i + 1]
        this.upsample.uniforms.tSource.value = smaller.texture
        this.upsample.uniforms.uTexel.value.set(1 / smaller.width, 1 / smaller.height)
        this.upsample.uniforms.uWeight.value = 0.35 + radius * 0.9
        this.quad.material = this.upsample
        renderer.setRenderTarget(this.mips[i])
        this.quad.render(renderer)
      }

      this.composite.uniforms.tSource.value = this.mips[0].texture
      this.composite.uniforms.uStrength.value = settings.strength
      this.quad.material = this.composite
      renderer.setRenderTarget(null)
      this.quad.render(renderer)
    } finally {
      renderer.autoClear = previousAutoClear
      renderer.setRenderTarget(previousTarget)
    }
  }

  /** Renders only the emissive objects, unlit. Returns false when nothing in the scene glows. */
  private renderEmission(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: Camera,
    width: number,
    height: number
  ) {
    const hidden: Object3D[] = []
    const lights: [Light, number][] = []
    let anyEmissive = false
    scene.traverseVisible((object) => {
      if ((object as Light).isLight) {
        lights.push([object as Light, (object as Light).intensity])
      } else if (isRenderable(object)) {
        if (isEmissive(object)) anyEmissive = true
        else hidden.push(object)
      }
    })
    if (!anyEmissive) return false

    this.emission.setSize(width, height)
    const previousTarget = renderer.getRenderTarget()
    const previousClearAlpha = renderer.getClearAlpha()
    renderer.getClearColor(this.clearColor)
    const previousBackground = scene.background
    for (const object of hidden) object.visible = false
    // Intensity, not visibility: a change in the number of lights would recompile every shader.
    for (const [light] of lights) light.intensity = 0
    try {
      scene.background = null
      renderer.setClearColor(0x000000, 0)
      renderer.setRenderTarget(this.emission)
      renderer.clear()
      renderer.render(scene, camera)
    } finally {
      for (const object of hidden) object.visible = true
      for (const [light, intensity] of lights) light.intensity = intensity
      scene.background = previousBackground
      renderer.setClearColor(this.clearColor, previousClearAlpha)
      renderer.setRenderTarget(previousTarget)
    }
    return true
  }

  dispose() {
    this.emission.dispose()
    for (const mip of this.mips) mip.dispose()
    this.downsample.dispose()
    this.upsample.dispose()
    this.composite.dispose()
    this.quad.dispose()
  }
}
