import {
  surfaceFieldFunctionsGlsl,
  surfaceNoiseGlsl,
  surfacePebblesGlsl,
} from '../SurfaceDetail/SurfaceDetailGlsl'

/** Array order of the weights and sizes; must match PlanetoidSettings.SurfaceDetailLayerNames. */
export const surfaceDetailUniformsGlsl = /* glsl */ `
  uniform int uEnableSurfaceDetail;
  uniform float uSurfaceDetailWeights[10];
  uniform float uSurfaceDetailSizes[10];
  uniform float uSurfaceDetailScale;
  uniform float uSurfaceDetailStrength;
  uniform float uSurfaceDetailAlbedo;
  uniform float uSurfaceDetailStrata;
`

/**
 * Asteroid-style rocky detail as weighted, independent layers. Heights are in the same noise-space
 * units as the asteroid generator (convert with the detail scale); albedo is an additive
 * modifier. Each layer has its own size: it samples the shared domain divided by that size, and
 * its height is multiplied by it so a larger layer keeps the same slopes. Requires uSeed and uOne
 * from the planetoid program.
 */
export const surfaceDetailGlsl = /* glsl */ `
  // Opaque loop bounds keep ANGLE from unrolling the detail noise (see uOne).
  #define AST_ONE uOne
  ${surfaceNoiseGlsl}
  ${surfaceFieldFunctionsGlsl}
  ${surfacePebblesGlsl}

  float surfaceDetailSize(int index) {
    return clamp(uSurfaceDetailSizes[index], 0.25, 4.0);
  }

  // Seeded wind direction shared by the dune and sand-wisp layers so streaks run along the wind
  // and dune crests lie across it.
  vec3 surfaceWindAxis(float salt) {
    return normalize(
      astHash33(vec3(uSeed.x + salt, uSeed.y + salt * 0.37, uSeed.z + salt * 0.71)) * 2.0 - 1.0 + 1e-3
    );
  }

  // Irregular impact craters on a jittered 3D cell grid. The outline is stretched along a random
  // axis and warped by noise on direction, so it is never a clean circle. The profile follows the
  // planetoid's own craters: the ground rises gently to a low crest, then drops steeply into a
  // flat floor; older craters are shallower, with a softer, wider rim. 'rim' is the crest weight
  // and 'floorTone' the flat-floor weight, both for the (gentle) albedo response.
  float surfCraterField(vec3 q, float density, float salt, out float rim, out float floorTone) {
    vec3 base = floor(q - 0.5);
    float height = 0.0;
    rim = 0.0;
    floorTone = 0.0;
    for (int ix = 0; ix < 2 * AST_ONE; ix++) {
      for (int iy = 0; iy < 2 * AST_ONE; iy++) {
        for (int iz = 0; iz < 2 * AST_ONE; iz++) {
          vec3 cell = base + vec3(float(ix), float(iy), float(iz));
          vec3 hash = astHash33(cell + salt);
          if (hash.x > density) continue;
          vec3 shape = astHash33(cell + salt + 19.3);
          vec3 centre = cell + 0.5 + (hash.yzx - 0.5) * 0.45;
          float radius = 0.18 + 0.27 * hash.z * hash.z;

          vec3 offset = (q - centre) / radius;
          vec3 axis = normalize(astHash33(cell + salt + 7.7) * 2.0 - 1.0 + 1e-3);
          offset += axis * dot(offset, axis) * (shape.y - 0.5) * 0.4;
          float d = length(offset);
          if (d >= 1.8) continue;

          vec3 direction = offset / max(d, 1e-4);
          float ragged = astNoise(direction * 2.3 + cell * 3.7 + salt) * 0.14
            + astNoise(direction * 5.3 + cell * 1.9 + salt) * 0.06;
          float t = d * (1.0 - ragged);

          float age = shape.x;
          float rimPeak = mix(0.18, 0.08, age);
          float bowlDepth = mix(0.55, 0.32, age);
          float floorRadius = mix(0.55, 0.7, age);
          float inwardExponent = mix(2.9, 2.0, age);
          float exteriorWidth = mix(0.36, 0.26, age);

          float inward = pow(clamp((t - floorRadius) / (1.0 - floorRadius), 0.0, 1.0), inwardExponent);
          float outward = pow(1.0 - clamp((t - 1.0) / exteriorWidth, 0.0, 1.0), 1.8);
          float profile = mix(rimPeak * inward - bowlDepth * (1.0 - inward), rimPeak * outward, step(1.0, t));

          float floorMask = 1.0 - smoothstep(floorRadius - 0.08, floorRadius, t);
          profile += astNoise(offset * 3.1 + salt) * 0.025 * floorMask;

          height += profile * radius;
          float crest = (t - 1.0) / 0.14;
          rim = max(rim, exp(-crest * crest));
          floorTone = max(floorTone, 1.0 - smoothstep(floorRadius - 0.12, floorRadius + 0.1, t));
        }
      }
    }
    return height;
  }

  // Returns x = height (noise-space units), y = albedo modifier (about -0.8 .. 0.8).
  // pix is the footprint of one texel on the unit sphere; finer octaves fade out below it.
  vec2 surfaceDetailSample(vec3 spherePos, float pix) {
#ifndef FEATURE_DETAIL
    return vec2(0.0);
#else
    float wRugged = clamp(uSurfaceDetailWeights[0], 0.0, 1.0);
    float wStrata = clamp(uSurfaceDetailWeights[1], 0.0, 1.0);
    float wCracks = clamp(uSurfaceDetailWeights[2], 0.0, 1.0);
    float wCraterlets = clamp(uSurfaceDetailWeights[3], 0.0, 1.0);
    float wBoulders = clamp(uSurfaceDetailWeights[4], 0.0, 1.0);
    float wGravel = clamp(uSurfaceDetailWeights[5], 0.0, 1.0);
    float wFlecks = clamp(uSurfaceDetailWeights[6], 0.0, 1.0);
    float wMottling = clamp(uSurfaceDetailWeights[7], 0.0, 1.0);
    float wDunes = clamp(uSurfaceDetailWeights[8], 0.0, 1.0);
    float wWisps = clamp(uSurfaceDetailWeights[9], 0.0, 1.0);
    if (
      wRugged + wStrata + wCracks + wCraterlets + wBoulders + wGravel + wFlecks + wMottling +
        wDunes + wWisps < 0.001
    ) {
      return vec2(0.0);
    }

    float scale = max(uSurfaceDetailScale, 0.05) * 1.6;
    vec3 p = spherePos * scale + uSeed * 0.37 + vec3(5.3, 11.7, 2.9);
    float pn = pix * scale;

    float patchMask = smoothstep(0.35, 0.75, astNoise(p * 0.45 + 55.0));
    float height = 0.0;
    float craterHeight = 0.0;
    float albedo = 0.0;

    // Warped rugged terrain with rounded creases, mottled and regionally lighter/darker.
    if (wRugged > 0.001) {
      float size = surfaceDetailSize(0);
      vec3 q = p / size;
      float qn = pn / size;
      vec3 warp = vec3(astNoise(q * 0.7 + 3.1), astNoise(q * 0.7 + 7.7), astNoise(q * 0.7 + 1.3)) * 0.55;
      float rugged = astFbm(q * 1.3 + warp, qn * 1.3);
      float ridges = astRidged(q * 1.8 + warp, qn * 1.8);
      float mottle = astFbm(q * 0.6 + 40.0, qn * 0.6) * 0.6 + astNoise(q * 0.2 + 9.0) * 0.4;
      height += (rugged * 0.11 + (ridges - 0.35) * 0.16) * size * wRugged;
      albedo += (0.3 * mottle + 0.2 * patchMask) * wRugged;
    }

    // Sedimentary beds. The bedding plane is folded by broad and local undulation so the beds
    // meander instead of running as parallel stripes. Each bed has a smoothly varying resistance
    // (hard cap-rock ledges versus recessed soft layers) and tone, thin laminae ride on top, and
    // regolith patches mute the whole effect so strata read as outcrops rather than a global pattern.
    if (wStrata > 0.001) {
      float size = surfaceDetailSize(1);
      vec3 q = p / size;
      float qn = pn / size;
      vec3 axis = normalize(astHash33(vec3(uSeed.x + 3.1, uSeed.y + 7.7, uSeed.z + 1.3)) * 2.0 - 1.0 + 1e-3);
      float bedFrequency = uSurfaceDetailStrata * 0.75 / size;
      float fold = astNoise(q * 0.35 + 21.0) * 0.9
        + astNoise(q * 0.9 + 5.0) * 0.35
        + astFbm(q * 1.7 + 13.0, qn * 1.7) * 0.15;
      float bed = dot(spherePos, axis) * bedFrequency + fold;
      float bedId = floor(bed);
      float bedFract = bed - bedId;

      float hardness = mix(
        astHash31(vec3(bedId, 3.7, 9.1)),
        astHash31(vec3(bedId + 1.0, 3.7, 9.1)),
        smoothstep(0.0, 1.0, bedFract)
      );
      float tone = mix(
        astHash31(vec3(bedId, 8.3, 1.9)),
        astHash31(vec3(bedId + 1.0, 8.3, 1.9)),
        smoothstep(0.25, 0.75, bedFract)
      ) * 2.0 - 1.0;

      // Smooth square wave: a ledge face and cap per bed, scaled by the bed's resistance.
      float ledge = smoothstep(0.3, 0.7, 0.5 + 0.5 * cos(TAU * bed));
      float laminaeFade = 1.0 - smoothstep(0.15, 0.4, pix * bedFrequency * 5.0);
      float laminae = sin(TAU * (bed * 5.0 + astNoise(q * 1.7 + 3.0) * 0.6)) * laminaeFade;
      float exposure = mix(0.3, 1.0, smoothstep(-0.2, 0.5, astNoise(q * 0.6 + 31.0)));

      height += ((ledge * (0.35 + 0.65 * hardness) - 0.4) * 0.07 + laminae * 0.008) * size * exposure * wStrata;
      albedo += (tone * 0.28 + laminae * 0.05 + astNoise(q * 4.0 + 11.0) * 0.1 - (1.0 - ledge) * 0.08)
        * exposure * wStrata;
    }

    // Regionally gated cracks that taper and vary in width instead of running as constant traces.
    if (wCracks > 0.001) {
      float size = surfaceDetailSize(2);
      vec3 q = p / size;
      float qn = pn / size;
      float crackGate = smoothstep(0.0, 0.5, astNoise(q * 0.7 + 17.0));
      float crackVary = 0.3 + 0.7 * (astNoise(q * 2.7 + 4.0) * 0.5 + 0.5);
      float crackField = astFbm(q * 0.55 + 11.0, qn * 0.55) * 0.9 + astNoise(q * 1.9 + 4.0) * 0.12;
      float crackWidth = max(0.035 + 0.05 * crackVary, qn * 1.2);
      float crack = 1.0 - smoothstep(0.0, crackWidth, abs(crackField));
      crack *= crack * crackGate * crackVary * wCracks;
      height -= crack * 0.1 * size;
      albedo -= crack * 0.6;
    }

    // Multi-scale micro-craters with irregular outlines. Their relief is kept apart from the shared
    // cavity shading so the crater colour response can be gentler than the other layers'.
    if (wCraterlets > 0.001) {
      float size = surfaceDetailSize(3);
      vec3 q = p / size;
      float qn = pn / size;
      vec4 frequencies = vec4(1.0, 2.3, 5.1, 11.0);
      vec4 densities = vec4(0.30, 0.45, 0.55, 0.65);
      vec4 salts = vec4(5.0, 17.0, 29.0, 43.0);
      float craters = 0.0;
      float rim = 0.0;
      float floorTone = 0.0;
      // Looped so the program holds one copy of the crater field instead of four.
      for (int octave = 0; octave < 4 * AST_ONE; octave++) {
        float frequency = frequencies[octave];
        float fade = 1.0 - smoothstep(0.15, 0.4, qn * frequency);
        float octaveRim;
        float octaveFloor;
        craters += surfCraterField(q * frequency, densities[octave] * wCraterlets, salts[octave],
          octaveRim, octaveFloor) / frequency * fade;
        rim = max(rim, octaveRim * fade);
        floorTone = max(floorTone, octaveFloor * fade);
      }
      rim *= wCraterlets;
      floorTone *= wCraterlets;
      craterHeight += craters * 0.9 * size;
      albedo += 0.18 * rim - 0.07 * floorTone;
    }

    // Boulder domes at three scales. Bowl-shaped features belong to the Craterlets layer.
    if (wBoulders > 0.001) {
      float size = surfaceDetailSize(4);
      vec3 q = p / size;
      float qn = pn / size;
      vec3 frequencies = vec3(3.4, 7.7, 9.3);
      vec3 densities = vec3(0.5, 0.5, 0.4);
      vec3 salts = vec3(61.0, 73.0, 89.0);
      vec3 gains = vec3(1.0, 1.0, 0.8);
      float boulders = 0.0;
      for (int octave = 0; octave < 3 * AST_ONE; octave++) {
        float frequency = frequencies[octave];
        float fade = 1.0 - smoothstep(0.15, 0.4, qn * frequency);
        float unusedRim;
        boulders += astCellField(q * frequency, densities[octave] * wBoulders, salts[octave], 0.0,
          unusedRim) / frequency * fade * gains[octave];
      }
      height += boulders * 1.2 * size;
    }

    // Patchy gravel: faceted pebbles at two sizes. Each octave fades as it nears the texel size.
    if (wGravel > 0.001) {
      float size = surfaceDetailSize(5);
      float freqA = 14.0 * max(uSurfaceDetailScale, 0.05) / size;
      float freqB = freqA * 2.3;
      float fadeA = 1.0 - smoothstep(0.3, 0.7, pix * freqA);
      float fadeB = 1.0 - smoothstep(0.3, 0.7, pix * freqB);
      float patchNoise = astNoise(p * 0.9) * 0.6 + astNoise(p * 2.1 + 12.0) * 0.4;
      float threshold = 1.0 - mix(0.15, 0.7, wGravel);
      float mask = smoothstep(threshold - 0.14, threshold + 0.14, patchNoise * 0.5 + 0.5);
      vec3 slopeA;
      vec3 slopeB;
      float toneA;
      float toneB;
      float heightA = astPebbles(spherePos * freqA + uSeed * 0.21, 101.0, slopeA, toneA);
      float heightB = astPebbles(spherePos * freqB + uSeed * 0.37, 131.0, slopeB, toneB);
      float stoneA = smoothstep(0.0, 0.035, heightA) * fadeA;
      float stoneB = smoothstep(0.0, 0.035, heightB) * fadeB;
      // Pebble heights are in cell units; convert to the noise-space units used above.
      height += (heightA * fadeA / freqA + heightB * fadeB * 0.6 / freqB) * scale * mask;
      albedo += mask * 0.6 * ((toneA - 0.25) * stoneA + (toneB - 0.25) * stoneB * 0.6);
    }

    // Dune fields: crescentic crests with a gentle windward slope and a steep lee face. Two seeded
    // wind axes are blended by region, the crest lines meander with noise, and every crest has its
    // own height. Sand sheets (sandMask) hold the dunes and leave exposed rock between them.
    if (wDunes > 0.001) {
      float size = surfaceDetailSize(8);
      vec3 q = p / size;
      float qn = pn / size;
      vec3 axisA = surfaceWindAxis(13.7);
      vec3 axisB = surfaceWindAxis(29.1);
      float region = smoothstep(-0.2, 0.2, astNoise(q * 0.4 + 61.0));
      float sandMask = smoothstep(-0.6, 0.0, astNoise(q * 0.55 + 83.0) + 0.25 * astNoise(q * 1.3 + 5.0));

      vec3 warp = vec3(astNoise(q * 1.1 + 3.3), astNoise(q * 1.1 + 9.1), astNoise(q * 1.1 + 1.7));
      float meander = astNoise(q * 0.9 + 17.0) * 0.9 + astFbm(q * 0.8 + warp * 0.3, qn * 0.8) * 0.5
        + astNoise(q * 3.0 + 9.0) * 0.14;
      float frequency = 4.5 * max(uSurfaceDetailScale, 0.05) / size;
      float phaseA = dot(spherePos, axisA) * frequency + meander * 1.2;
      float phaseB = dot(spherePos, axisB) * frequency + meander * 1.2;
      float phase = mix(phaseA, phaseB, region);

      float crest = fract(phase);
      float duneProfile = pow(crest, 1.4) * (1.0 - smoothstep(0.74, 1.0, crest));
      float crestAmplitude = mix(0.55, 1.0, astHash31(vec3(floor(phase), 5.5, 1.1)))
        * (0.6 + 0.4 * astNoise(q * 2.6 + 40.0))
        * mix(0.12, 1.0, smoothstep(-0.25, 0.4, astNoise(q * 0.7 + 120.0)));
      float duneFade = 1.0 - smoothstep(0.2, 0.45, pix * frequency);
      float duneMask = wDunes * sandMask * duneFade;

      // A second, finer set of dunes rides on the big ones, drifting out of step with them.
      float finePhase = phase * 2.3 + astNoise(q * 4.0 + 31.0) * 0.6;
      float fineCrest = fract(finePhase);
      float fineProfile = pow(fineCrest, 1.4) * (1.0 - smoothstep(0.74, 1.0, fineCrest));
      float fineFade = 1.0 - smoothstep(0.2, 0.45, pix * frequency * 2.3);

      // Fine wind ripples ride on the dune surface along the same direction.
      float ripplePhase = phase * 9.0 + astNoise(q * 6.0 + 23.0) * 1.5;
      float ripple = fract(ripplePhase);
      float rippleFade = 1.0 - smoothstep(0.2, 0.45, pix * frequency * 9.0);
      float rippleProfile = ripple * (1.0 - smoothstep(0.8, 1.0, ripple));

      height += (duneProfile * crestAmplitude * 0.22 + fineProfile * fineFade * 0.07
        + rippleProfile * rippleFade * 0.022) * size * wDunes * sandMask * duneFade;
      float leeFace = smoothstep(0.72, 0.84, crest) * (1.0 - smoothstep(0.95, 1.0, crest));
      // Where the sand thins, bare dark rock shows through with its own ridged relief.
      float bareRock = 1.0 - sandMask;
      float rockRelief = astRidged(q * 2.4 + 7.0, qn * 2.4) * 0.14 + astFbm(q * 5.0 + 3.0, qn * 5.0) * 0.04;
      height += rockRelief * size * wDunes * bareRock;
      albedo += duneMask * (0.2 * smoothstep(0.4, 0.74, crest) - 0.12 * leeFace
          + 0.06 * rippleProfile * rippleFade)
        + wDunes * (0.08 * sandMask - 0.4 * bareRock);
    }

    height *= 1.0 - 0.45 * patchMask;
    craterHeight *= 1.0 - 0.45 * patchMask;

    // Colour-only layers. They add no relief, so they work on smooth terrain too.
    // Bright mineral flecks, faded out below texel size so they don't shimmer.
    if (wFlecks > 0.001) {
      float size = surfaceDetailSize(6);
      vec3 q = p / size;
      float qn = pn / size;
      float fleck = smoothstep(0.76, 0.86, astNoise(q * 14.0 + 3.0))
        * (1.0 - smoothstep(0.1, 0.25, qn * 14.0));
      albedo += wFlecks * 0.8 * fleck;
    }

    // Broad regional lightening and darkening, independent of any relief layer.
    if (wMottling > 0.001) {
      float size = surfaceDetailSize(7);
      vec3 q = p / size;
      float qn = pn / size;
      float mottle = astFbm(q * 0.6 + 77.0, qn * 0.6) * 0.6 + astNoise(q * 0.2 + 41.0) * 0.4;
      albedo += wMottling * 0.55 * mottle;
    }

    // Wispy sand streaks: noise stretched along the wind direction, in regional patches. Colour
    // only, so they also work over smooth sand.
    if (wWisps > 0.001) {
      float size = surfaceDetailSize(9);
      vec3 q = p / size;
      float qn = pn / size;
      vec3 wind = surfaceWindAxis(13.7);
      vec3 base = q * 0.9;
      vec3 alongWind = wind * dot(base, wind);
      vec3 curl = vec3(astNoise(q * 0.8 + 5.0), astNoise(q * 0.8 + 15.0), astNoise(q * 0.8 + 25.0));
      vec3 streakDomain = (alongWind * 0.1 + (base - alongWind)) * 6.0 + curl * 0.9 + vec3(31.0, 7.0, 19.0);
      float streak = astFbm(streakDomain, qn * 5.4);
      float fineStreak = astFbm(streakDomain * 2.6 + 11.0, qn * 14.0);
      float wispMask = smoothstep(-0.15, 0.4, astNoise(q * 0.7 + 101.0));
      albedo += wWisps * wispMask * (0.65 * streak + 0.22 * fineStreak);
    }

    // Cavities darken and raised areas stay bright, so colour follows the relief. Craterlets have
    // their own much gentler response so their floors don't become dark discs.
    albedo += clamp(height * 5.0, -0.5, 0.3);
    albedo += clamp(craterHeight * 1.2, -0.08, 0.05);
    return vec2(height + craterHeight, albedo);
#endif
  }
`
