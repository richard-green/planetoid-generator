/** GLSL building blocks for rocky surface detail, shared by the asteroid and planetoid generators. */

// Loop bounds are multiplied by AST_ONE. Consumers whose compiler would otherwise fully unroll and
// inline every loop (ANGLE's D3D backend) define it as a runtime uniform equal to 1 before
// including these blocks; otherwise it is the constant 1.
export const surfaceNoiseGlsl = /* glsl */ `
  #ifndef AST_ONE
  #define AST_ONE 1
  #endif

  vec3 astHash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }

  float astHash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  // Quintic-interpolated value noise in [-1, 1].
  #ifdef AST_FOLD_NOISE
  // One hash instance inside an eight-corner loop instead of eight inlined copies. The D3D compiler
  // inlines every call, and this function is called dozens of times, so the compile time adds up.
  float astNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float v = 0.0;
    for (int c = 0; c < 8 * AST_ONE; c++) {
      float fc = float(c);
      vec3 corner = vec3(mod(fc, 2.0), mod(floor(fc * 0.5), 2.0), floor(fc * 0.25));
      vec3 w = mix(1.0 - u, u, corner);
      v += astHash31(i + corner) * (w.x * w.y * w.z);
    }
    return v * 2.0 - 1.0;
  }
  #else
  float astNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = astHash31(i);
    float b = astHash31(i + vec3(1.0, 0.0, 0.0));
    float c = astHash31(i + vec3(0.0, 1.0, 0.0));
    float d = astHash31(i + vec3(1.0, 1.0, 0.0));
    float e = astHash31(i + vec3(0.0, 0.0, 1.0));
    float g = astHash31(i + vec3(1.0, 0.0, 1.0));
    float h = astHash31(i + vec3(0.0, 1.0, 1.0));
    float k = astHash31(i + vec3(1.0, 1.0, 1.0));
    float v = mix(
      mix(mix(a, b, u.x), mix(c, d, u.x), u.y),
      mix(mix(e, g, u.x), mix(h, k, u.x), u.y),
      u.z
    );
    return v * 2.0 - 1.0;
  }
  #endif
`

/** Requires surfaceNoiseGlsl. */
export const surfaceFieldFunctionsGlsl = /* glsl */ `
  // Each octave is rotated and offset relative to the last. Without that, every octave of the
  // value noise shares one lattice orientation and the grid shows through as regular, axis-aligned
  // structure that reads as etching.
  const mat3 astOctaveRotation = mat3(0.0, -0.8, -0.6, 0.8, 0.36, -0.48, 0.6, -0.48, 0.64);

  // Octaves whose wavelength is below roughly two pixels are faded out to avoid shimmering.
  float astFbm(vec3 p, float pix) {
    float sum = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;
    vec3 q = p;
    for (int i = 0; i < 6 * AST_ONE; i++) {
      float fade = 1.0 - smoothstep(0.25, 0.5, frequency * pix);
      sum += astNoise(q) * amplitude * fade;
      amplitude *= 0.5;
      frequency *= 2.03;
      q = astOctaveRotation * q * 2.03 + vec3(7.31, 3.17, 5.43);
    }
    return sum * 1.6;
  }

  float astRidged(vec3 p, float pix) {
    float sum = 0.0;
    float amplitude = 0.5;
    float frequency = 1.0;
    vec3 q = p;
    for (int i = 0; i < 5 * AST_ONE; i++) {
      float fade = 1.0 - smoothstep(0.25, 0.5, frequency * pix);
      // Rounded crease: sqrt(n^2 + e) avoids the razor-thin veins of 1 - |n|.
      float n = astNoise(q);
      float ridge = (1.0 - sqrt(n * n + 0.03)) / 0.827;
      sum += ridge * ridge * amplitude * fade;
      amplitude *= 0.5;
      frequency *= 2.1;
      q = astOctaveRotation * q * 2.1 + vec3(2.73, 8.11, 4.29);
    }
    return sum;
  }

  // Jittered cell features sampled from the 2x2x2 nearest cells. Craters get a bowl and a raised
  // rim, boulders a dome. 'rim' receives the rim weight so albedo can brighten fresh edges.
  float astCellField(vec3 q, float density, float salt, float isCrater, out float rim) {
    vec3 base = floor(q - 0.5);
    float height = 0.0;
    rim = 0.0;
    for (int ix = 0; ix < 2 * AST_ONE; ix++) {
      for (int iy = 0; iy < 2 * AST_ONE; iy++) {
        for (int iz = 0; iz < 2 * AST_ONE; iz++) {
          vec3 cell = base + vec3(float(ix), float(iy), float(iz));
          vec3 hash = astHash33(cell + salt);
          if (hash.x > density) continue;
          vec3 centre = cell + 0.5 + (hash.yzx - 0.5) * 0.45;
          float radius = 0.18 + 0.27 * hash.z * hash.z;
          float d = length(q - centre) / radius;
          if (d >= 1.6) continue;
          if (isCrater > 0.5) {
            float bowl = (1.0 - d * d) * step(d, 1.0);
            float lip = (d - 1.04) / 0.16;
            float ridge = exp(-lip * lip);
            height += (-0.5 * bowl + 0.22 * ridge) * radius;
            rim = max(rim, ridge);
          } else {
            float dome = max(1.0 - d * d, 0.0);
            height += dome * dome * radius * 0.55;
          }
        }
      }
    }
    return height;
  }
`

/** Requires surfaceNoiseGlsl. */
export const surfacePebblesGlsl = /* glsl */ `
  // Randomly oriented, faceted fragments, scattered throughout neighbouring cells.
  float astPebbles(vec3 q, float salt, out vec3 slope, out float tone) {
    vec3 base = floor(q);
    float best = 0.0;
    slope = vec3(0.0);
    tone = 0.5;
    for (int ix = -AST_ONE; ix <= AST_ONE; ix++) {
      for (int iy = -AST_ONE; iy <= AST_ONE; iy++) {
        for (int iz = -AST_ONE; iz <= AST_ONE; iz++) {
          vec3 cell = base + vec3(float(ix), float(iy), float(iz));
          vec3 hash = astHash33(cell + salt);
          if (hash.x < 0.12) continue;
          vec3 extra = astHash33(cell + salt + 43.7);
          vec3 offset = q - cell - extra;
          float radius = mix(0.28, 0.55, hash.y * hash.y);
          if (dot(offset, offset) > radius * radius * 1.54) continue;
          vec3 axis = normalize(hash * 2.0 - 1.0 + vec3(0.001));
          vec3 helper = abs(axis.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 side = normalize(cross(axis, helper));
          vec3 up = cross(axis, side);
          vec3 local = vec3(dot(offset, axis), dot(offset, side), dot(offset, up));
          vec3 weights = vec3(1.0, mix(1.0, 1.6, extra.x), mix(1.0, 1.6, extra.y));
          vec3 scaled = local * weights;
          float distance = mix(length(scaled), dot(abs(scaled), vec3(0.65)), 0.55);
          float height = max(radius - distance, 0.0) * mix(0.45, 0.9, extra.z);
          if (height > best) {
            best = height;
            tone = hash.z;
            vec3 gradient = mix(scaled / max(length(scaled), 0.0001), sign(scaled) * 0.65, 0.55) * weights;
            slope = -(axis * gradient.x + side * gradient.y + up * gradient.z) * mix(0.45, 0.9, extra.z);
          }
        }
      }
    }
    return best;
  }
`
