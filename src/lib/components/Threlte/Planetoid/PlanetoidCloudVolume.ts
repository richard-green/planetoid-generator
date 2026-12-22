// Experimental volumetric clouds: a raymarched shell around the planet, driven by the baked cloud
// weather map (cover, thickness, lumpiness) and coloured by the baked cloud colour map.
//
// The shell lives in the cloud mesh's local space, where 1 is the cloud layer's mean radius, so
// the mesh's scale and its spin carry the volume with them.
import {
  Color,
  FrontSide,
  Matrix4,
  NormalBlending,
  ShaderMaterial,
  Uniform,
  Vector3,
  type AmbientLight,
  type Camera,
  type DirectionalLight,
  type Mesh,
  type Scene,
  type Texture,
} from 'three'
import type { Palette } from '../../../types/palette'
import {
  atmospherePaletteGlsl,
  atmospherePaletteUniformValues,
  MAX_ATMOSPHERE_PALETTE_SIZE,
} from '../Atmosphere/atmospherePalette'

// Loop ceilings. The effort sets how much of each the shader uses.
const MAX_VIEW_STEPS = 192
const MAX_LIGHT_STEPS = 12
const MAX_DETAIL_OCTAVES = 4

export type CloudVolumeQuality = {
  viewSteps: number
  lightSteps: number
  detailOctaves: number
}

/**
 * Sample counts for an effort level: 1 is a real-time preview, 4 a slow, clean export. View steps
 * grow linearly, light steps and detail octaves more slowly, since they matter less.
 */
export function cloudVolumeQuality(effort: number): CloudVolumeQuality {
  const e = Math.min(4, Math.max(0.25, Number.isFinite(effort) ? effort : 1))
  return {
    viewSteps: Math.round(Math.min(MAX_VIEW_STEPS, Math.max(8, 36 * e))),
    lightSteps: Math.round(Math.min(MAX_LIGHT_STEPS, Math.max(2, 4 * Math.sqrt(e)))),
    detailOctaves: Math.min(MAX_DETAIL_OCTAVES, Math.max(1, Math.round(1 + e))),
  }
}

/**
 * Texture coordinates of a direction on a three.js SphereGeometry, which the cloud maps were drawn
 * onto before the volume existed. Matching them keeps the volume's clouds where the flat shell
 * put them. Mirrored by cloudShellUv in the shader.
 */
export function cloudShellUv(direction: Vector3): [number, number] {
  const u = Math.atan2(direction.z, -direction.x) / (2 * Math.PI)
  const v = 1 - Math.acos(Math.min(1, Math.max(-1, direction.y))) / Math.PI
  return [u - Math.floor(u), v]
}

const vertexShader = /* glsl */ `
  uniform float uTop;
  varying vec3 vShellPosition;

  void main() {
    vec3 shellPosition = position * uTop;
    vShellPosition = shellPosition;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(shellPosition, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  precision highp float;

  #define MAX_VIEW_STEPS ${MAX_VIEW_STEPS}
  #define MAX_LIGHT_STEPS ${MAX_LIGHT_STEPS}
  #define MAX_DETAIL_OCTAVES ${MAX_DETAIL_OCTAVES}
  #define PI 3.141592653589793
  #define TAU 6.283185307179586

  uniform sampler2D uCloudData;
  uniform sampler2D uCloudColor;
  // Always 1; see uOne in the texture shaders: it keeps ANGLE from unrolling the loops.
  uniform int uOne;
  uniform vec3 uCameraLocal;
  uniform vec3 uSunLocal;
  uniform vec3 uSunColor;
  uniform vec3 uAmbientColor;
  uniform float uBase;
  uniform float uTop;
  uniform float uPlanetRadius;
  uniform float uExtinction;
  uniform float uDetailStrength;
  uniform float uDetailScale;
  uniform int uViewSteps;
  uniform int uLightSteps;
  uniform int uDetailOctaves;
  // The atmosphere's palette, which tints the sunlight reaching the clouds near the terminator.
  uniform vec3 uAtmospherePalette[${MAX_ATMOSPHERE_PALETTE_SIZE}];
  uniform float uAtmospherePalettePositions[${MAX_ATMOSPHERE_PALETTE_SIZE}];
  uniform int uAtmospherePaletteSize;
  uniform float uAtmosphereWrap;
  uniform float uAtmosphereTint;

  varying vec3 vShellPosition;

  // Near and far distances along the ray to a sphere about the origin; y < 0 when it misses.
  vec2 sphereHits(vec3 origin, vec3 direction, float radius) {
    float b = dot(origin, direction);
    float c = dot(origin, origin) - radius * radius;
    float discriminant = b * b - c;
    if (discriminant < 0.0) return vec2(-1.0);
    float root = sqrt(discriminant);
    return vec2(-b - root, -b + root);
  }

  // Must match cloudShellUv in PlanetoidCloudVolume.ts.
  vec2 cloudShellUv(vec3 direction) {
    float u = atan(direction.z, -direction.x) / TAU;
    float v = 1.0 - acos(clamp(direction.y, -1.0, 1.0)) / PI;
    return vec2(fract(u), v);
  }

  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  float valueNoise(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = fract(p);
    vec3 w = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash13(cell), hash13(cell + vec3(1.0, 0.0, 0.0)), w.x),
        mix(hash13(cell + vec3(0.0, 1.0, 0.0)), hash13(cell + vec3(1.0, 1.0, 0.0)), w.x),
        w.y
      ),
      mix(
        mix(hash13(cell + vec3(0.0, 0.0, 1.0)), hash13(cell + vec3(1.0, 0.0, 1.0)), w.x),
        mix(hash13(cell + vec3(0.0, 1.0, 1.0)), hash13(cell + vec3(1.0, 1.0, 1.0)), w.x),
        w.y
      ),
      w.z
    );
  }

  // Billowy detail in [0, 1]: inverted, so the cells read as rounded puffs.
  float detailNoise(vec3 p) {
    float sum = 0.0;
    float amplitude = 0.5;
    float total = 0.0;
    for (int i = 0; i < MAX_DETAIL_OCTAVES * uOne; i++) {
      if (i >= uDetailOctaves) break;
      sum += (1.0 - abs(valueNoise(p) * 2.0 - 1.0)) * amplitude;
      total += amplitude;
      amplitude *= 0.5;
      p = p * 2.03 + vec3(17.1, 5.3, 11.7);
    }
    return total > 0.0 ? sum / total : 0.0;
  }

  // Density in [0, 1] at a point in the shell. The weather map gives each column its cover and
  // how high it rises; detail noise then erodes the thin margins and leaves the cores whole.
  float cloudDensity(vec3 p, bool withDetail, out vec2 uv) {
    float radius = length(p);
    float height = (radius - uBase) / (uTop - uBase);
    uv = vec2(0.0);
    if (height <= 0.0 || height >= 1.0) return 0.0;
    vec3 direction = p / radius;
    uv = cloudShellUv(direction);
    vec4 weather = textureLod(uCloudData, uv, 0.0);
    float cover = weather.a;
    if (cover < 0.004) return 0.0;

    // Thick decks tower; lumpy ones rise higher at their puffs and sink between them.
    float top = mix(0.3, 1.0, weather.g) * mix(0.8, 1.15, weather.b);
    float profile = smoothstep(0.0, 0.15, height) * (1.0 - smoothstep(top * 0.45, top, height));
    float density = cover * profile;
    if (density <= 0.0) return 0.0;

    if (withDetail) {
      float erosion = detailNoise(p * uDetailScale) * uDetailStrength;
      // Remap rather than subtract, so dense cores keep their density.
      density = clamp((density - erosion * (1.0 - density)) / max(1.0 - erosion * 0.5, 1e-3), 0.0, 1.0);
    }
    return density;
  }

  ${atmospherePaletteGlsl}

  // Sunlight reaching the clouds takes the atmosphere's colour where the sun is low: the colour
  // the atmosphere shows at that sun height, as a hue (brightness is left to the night fade),
  // fading back to white once the palette leaves its terminator end, so high sun stays white.
  vec3 atmosphereSunTint(float sunHeight) {
    if (uAtmosphereTint <= 0.0) return vec3(1.0);
    float amount = atmospherePaletteAmount(sunHeight, uAtmosphereWrap);
    vec3 sky = atmospherePaletteColor(
      amount,
      uAtmospherePaletteSize,
      uAtmospherePalette,
      uAtmospherePalettePositions
    );
    // The atmosphere writes its palette straight to the screen; the clouds light in linear space.
    sky = pow(max(sky, vec3(0.0)), vec3(2.2));
    vec3 hue = sky / max(max(sky.r, sky.g), max(sky.b, 1e-4));
    float lowSun = 1.0 - smoothstep(0.0, 0.45, amount);
    return mix(vec3(1.0), hue, lowSun * uAtmosphereTint);
  }

  float henyeyGreenstein(float cosAngle, float g) {
    float g2 = g * g;
    return (1.0 - g2) / (4.0 * PI * pow(max(1.0 + g2 - 2.0 * g * cosAngle, 1e-4), 1.5));
  }

  // How much sun reaches a point: night falls where it falls on the ground beneath, and the cloud
  // between the point and the sun dims the rest.
  float sunTransmittance(vec3 p) {
    // The layer floats far higher above the ground than real cloud, so treating the planet as
    // the occluder would leave a wide band of cloud lit over dark ground past the terminator.
    // Instead use the ground's own terminator window (fadeNightSideLight in PlanetoidShaders),
    // a touch wider on the night side so the tallest tops catch the last light.
    float sunHeight = dot(normalize(p), uSunLocal);
    float daylight = smoothstep(-0.05, 0.06, sunHeight);
    if (daylight <= 0.0) return 0.0;

    // March out through the top of the layer. Near the terminator the light crosses it at a low
    // angle, through far more cloud than overhead light does, which is what darkens it there.
    float exitDistance = sphereHits(p, uSunLocal, uTop).y;
    float span = clamp(exitDistance, 0.0, (uTop - uBase) * 8.0);
    float opticalDepth = 0.0;
    vec2 unusedUv;
    float previous = 0.0;
    for (int i = 0; i < MAX_LIGHT_STEPS * uOne; i++) {
      if (i >= uLightSteps) break;
      // Steps widen with distance: the cloud close to the point shapes its shading most.
      float next = span * pow((float(i) + 1.0) / float(uLightSteps), 2.0);
      float stepLength = next - previous;
      vec3 samplePoint = p + uSunLocal * (previous + stepLength * 0.5);
      opticalDepth += cloudDensity(samplePoint, false, unusedUv) * stepLength;
      previous = next;
    }
    return daylight * exp(-opticalDepth * uExtinction);
  }

  void main() {
    vec3 origin = uCameraLocal;
    vec3 direction = normalize(vShellPosition - origin);

    vec2 outer = sphereHits(origin, direction, uTop);
    if (outer.y <= 0.0) discard;
    float start = max(outer.x, 0.0);
    float end = outer.y;

    // Stop at the planet; skip the empty gap under the cloud base on rays that dip into it.
    vec2 planet = sphereHits(origin, direction, uPlanetRadius);
    bool hitsPlanet = planet.y > 0.0;
    if (hitsPlanet) end = min(end, max(planet.x, start));
    vec2 base = sphereHits(origin, direction, uBase);
    bool dipsBelowBase = base.y > 0.0 && base.x > start;
    float firstEnd = dipsBelowBase ? min(base.x, end) : end;
    float secondStart = dipsBelowBase && !hitsPlanet ? base.y : end;
    float pathLength = (firstEnd - start) + max(end - secondStart, 0.0);
    if (pathLength <= 0.0) discard;

    float stepLength = pathLength / float(uViewSteps);
    // Interleaved gradient noise jitters each pixel's first sample, trading banding for grain.
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

    float cosSun = dot(direction, uSunLocal);
    // Forward-scattering silver lining over a softer back-scattered body; averages to 1.
    float phase = mix(henyeyGreenstein(cosSun, -0.2), henyeyGreenstein(cosSun, 0.65), 0.35) * 4.0 * PI;

    vec3 radiance = vec3(0.0);
    float transmittance = 1.0;
    for (int i = 0; i < MAX_VIEW_STEPS * uOne; i++) {
      if (i >= uViewSteps) break;
      float distanceAlong = (float(i) + jitter) * stepLength;
      float t = start + distanceAlong;
      if (t > firstEnd) t = secondStart + (t - firstEnd);
      vec3 p = origin + direction * t;

      vec2 uv;
      float density = cloudDensity(p, true, uv);
      if (density <= 0.0) continue;

      float extinction = density * uExtinction;
      float sampleOpacity = 1.0 - exp(-extinction * stepLength);
      vec3 albedo = textureLod(uCloudColor, uv, 0.0).rgb;

      float sun = sunTransmittance(p);
      // Powder: thin cloud facing the sun is darker than Beer's law alone gives.
      float powder = 1.0 - exp(-extinction * 0.6);
      float heightShade = mix(0.65, 1.0, clamp((length(p) - uBase) / (uTop - uBase), 0.0, 1.0));
      vec3 sunTint = atmosphereSunTint(dot(p / length(p), uSunLocal));
      vec3 lit = uSunColor * sunTint * sun * phase * mix(0.6, 1.0, powder) + uAmbientColor * heightShade;

      radiance += transmittance * sampleOpacity * albedo * lit;
      transmittance *= 1.0 - sampleOpacity;
      if (transmittance < 0.01) break;
    }

    float alpha = 1.0 - transmittance;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(radiance / alpha, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export type CloudVolumeShape = {
  /** Mean radius of the cloud layer in world units: the mesh's scale. */
  cloudRadius: number
  /** Planet radius in world units, where rays stop and the planet's shadow begins. */
  planetRadius: number
  /** Thickness of the layer, as a fraction of the cloud radius. */
  depth: number
  /** Optical depth of a thick, fully covered column. */
  density: number
  /** Cloud frequency setting, which scales the detail noise with the clouds. */
  frequency: number
}

/** Radius of the volume's outer shell, in the cloud mesh's local units. */
export function cloudVolumeTop(depth: number) {
  return 1 + Math.max(0, depth) * 0.65
}

function cloudVolumeBase(depth: number, planetLocalRadius: number) {
  return Math.max(1 - Math.max(0, depth) * 0.35, planetLocalRadius + 0.004)
}

export function createCloudVolumeMaterial() {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: FrontSide,
    blending: NormalBlending,
    toneMapped: true,
    uniforms: {
      uCloudData: new Uniform<Texture | null>(null),
      uCloudColor: new Uniform<Texture | null>(null),
      uOne: new Uniform(1),
      uCameraLocal: new Uniform(new Vector3(0, 0, 10)),
      uSunLocal: new Uniform(new Vector3(0, 0, 1)),
      uSunColor: new Uniform(new Color(1, 1, 1)),
      uAmbientColor: new Uniform(new Color(0, 0, 0)),
      uBase: new Uniform(0.97),
      uTop: new Uniform(1.05),
      uPlanetRadius: new Uniform(0.9),
      uExtinction: new Uniform(100),
      uDetailStrength: new Uniform(0.55),
      uDetailScale: new Uniform(40),
      uViewSteps: new Uniform(36),
      uLightSteps: new Uniform(4),
      uDetailOctaves: new Uniform(2),
      uAtmospherePalette: new Uniform(
        Array.from({ length: MAX_ATMOSPHERE_PALETTE_SIZE }, () => new Vector3(1, 1, 1))
      ),
      uAtmospherePalettePositions: new Uniform(
        Array.from({ length: MAX_ATMOSPHERE_PALETTE_SIZE }, () => 1)
      ),
      uAtmospherePaletteSize: new Uniform(2),
      uAtmosphereWrap: new Uniform(0.3),
      uAtmosphereTint: new Uniform(0),
    },
  })
}

export function setCloudVolumeShape(material: ShaderMaterial, shape: CloudVolumeShape) {
  const u = material.uniforms
  const cloudRadius = Math.max(shape.cloudRadius, 1e-3)
  const planetLocal = Math.min(shape.planetRadius / cloudRadius, 0.995)
  const top = cloudVolumeTop(shape.depth)
  const base = cloudVolumeBase(shape.depth, planetLocal)
  u.uTop.value = top
  u.uBase.value = base
  u.uPlanetRadius.value = planetLocal
  // Extinction per local unit, so a thick column's optical depth is set by the density alone,
  // however deep the layer. The density profile averages about half over a column.
  u.uExtinction.value = (Math.max(0, shape.density) * 6) / ((top - base) * 0.5)
  u.uDetailScale.value = 45 * Math.max(0.05, shape.frequency)
}

export type CloudVolumeAtmosphere = {
  palette: Palette
  terminatorWrap: number
  /** 0 leaves the sunlight white; 1 takes the atmosphere's full hue at the terminator. */
  tint: number
}

export function setCloudVolumeAtmosphere(
  material: ShaderMaterial,
  atmosphere: CloudVolumeAtmosphere | undefined
) {
  const u = material.uniforms
  u.uAtmosphereTint.value = atmosphere ? Math.min(1, Math.max(0, atmosphere.tint)) : 0
  if (!atmosphere) return
  const values = atmospherePaletteUniformValues(atmosphere.palette)
  u.uAtmospherePalette.value = values.colors
  u.uAtmospherePalettePositions.value = values.positions
  u.uAtmospherePaletteSize.value = values.size
  u.uAtmosphereWrap.value = atmosphere.terminatorWrap
}

export function setCloudVolumeQuality(material: ShaderMaterial, quality: CloudVolumeQuality) {
  material.uniforms.uViewSteps.value = quality.viewSteps
  material.uniforms.uLightSteps.value = quality.lightSteps
  material.uniforms.uDetailOctaves.value = quality.detailOctaves
}

const inverseWorld = new Matrix4()
const lightWorld = new Vector3()
const targetWorld = new Vector3()

/**
 * Updates the camera and lighting uniforms for this frame, in the mesh's local space. Uses the
 * scene's first directional light as the sun and sums its ambient lights. Matches three's
 * standard material, whose lambert term is albedo / PI times the light's intensity.
 */
export function updateCloudVolumeFrame(
  material: ShaderMaterial,
  mesh: Mesh,
  scene: Scene,
  camera: Camera
) {
  const u = material.uniforms
  inverseWorld.copy(mesh.matrixWorld).invert()
  ;(u.uCameraLocal.value as Vector3)
    .setFromMatrixPosition(camera.matrixWorld)
    .applyMatrix4(inverseWorld)

  const sun = scene.getObjectsByProperty('isDirectionalLight', true)[0] as
    DirectionalLight | undefined
  const sunColor = u.uSunColor.value as Color
  if (sun) {
    lightWorld.setFromMatrixPosition(sun.matrixWorld)
    targetWorld.setFromMatrixPosition(sun.target.matrixWorld)
    ;(u.uSunLocal.value as Vector3)
      .subVectors(lightWorld, targetWorld)
      .transformDirection(inverseWorld)
    sunColor.copy(sun.color).multiplyScalar(sun.intensity / Math.PI)
  } else {
    sunColor.setRGB(0, 0, 0)
  }

  const ambient = u.uAmbientColor.value as Color
  ambient.setRGB(0, 0, 0)
  for (const light of scene.getObjectsByProperty('isAmbientLight', true) as AmbientLight[]) {
    ambient.r += (light.color.r * light.intensity) / Math.PI
    ambient.g += (light.color.g * light.intensity) / Math.PI
    ambient.b += (light.color.b * light.intensity) / Math.PI
  }
}
