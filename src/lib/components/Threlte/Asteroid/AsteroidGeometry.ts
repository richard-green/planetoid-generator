import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { volumeCentroid } from '../../../utils/geometry'
import { clamp, createRandom } from '../../../utils/math'

export type AsteroidGeometryOptions = {
  seed: number
  elongation: number
  flatness: number
  lobeCount: number
  lobeSeparation: number
  lobeSizeRatio: number
  neckSmoothing: number
  facetCount: number
  edgeSoftness: number
  lumpiness: number
  ruggedness: number
  layering: number
  layerFrequency: number
  craterDensity: number
  craterSize: number
  craterDepth: number
  meshDetail: number
}

export type AsteroidGeometryResult = {
  geometry: BufferGeometry
  /** Distance from the centre of mass to the farthest vertex. */
  boundingRadius: number
  /** Volume centroid in the geometry's local coordinates, assuming uniform density. */
  centreOfMass: Vector3
  /**
   * The point every surface ray starts from: the displacement is radial about it, so each direction
   * from here crosses the surface exactly once. Baked cube maps are indexed by that direction.
   */
  starCentre: Vector3
  /** Bedding-plane normal in object space, shared with the surface shader. */
  layerAxis: Vector3
  /** Per-seed offset added to shader noise coordinates. */
  noiseOffset: Vector3
  /** Wall-clock time spent building the mesh on the CPU. */
  buildMs: number
}

/** Longest semi-axis of the base ellipsoid; keeps every seed inside the camera limits. */
const BASE_LENGTH = 2.1

/** Farthest-vertex distance after normalisation; the camera and shadow frustum assume it. */
const TARGET_RADIUS = 2

const GRADIENTS = new Float32Array([
  1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1,
  0, 1, -1, 0, -1, -1,
])

/** Seeded improved-Perlin gradient noise, roughly in [-1, 1]. */
function createNoise3(random: () => number) {
  const permutation = Array.from({ length: 256 }, (_, index) => index)
  for (let index = 255; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1))
    const held = permutation[index]
    permutation[index] = permutation[swap]
    permutation[swap] = held
  }
  const perm = new Uint8Array(512)
  for (let index = 0; index < 512; index++) perm[index] = permutation[index & 255]

  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const lerp = (t: number, a: number, b: number) => a + t * (b - a)
  const grad = (hash: number, x: number, y: number, z: number) => {
    const offset = (hash % 12) * 3
    return GRADIENTS[offset] * x + GRADIENTS[offset + 1] * y + GRADIENTS[offset + 2] * z
  }

  return (px: number, py: number, pz: number) => {
    const fx = Math.floor(px)
    const fy = Math.floor(py)
    const fz = Math.floor(pz)
    const xi = fx & 255
    const yi = fy & 255
    const zi = fz & 255
    const x = px - fx
    const y = py - fy
    const z = pz - fz
    const u = fade(x)
    const v = fade(y)
    const w = fade(z)
    const a = perm[xi] + yi
    const aa = perm[a] + zi
    const ab = perm[a + 1] + zi
    const b = perm[xi + 1] + yi
    const ba = perm[b] + zi
    const bb = perm[b + 1] + zi

    return lerp(
      w,
      lerp(
        v,
        lerp(u, grad(perm[aa], x, y, z), grad(perm[ba], x - 1, y, z)),
        lerp(u, grad(perm[ab], x, y - 1, z), grad(perm[bb], x - 1, y - 1, z))
      ),
      lerp(
        v,
        lerp(u, grad(perm[aa + 1], x, y, z - 1), grad(perm[ba + 1], x - 1, y, z - 1)),
        lerp(u, grad(perm[ab + 1], x, y - 1, z - 1), grad(perm[bb + 1], x - 1, y - 1, z - 1))
      )
    )
  }
}

type Noise3 = ReturnType<typeof createNoise3>

function fbm(noise: Noise3, x: number, y: number, z: number, octaves: number) {
  let sum = 0
  let amplitude = 1
  let total = 0
  let frequency = 1
  for (let octave = 0; octave < octaves; octave++) {
    sum += noise(x * frequency, y * frequency, z * frequency) * amplitude
    total += amplitude
    amplitude *= 0.5
    frequency *= 2.03
  }
  return sum / total
}

/** Sharp-creased fractal noise in [0, 1]. */
function ridged(noise: Noise3, x: number, y: number, z: number, octaves: number) {
  let sum = 0
  let amplitude = 1
  let total = 0
  let frequency = 1
  for (let octave = 0; octave < octaves; octave++) {
    const ridge = 1 - Math.abs(noise(x * frequency, y * frequency, z * frequency))
    sum += ridge * ridge * amplitude
    total += amplitude
    amplitude *= 0.5
    frequency *= 2.1
  }
  return sum / total
}

function smoothMin(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

function smoothMax(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.max(a, b) + h * h * k * 0.25
}

function smoothStep(edge0: number, edge1: number, value: number) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function randomUnitVector(random: () => number) {
  const z = random() * 2 - 1
  const theta = random() * Math.PI * 2
  const radius = Math.sqrt(Math.max(0, 1 - z * z))
  return new Vector3(radius * Math.cos(theta), z, radius * Math.sin(theta))
}

type Crater = { direction: Vector3; radius: number; depth: number; cosLimit: number }

/** An ellipsoid with its own orientation and centre, expressed relative to the star centre. */
type Lobe = {
  axes: Vector3[]
  semiAxes: number[]
  centre: Vector3
  /** Axes divided by their semi-axis lengths, so a dot product gives the unit-sphere coordinate. */
  scaledAxes: [Vector3, Vector3, Vector3]
  /** The star centre-to-lobe-centre offset in the same unit-sphere coordinates. */
  scaledCentre: [number, number, number]
  /** Squared length of scaledCentre; below 1 means the star centre lies inside the lobe. */
  centreDistanceSquared: number
}

function createLobe(axes: Vector3[], semiAxes: number[], centre: Vector3): Lobe {
  const scaledAxes = axes.map((axis, index) => axis.clone().divideScalar(semiAxes[index])) as [
    Vector3,
    Vector3,
    Vector3,
  ]
  const scaledCentre = scaledAxes.map((axis) => axis.dot(centre)) as [number, number, number]
  return {
    axes,
    semiAxes,
    centre,
    scaledAxes,
    scaledCentre,
    centreDistanceSquared: scaledCentre.reduce((sum, value) => sum + value * value, 0),
  }
}

/** Distance from the star centre to where a ray in `direction` leaves the lobe. */
function lobeExitDistance(lobe: Lobe, direction: Vector3) {
  let a = 0
  let b = 0
  for (let index = 0; index < 3; index++) {
    const along = direction.dot(lobe.scaledAxes[index])
    a += along * along
    b += along * lobe.scaledCentre[index]
  }
  const discriminant = b * b - a * (lobe.centreDistanceSquared - 1)
  return (b + Math.sqrt(Math.max(discriminant, 0))) / a
}

/** Orthonormal axes whose first axis points along `primary`. */
function basisAround(primary: Vector3, random: () => number): [Vector3, Vector3, Vector3] {
  const first = primary.clone().normalize()
  const second = randomUnitVector(random)
  second.addScaledVector(first, -second.dot(first)).normalize()
  return [first, second, new Vector3().crossVectors(first, second)]
}

/**
 * Builds a welded, centred icosphere whose vertices are pushed along their radial direction by
 * a seeded shape function: one or more fused ellipsoid lobes cut by random fracture planes
 * (smooth-min), plus lumps, ridged rubble, bedding terraces and craters. Every lobe contains the
 * star centre, so the radial displacement keeps the whole shape star-convex.
 */
export function createAsteroidGeometry(options: AsteroidGeometryOptions): AsteroidGeometryResult {
  const startedAt = performance.now()
  const random = createRandom(Math.round(options.seed) * 7919 + 101)
  const noise = createNoise3(random)
  const noiseOffset = new Vector3(random() * 90 + 5, random() * 90 + 5, random() * 90 + 5)

  const axisA = randomUnitVector(random)
  const axisB = randomUnitVector(random)
  axisB.addScaledVector(axisA, -axisB.dot(axisA)).normalize()
  const axisC = new Vector3().crossVectors(axisA, axisB)

  const longRaw = 1 + 1.2 * options.elongation * (0.7 + 0.3 * random())
  const midRaw = 1 - 0.28 * options.elongation * random()
  const shortRaw = midRaw * (1 - 0.6 * options.flatness * (0.7 + 0.3 * random()))
  const scale = BASE_LENGTH / longRaw
  const semiA = longRaw * scale
  const semiB = midRaw * scale
  const semiC = shortRaw * scale

  // Lobes draw from their own generator so a single lobe reproduces the pre-lobe shapes exactly.
  const lobeCount = clamp(Math.round(options.lobeCount), 1, 4)
  const lobeRandom = createRandom(Math.round(options.seed) * 104729 + 977)
  const lobes: Lobe[] = []
  if (lobeCount === 1) {
    lobes.push(createLobe([axisA, axisB, axisC], [semiA, semiB, semiC], new Vector3()))
  } else {
    const joins: Vector3[] = [axisA.clone()]
    for (let index = 1; index < lobeCount; index++) {
      let join = randomUnitVector(lobeRandom)
      if (index === 1) {
        join = axisA.clone().multiplyScalar(-1).addScaledVector(join, 0.35).normalize()
      } else {
        for (let attempt = 0; attempt < 12; attempt++) {
          if (joins.every((other) => other.dot(join) < 0.35)) break
          join = randomUnitVector(lobeRandom)
        }
      }
      joins.push(join)
    }

    joins.forEach((join, index) => {
      const size =
        index === 0 ? 1 : Math.min(1, options.lobeSizeRatio * (0.85 + 0.3 * lobeRandom()))
      const axes =
        index === 0
          ? [axisA, axisB, axisC]
          : basisAround(
              join.clone().addScaledVector(randomUnitVector(lobeRandom), 0.45),
              lobeRandom
            )
      const semi = [semiA, semiB, semiC].map((value) => value * size * (0.92 + 0.16 * lobeRandom()))
      // The centre sits `separation` of the way out from the star centre to the lobe's far side
      // (capped below 1), so the star centre always stays inside the lobe.
      const inverse = axes.reduce((sum, axis, k) => sum + (join.dot(axis) / semi[k]) ** 2, 0)
      const distance = options.lobeSeparation * 0.92 * (1 / Math.sqrt(inverse))
      lobes.push(createLobe(axes, semi, join.clone().multiplyScalar(distance)))
    })
  }

  const neckK = 0.03 + 0.6 * options.neckSmoothing
  const bodyRadius = (direction: Vector3) => {
    let radius = lobeExitDistance(lobes[0], direction)
    for (let index = 1; index < lobes.length; index++) {
      radius = smoothMax(radius, lobeExitDistance(lobes[index], direction), neckK)
    }
    return radius
  }

  // Planes trim the outside of the body. Reach is measured by the body's support distance so the
  // waist between lobes does not pull every cut inwards; one lobe keeps the radial measure.
  const planeReach = (normal: Vector3) => {
    if (lobes.length === 1) return bodyRadius(normal)
    let reach = 0
    for (const lobe of lobes) {
      let spread = 0
      for (let k = 0; k < 3; k++) spread += (lobe.semiAxes[k] * normal.dot(lobe.axes[k])) ** 2
      reach = Math.max(reach, lobe.centre.dot(normal) + Math.sqrt(spread))
    }
    return reach
  }

  const planeCount = Math.max(0, Math.round(options.facetCount))
  const planeNormals: Vector3[] = []
  const planeOffsets: number[] = []
  for (let index = 0; index < planeCount; index++) {
    const normal = randomUnitVector(random)
    planeNormals.push(normal)
    const cut = lobes.length === 1 ? 0.6 + 0.3 * random() : 0.78 + 0.2 * random()
    planeOffsets.push(planeReach(normal) * cut)
  }
  const edgeK = 0.02 + 0.35 * options.edgeSoftness

  const layerAxis = randomUnitVector(random)
  const layerPhase = random() * 50

  const craterCount = Math.round(options.craterDensity * 36)
  const craters: Crater[] = []
  for (let index = 0; index < craterCount; index++) {
    const radius = 0.03 + options.craterSize * Math.pow(random(), 2.2)
    const depth = options.craterDepth * 0.5 * radius * BASE_LENGTH
    craters.push({
      direction: randomUnitVector(random),
      radius,
      depth,
      cosLimit: Math.cos(Math.min(Math.PI, radius * 2.4)),
    })
  }

  const detail = Math.max(1, Math.round(options.meshDetail))
  const raw = new IcosahedronGeometry(1, detail)
  raw.deleteAttribute('normal')
  raw.deleteAttribute('uv')
  const geometry = mergeVertices(raw, 1e-5)
  raw.dispose()

  const position = geometry.attributes.position
  const craterBowls = new Float32Array(position.count)
  const direction = new Vector3()

  for (let index = 0; index < position.count; index++) {
    direction.fromBufferAttribute(position, index).normalize()

    let radius = bodyRadius(direction)
    for (let plane = 0; plane < planeCount; plane++) {
      const facing = direction.dot(planeNormals[plane])
      if (facing > 1e-3) radius = smoothMin(radius, planeOffsets[plane] / facing, edgeK)
    }

    const px = direction.x * radius
    const py = direction.y * radius
    const pz = direction.z * radius

    const lump = fbm(noise, direction.x * 1.1 + 9, direction.y * 1.1 + 4, direction.z * 1.1 + 2, 3)
    radius *= 1 + options.lumpiness * 0.28 * lump

    const warp = noise(px * 0.8 + 31, py * 0.8 + 17, pz * 0.8 + 5) * 0.5
    const coarse = ridged(noise, px * 1.7 + warp, py * 1.7 + warp, pz * 1.7 - warp, 3)
    const fine = ridged(noise, px * 5.5 + 13, py * 5.5 + 3, pz * 5.5 + 7, 2)
    radius += options.ruggedness * 0.09 * (coarse * 0.75 + fine * 0.35 - 0.55)

    if (options.layering > 0) {
      const bed =
        (px * layerAxis.x + py * layerAxis.y + pz * layerAxis.z) * options.layerFrequency * 0.25 +
        layerPhase +
        0.7 * noise(px * 0.9, py * 0.9, pz * 0.9)
      const phase = bed - Math.floor(bed)
      const strength = 0.4 + 0.6 * (noise(px * 1.7 + 3, py * 1.7, pz * 1.7) * 0.5 + 0.5)
      radius += options.layering * 0.05 * (smoothStep(0.72, 1, phase) - 0.25) * strength
    }

    for (const crater of craters) {
      const cosine = direction.dot(crater.direction)
      if (cosine < crater.cosLimit) continue
      const t = Math.acos(Math.min(1, cosine)) / crater.radius
      if (t < 1) {
        const bowl = 1 - t * t
        radius -= crater.depth * bowl
        craterBowls[index] = Math.max(craterBowls[index], bowl * clamp(options.craterDepth, 0, 1))
      }
      const rim = (t - 1.05) / 0.22
      radius += crater.depth * 0.25 * Math.exp(-rim * rim)
    }

    position.setXYZ(index, direction.x * radius, direction.y * radius, direction.z * radius)
  }

  geometry.setAttribute('astCraterBowl', new Float32BufferAttribute(craterBowls, 1))
  geometry.computeBoundingBox()
  const centre = geometry.boundingBox!.getCenter(new Vector3())
  geometry.translate(-centre.x, -centre.y, -centre.z)
  geometry.computeVertexNormals()

  let boundingRadius = 0
  for (let index = 0; index < position.count; index++) {
    boundingRadius = Math.max(
      boundingRadius,
      Math.hypot(position.getX(index), position.getY(index), position.getZ(index))
    )
  }

  // Every seed ends up the same overall size, whatever its fracture cuts removed.
  const normalise = TARGET_RADIUS / boundingRadius
  geometry.scale(normalise, normalise, normalise)
  geometry.computeBoundingSphere()

  const centreOfMass = volumeCentroid(geometry)
  let massBoundingRadius = 0
  for (let index = 0; index < position.count; index++) {
    massBoundingRadius = Math.max(
      massBoundingRadius,
      Math.hypot(
        position.getX(index) - centreOfMass.x,
        position.getY(index) - centreOfMass.y,
        position.getZ(index) - centreOfMass.z
      )
    )
  }

  return {
    geometry,
    boundingRadius: massBoundingRadius,
    centreOfMass,
    starCentre: centre.clone().multiplyScalar(-normalise),
    layerAxis,
    noiseOffset,
    buildMs: performance.now() - startedAt,
  }
}
