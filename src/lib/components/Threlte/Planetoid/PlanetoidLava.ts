// Lava cracks, lakes and calderas for the planetoid texture shader. Uses the shader's
// perlin3, cellularEdgeDistance and uOne, so it is spliced in after them.

export const lavaUniformsGlsl = `
  uniform int uEnableLava;
  uniform float uLavaCrackCoverage;
  uniform float uLavaCrackWidth;
  uniform float uLavaCrackScale;
  uniform float uLavaLakeCoverage;
  uniform float uLavaLakeSize;
  uniform float uLavaTemperature;
  uniform float uLavaCrust;
  uniform float uLavaEdgeGlow;
  uniform vec3 uLavaCoolColor;
  uniform vec3 uLavaHotColor;
  uniform vec3 uLavaCoreColor;
`

export const lavaGlsl = `
  float lavaFbm(vec3 p, int octaves) {
    float value = 0.0;
    float amplitude = 0.5;
    float total = 0.0;
    for (int i = 0; i < octaves * uOne; i++) {
      value += perlin3(p) * amplitude;
      total += amplitude;
      p = p * 2.07 + vec3(13.7, 41.3, 7.9);
      amplitude *= 0.5;
    }
    return clamp(value / max(1e-6, total) * 1.7, -1.0, 1.0);
  }

  // Where a network shows: 0 at coverage 0, everywhere at coverage 1, patchy in between.
  float lavaPresence(float field, float coverage) {
    if (coverage <= 0.0) return 0.0;
    float threshold = mix(0.75, -0.55, coverage);
    return smoothstep(threshold - 0.08, threshold + 0.08, field);
  }

  // One crack network. x = molten core (1 at the centre line), y = warm margin.
  vec2 lavaCrackNetwork(vec3 p, vec3 seed, float frequency, float width, float coverage, vec3 offset) {
    vec3 q = p * frequency + seed * 1.29 + offset;
    // Voronoi edges are straight lines. Warping the domain at several scales turns them into
    // meandering cracks (fBm, within a cell) with jagged kinks (fine noise).
    vec3 meander = vec3(
      lavaFbm(q * 0.6 + vec3(3.7, 51.1, 17.3), 3),
      lavaFbm(q * 0.6 + vec3(43.9, 7.1, 29.5), 3),
      lavaFbm(q * 0.6 + vec3(19.3, 37.7, 61.1), 3)
    );
    vec3 jag = vec3(
      perlin3(q * 4.3 + vec3(11.1, 5.7, 71.3)),
      perlin3(q * 4.3 + vec3(67.9, 23.3, 3.1)),
      perlin3(q * 4.3 + vec3(31.7, 83.1, 47.9))
    );
    float edge = cellularEdgeDistance(q + meander * 0.45 + jag * 0.08);

    // Width wanders regionally (hairline to wide fissure) and pinches and swells along each crack.
    float region = perlin3(p * (frequency * 0.4) + seed * 0.61 + offset.zyx);
    float pinch = perlin3(q * 2.3 + vec3(57.3, 13.7, 41.9));
    float w = 0.055 * width
      * mix(0.3, 1.9, clamp(0.5 + region * 0.9, 0.0, 1.0))
      * mix(0.35, 1.35, clamp(0.5 + pinch, 0.0, 1.0));
    float core = 1.0 - smoothstep(w * 0.2, w, edge);
    float margin = 1.0 - smoothstep(w, w * 2.5, edge);

    float presence = lavaPresence(
      perlin3(p * (frequency * 0.3) + seed * 0.83 + offset.yxz) * 1.3,
      coverage
    );
    return vec2(core, margin) * presence;
  }

  // x = heat (0-1), y = lake mask, z = warm crust margin around any lava, w = crack core.
  // caldera is the volcano caldera signal (0-1), or 0 where it isn't available.
  vec4 lavaSignals(vec3 spherePos, vec3 seed, float caldera) {
#ifndef FEATURE_LAVA
    return vec4(0.0);
#else
    float crackFrequency = max(0.1, uLavaCrackScale);
    float crackWidth = max(0.05, uLavaCrackWidth);

    // Wide fissures, then a finer, fainter network between them.
    // The fine network is sparser and dimmer, so it reads as cooling fractures, not a mesh.
    vec2 fissures = lavaCrackNetwork(
      spherePos, seed, crackFrequency, crackWidth, uLavaCrackCoverage, vec3(61.3, 13.9, 37.5)
    );
    vec2 fine = lavaCrackNetwork(
      spherePos, seed, crackFrequency * 2.8, crackWidth * 0.5, uLavaCrackCoverage * 0.7,
      vec3(19.1, 83.7, 5.3)
    );
    float crack = max(fissures.x, fine.x * 0.6);
    float crackMargin = max(fissures.y, fine.y * 0.4);

    float lake = 0.0;
    float lakeHeat = 0.0;
    float lakeMargin = 0.0;
    if (uLavaLakeCoverage > 0.0) {
      vec3 lakePos = spherePos * (1.7 / max(0.1, uLavaLakeSize)) + seed * 0.71 + vec3(7.3, 29.1, 53.9);
      vec3 shoreWarp = vec3(
        perlin3(lakePos * 1.9 + vec3(3.1, 47.7, 11.3)),
        perlin3(lakePos * 1.9 + vec3(71.9, 5.3, 29.7)),
        perlin3(lakePos * 1.9 + vec3(17.7, 61.1, 43.9))
      );
      float lakeField = lavaFbm(lakePos + shoreWarp * 0.5, 5);
      // Fill level varies by region: some areas hold seas, others only scattered pools.
      float regional = perlin3(spherePos * 0.9 + seed * 0.29 + vec3(37.1, 7.9, 71.3));
      float level = mix(0.5, -0.6, uLavaLakeCoverage) - regional * 0.35;
      float depth = lakeField - level;
      lake = smoothstep(0.0, 0.05, depth);
      lakeMargin = smoothstep(-0.16, 0.0, depth);

      // Cooled crust plates drift on the lake with molten seams between them. The plates thin
      // towards the shore, where the lava runs hottest.
      float plates = cellularEdgeDistance(lakePos * 5.0 + shoreWarp * 0.6);
      float seam = 1.0 - smoothstep(0.02, 0.09, plates);
      float shore = 1.0 - smoothstep(0.03, 0.18, depth);
      float plateHeat = mix(0.16, 0.4, perlin3(lakePos * 9.0) * 0.5 + 0.5);
      lakeHeat = lake * max(mix(plateHeat, 1.0, seam), shore * 0.95);
    }

    float calderaLava = smoothstep(0.2, 0.45, caldera);
    float heat = max(max(crack, lakeHeat), calderaLava * 0.95);
    // Fine flicker so the molten surface isn't a flat fill.
    heat *= 0.85 + 0.15 * perlin3(spherePos * 70.0 + seed * 2.17);

    float margin = max(max(crackMargin, lakeMargin), smoothstep(0.08, 0.3, caldera));
    return vec4(clamp(heat, 0.0, 1.0), max(lake, calderaLava), margin, crack);
#endif
  }

  // Blackbody-style ramp in linear RGB: dull red through orange to yellow-white.
  vec3 lavaEmission(float heat) {
    float t = clamp(heat * mix(0.65, 1.3, uLavaTemperature), 0.0, 1.25);
    // Black, then a dim ember of the cooling colour, then cooling, hot and hottest.
    vec3 color = mix(vec3(0.0), uLavaCoolColor * uLavaCoolColor * 0.3, smoothstep(0.0, 0.25, t));
    color = mix(color, uLavaCoolColor, smoothstep(0.2, 0.55, t));
    color = mix(color, uLavaHotColor, smoothstep(0.5, 0.85, t));
    color = mix(color, uLavaCoreColor, smoothstep(0.85, 1.25, t));
    return color;
  }
`
