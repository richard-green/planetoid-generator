import {
  Color,
  DoubleSide,
  ShaderMaterial,
  Vector3,
  type IUniform,
  type MeshStandardMaterial,
  type Texture,
} from 'three'
import {
  surfaceFieldFunctionsGlsl,
  surfaceNoiseGlsl,
  surfacePebblesGlsl,
} from '../SurfaceDetail/SurfaceDetailGlsl'
/** Inputs of the bake pass: everything that changes the baked surface and needs a re-bake. */
export type AsteroidBakeUniforms = {
  uNoiseOffset: IUniform<Vector3>
  uLayerAxis: IUniform<Vector3>
  uDetailScale: IUniform<number>
  uCrack: IUniform<number>
  uBoulder: IUniform<number>
  uMicroCrater: IUniform<number>
  uLayering: IUniform<number>
  uLayerFrequency: IUniform<number>
  uMottling: IUniform<number>
  uFlecks: IUniform<number>
  uOne: IUniform<number>
}

/** Inputs of the per-frame shader: cheap adjustments applied on top of the baked cube map. */
export type AsteroidRuntimeUniforms = {
  uBaked: IUniform<Texture | null>
  uStarCentre: IUniform<Vector3>
  uBump: IUniform<number>
  uTint: IUniform<Color>
  uPaletteBase: IUniform<Color>
  uPaletteAccent: IUniform<Color>
  uPaletteFresh: IUniform<Color>
  uPaletteAlbedo: IUniform<number>
  uEnhancement: IUniform<number>
  uWeathering: IUniform<number>
  uHueVariation: IUniform<number>
  uHueScale: IUniform<number>
  uHueOffset: IUniform<Vector3>
  uBrightness: IUniform<number>
  uContrast: IUniform<number>
  uExposure: IUniform<number>
  uGravel: IUniform<number>
  uGravelCover: IUniform<number>
  uGravelSize: IUniform<number>
  uGravelSettling: IUniform<number>
}

export function createBakeUniforms(): AsteroidBakeUniforms {
  return {
    uNoiseOffset: { value: new Vector3() },
    uLayerAxis: { value: new Vector3(0, 1, 0) },
    uDetailScale: { value: 1 },
    uCrack: { value: 0.5 },
    uBoulder: { value: 0.5 },
    uMicroCrater: { value: 0.5 },
    uLayering: { value: 0.5 },
    uLayerFrequency: { value: 6 },
    uMottling: { value: 0.5 },
    uFlecks: { value: 0.4 },
    uOne: { value: 1 },
  }
}

export function createRuntimeUniforms(): AsteroidRuntimeUniforms {
  return {
    uBaked: { value: null },
    uStarCentre: { value: new Vector3() },
    uBump: { value: 1 },
    uTint: { value: new Color('#ffffff') },
    uPaletteBase: { value: new Color('#8a8884') },
    uPaletteAccent: { value: new Color('#8a8884') },
    uPaletteFresh: { value: new Color('#8a8884') },
    uPaletteAlbedo: { value: 1 },
    uEnhancement: { value: 1 },
    uWeathering: { value: 1 },
    uHueVariation: { value: 1 },
    uHueScale: { value: 1 },
    uHueOffset: { value: new Vector3() },
    uBrightness: { value: 1 },
    uContrast: { value: 1 },
    uExposure: { value: 1 },
    uGravel: { value: 0.5 },
    uGravelCover: { value: 0.4 },
    uGravelSize: { value: 1 },
    uGravelSettling: { value: 1 },
  }
}

const surfaceFieldGlsl = /* glsl */ `
  uniform vec3 uNoiseOffset;
  uniform vec3 uLayerAxis;
  uniform float uDetailScale;
  uniform float uCrack;
  uniform float uBoulder;
  uniform float uMicroCrater;
  uniform float uLayering;
  uniform float uLayerFrequency;
  uniform float uMottling;
  uniform float uFlecks;
  uniform int uOne;
  varying vec3 vAstPos;
  varying vec3 vAstNormal;

  ${surfaceNoiseGlsl}
  ${surfaceFieldFunctionsGlsl}

  struct AstSurface {
    float height;
    float crack;
    float rim;
    float patchMask;
  };

  // Height field in noise-space units; the caller converts to object units.
  AstSurface astSurface(vec3 pos, float pix) {
    AstSurface s;
    vec3 p = pos * uDetailScale * 1.6 + uNoiseOffset;
    float pn = pix * uDetailScale * 1.6;

    vec3 warp = vec3(astNoise(p * 0.7 + 3.1), astNoise(p * 0.7 + 7.7), astNoise(p * 0.7 + 1.3)) * 0.55;
    float rugged = astFbm(p * 1.3 + warp, pn * 1.3);
    float ridges = astRidged(p * 1.8 + warp, pn * 1.8);
    s.patchMask = smoothstep(0.35, 0.75, astNoise(p * 0.45 + 55.0));

    float h = rugged * 0.11 + (ridges - 0.35) * 0.16;

    float bed = dot(pos, uLayerAxis) * uLayerFrequency * 0.75 + 0.9 * astNoise(p * 0.8 + 21.0);
    float ledge = smoothstep(0.25, 0.95, abs(fract(bed) - 0.5) * 2.0);
    float ledgeMask = 0.4 + 0.6 * (astNoise(p * 1.6 + 8.0) * 0.5 + 0.5);
    h += uLayering * 0.03 * (ledge - 0.25) * ledgeMask;

    float crackGate = smoothstep(0.0, 0.5, astNoise(p * 0.7 + 17.0));
    float crackVary = 0.3 + 0.7 * (astNoise(p * 2.7 + 4.0) * 0.5 + 0.5);
    float crackA = astFbm(p * 0.55 + 11.0, pn * 0.55) * 0.9 + astNoise(p * 1.9 + 4.0) * 0.12;
    float widthA = max(0.035 + 0.05 * crackVary, pn * 1.2);
    float crack = 1.0 - smoothstep(0.0, widthA, abs(crackA));
    // Regional gating and a width/depth that wander along each line keep cracks from reading as
    // uniform traces: they taper, fade out and end instead of running as constant-width wires.
    crack *= crack * crackGate * crackVary;
    s.crack = crack * uCrack;
    h -= s.crack * 0.07;

    float rimA;
    float rimB;
    float rimC;
    float rimD;
    float fadeA = 1.0 - smoothstep(0.15, 0.4, pn * 1.0);
    float fadeB = 1.0 - smoothstep(0.15, 0.4, pn * 2.3);
    float fadeC = 1.0 - smoothstep(0.15, 0.4, pn * 5.1);
    float fadeD = 1.0 - smoothstep(0.15, 0.4, pn * 11.0);
    float craters = astCellField(p * 1.0, 0.30 * uMicroCrater, 5.0, 1.0, rimA) * fadeA
      + astCellField(p * 2.3, 0.45 * uMicroCrater, 17.0, 1.0, rimB) / 2.3 * fadeB
      + astCellField(p * 5.1, 0.55 * uMicroCrater, 29.0, 1.0, rimC) / 5.1 * fadeC
      + astCellField(p * 11.0, 0.65 * uMicroCrater, 43.0, 1.0, rimD) / 11.0 * fadeD;
    s.rim = max(max(rimA * fadeA, rimB * fadeB), max(rimC * fadeC, rimD * fadeD)) * uMicroCrater;

    float boulders = astCellField(p * 3.4, 0.5 * uBoulder, 61.0, 0.0, rimA) / 3.4 * (1.0 - smoothstep(0.15, 0.4, pn * 3.4))
      + astCellField(p * 7.7, 0.5 * uBoulder, 73.0, 0.0, rimB) / 7.7 * (1.0 - smoothstep(0.15, 0.4, pn * 7.7));
    float pits = astCellField(p * 9.3, 0.4 * uBoulder, 89.0, 1.0, rimC) / 9.3 * (1.0 - smoothstep(0.15, 0.4, pn * 9.3));

    s.height = (h + craters * 0.9 + boulders * 1.2 + pits) * (1.0 - 0.45 * s.patchMask);
    return s;
  }
`

const bakeVertexShader = /* glsl */ `
  varying vec3 vAstPos;
  varying vec3 vAstNormal;

  void main() {
    vAstPos = position;
    vAstNormal = normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// Runs once per cube-map texel while baking. RGB = tangential height gradient in object space
// (unscaled; the runtime applies the bump strength), A = albedo before contrast and tint.
const bakeFragmentShader = /* glsl */ `
  ${surfaceFieldGlsl}

  void main() {
    // Footprint of one texel on the surface, so octaves finer than a texel fade out.
    float astPixel = length(fwidth(vAstPos));
    vec3 astN0 = normalize(vAstNormal);
    vec3 astT1 = normalize(cross(astN0, abs(astN0.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 astT2 = cross(astN0, astT1);
    float astStep = max(astPixel * 0.9, 0.0015);

    // Height is tapped at the texel and one step along each tangent. The loop bound goes through
    // a uniform so ANGLE keeps one copy of the (large) surface function instead of three.
    AstSurface astS;
    float astHx = 0.0;
    float astHy = 0.0;
    for (int tap = 0; tap < 3 * uOne; tap++) {
      vec3 tapOffset = tap == 1 ? astT1 : (tap == 2 ? astT2 : vec3(0.0));
      AstSurface astTap = astSurface(vAstPos + tapOffset * astStep, astPixel);
      if (tap == 0) astS = astTap;
      else if (tap == 1) astHx = astTap.height;
      else astHy = astTap.height;
    }

    vec2 astSlope = vec2(astHx - astS.height, astHy - astS.height) / (astStep * uDetailScale * 1.6);
    vec3 astGradient = astSlope.x * astT1 + astSlope.y * astT2;

    vec3 astP = vAstPos * uDetailScale * 1.6 + uNoiseOffset;
    float astPn = astPixel * uDetailScale * 1.6;
    float astMottle = astFbm(astP * 0.6 + 40.0, astPn * 0.6) * 0.6 + astNoise(astP * 0.2 + 9.0) * 0.4;
    float astCavity = clamp(astS.height * 5.0, -0.5, 0.3);
    float astAlbedo = 0.2 * (1.0 + astCavity * 1.3);
    astAlbedo *= 1.0 + uMottling * 0.55 * astMottle;
    astAlbedo *= 1.0 + 0.35 * astS.patchMask;
    astAlbedo *= 1.0 - 0.6 * astS.crack;
    astAlbedo *= 1.0 + 0.5 * astS.rim;
    float astFleck = smoothstep(0.76, 0.86, astNoise(astP * 31.0 + 3.0)) * (1.0 - smoothstep(0.1, 0.25, astPn * 31.0));
    astAlbedo += uFlecks * 0.45 * astFleck;

    gl_FragColor = vec4(astGradient, astAlbedo);
  }
`

export function createBakeMaterial(uniforms: AsteroidBakeUniforms) {
  return new ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, IUniform>,
    vertexShader: bakeVertexShader,
    fragmentShader: bakeFragmentShader,
    side: DoubleSide,
    toneMapped: false,
  })
}

const runtimeUniformsGlsl = /* glsl */ `
  uniform samplerCube uBaked;
  uniform vec3 uStarCentre;
  uniform float uBump;
  uniform vec3 uTint;
  uniform vec3 uPaletteBase;
  uniform vec3 uPaletteAccent;
  uniform vec3 uPaletteFresh;
  uniform float uPaletteAlbedo;
  uniform float uEnhancement;
  uniform float uWeathering;
  uniform float uHueVariation;
  uniform float uHueScale;
  uniform vec3 uHueOffset;
  uniform float uBrightness;
  uniform float uContrast;
  uniform float uExposure;
  uniform float uGravel;
  uniform float uGravelCover;
  uniform float uGravelSize;
  uniform float uGravelSettling;
  uniform mat3 normalMatrix;
  varying vec3 vAstPos;
  varying vec3 vAstNormal;
  varying float vAstCraterBowl;

  ${surfaceNoiseGlsl}
  ${surfacePebblesGlsl}
`

// The baked cube map is indexed by direction from the body's star centre; every ray from that
// point crosses the surface once, so the direction identifies the surface point.
// Colour: regional accent patches (low-frequency noise) replace the old-surface base, then fresh
// material shows on steep baked slopes and crater rims, and the enhancement slider scales the
// whole palette's departure from neutral grey.
const runtimeAlbedoGlsl = /* glsl */ `
  vec4 astBaked = texture(uBaked, normalize(vAstPos - uStarCentre));
  float astAlbedo = 0.2 * pow(max(astBaked.a / 0.2, 0.0001), uContrast);

  vec3 astHueP = vAstPos * uHueScale * 0.9 + uHueOffset;
  float astRegion = astNoise(astHueP) * 0.65 + astNoise(astHueP * 2.3 + 7.0) * 0.35;
  float astPatch = smoothstep(0.05, 0.5, astRegion) * min(uHueVariation, 1.0);
  float astFresh = smoothstep(0.5, 2.0, length(astBaked.rgb)) * min(uWeathering, 1.0);

  vec3 astColor = mix(uPaletteBase, uPaletteAccent, astPatch);
  astColor = mix(astColor, uPaletteFresh, astFresh);
  // Past 1 the controls overdrive: patches push beyond the accent, fresh material brightens.
  astColor += (uPaletteAccent - uPaletteBase) * astPatch * max(uHueVariation - 1.0, 0.0);
  astColor += (uPaletteFresh - uPaletteBase) * astFresh * max(uWeathering - 1.0, 0.0);
  astColor = max(astColor, vec3(0.0));
  astAlbedo *= 1.0 + 0.3 * astFresh * uWeathering;

  // Gravel: patchy granules shaded per pixel. Each octave fades out as its pebbles shrink toward
  // the pixel footprint, so distant or small-scale gravel dissolves instead of shimmering.
  vec3 astGravelSlope = vec3(0.0);
  if (uGravel > 0.001 && uGravelCover > 0.0) {
    float astFootprint = length(fwidth(vAstPos));
    float astFreqA = 48.0 / uGravelSize;
    float astFreqB = astFreqA * 2.3;
    float astFadeA = 1.0 - smoothstep(0.3, 0.7, astFootprint * astFreqA);
    float astFadeB = 1.0 - smoothstep(0.3, 0.7, astFootprint * astFreqB);
    float astPatchNoise = astNoise(vAstPos * 1.4 + uHueOffset * 0.7) * 0.6 + astNoise(vAstPos * 3.3 + 12.0) * 0.4;
    float astFlatness = smoothstep(0.78, 0.98, dot(normalize(vAstNormal), normalize(vAstPos - uStarCentre)));
    float astThreshold = 1.0 - uGravelCover - (0.35 * astFlatness + 0.45 * vAstCraterBowl) * uGravelSettling;
    float astSlopeRetention = pow(0.05 + 0.95 * astFlatness, max(1.0, uGravelSettling));
    float astRetention = mix(1.0, astSlopeRetention, min(uGravelSettling, 1.0));
    float astGravelMask = smoothstep(astThreshold - 0.14, astThreshold + 0.14, astPatchNoise * 0.5 + 0.5) * uGravel * astRetention;

    vec3 astSlopeA;
    vec3 astSlopeB;
    float astToneA;
    float astToneB;
    float astHeightA = astPebbles(vAstPos * astFreqA + uHueOffset, 101.0, astSlopeA, astToneA);
    float astHeightB = astPebbles(vAstPos * astFreqB + uHueOffset * 1.7, 131.0, astSlopeB, astToneB);
    astGravelSlope = (astSlopeA * astFadeA + astSlopeB * astFadeB * 0.6) * min(astGravelMask, 1.5);
    vec3 astRadial = normalize(vAstNormal);
    astGravelSlope -= astRadial * dot(astGravelSlope, astRadial);

    float astStoneA = smoothstep(0.0, 0.035, astHeightA) * astFadeA;
    float astStoneB = smoothstep(0.0, 0.035, astHeightB) * astFadeB;
    float astStoneTone = (astToneA - 0.25) * astStoneA + (astToneB - 0.25) * astStoneB * 0.6;
    astAlbedo *= 1.0 + astGravelMask * 0.6 * astStoneTone;
  }

  vec3 astRatio = astColor / max(dot(astColor, vec3(0.2126, 0.7152, 0.0722)), 0.0001);
  astRatio = max(mix(vec3(1.0), astRatio, uEnhancement), vec3(0.0));
  vec3 astTint = uTint / max(dot(uTint, vec3(0.333)), 0.0001);
  diffuseColor.rgb = astRatio * astTint * astAlbedo * uPaletteAlbedo * uBrightness * 1.4;
`

const runtimeBumpGlsl = /* glsl */ `
  normal = normalize(normalMatrix * normalize(normalize(vAstNormal) - (astBaked.rgb + astGravelSlope) * uBump));
`

export function configureAsteroidShader(
  shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0],
  uniforms: AsteroidRuntimeUniforms
) {
  Object.assign(shader.uniforms, uniforms)

  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nattribute float astCraterBowl;\nvarying float vAstCraterBowl;\nvarying vec3 vAstPos;\nvarying vec3 vAstNormal;'
    )
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvAstPos = position;\nvAstNormal = normal;\nvAstCraterBowl = astCraterBowl;'
    )

  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${runtimeUniformsGlsl}`)
    .replace('#include <map_fragment>', runtimeAlbedoGlsl)
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>\n${runtimeBumpGlsl}`
    )
    .replace(
      '#include <tonemapping_fragment>',
      'gl_FragColor.rgb = vec3(1.0) - exp(-gl_FragColor.rgb * uExposure);'
    )
}
