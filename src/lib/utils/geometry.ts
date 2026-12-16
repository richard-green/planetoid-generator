import {
  BufferGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  MathUtils,
  Vector3,
} from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Volume centroid of a closed, consistently wound mesh with uniform density. */
export function volumeCentroid(geometry: BufferGeometry): Vector3 {
  const position = geometry.getAttribute('position')
  const index = geometry.getIndex()
  const count = index ? index.count : (position?.count ?? 0)
  if (!position || count < 3 || count % 3 !== 0) {
    throw new Error('A triangle mesh with positions is required to calculate its volume centroid')
  }

  const reference = new Vector3().fromBufferAttribute(position, index ? index.getX(0) : 0)
  const a = new Vector3()
  const b = new Vector3()
  const c = new Vector3()
  const cross = new Vector3()
  const weighted = new Vector3()
  let volume6 = 0

  for (let offset = 0; offset < count; offset += 3) {
    a.fromBufferAttribute(position, index ? index.getX(offset) : offset).sub(reference)
    b.fromBufferAttribute(position, index ? index.getX(offset + 1) : offset + 1).sub(reference)
    c.fromBufferAttribute(position, index ? index.getX(offset + 2) : offset + 2).sub(reference)
    const tetrahedronVolume6 = a.dot(cross.crossVectors(b, c))
    volume6 += tetrahedronVolume6
    weighted.addScaledVector(a, tetrahedronVolume6)
    weighted.addScaledVector(b, tetrahedronVolume6)
    weighted.addScaledVector(c, tetrahedronVolume6)
  }

  if (!Number.isFinite(volume6) || Math.abs(volume6) < 1e-12) {
    throw new Error('Cannot calculate the volume centroid of a mesh with zero or invalid volume')
  }
  return weighted.multiplyScalar(1 / (4 * volume6)).add(reference)
}

function applySphericalUVs(geometry: BufferGeometry): void {
  const position = geometry.attributes.position
  const uv = new Float32Array(position.count * 2)
  const vertex = new Vector3()

  for (let index = 0; index < position.count; index += 3) {
    const coordinates = [0, 0, 0, 0, 0, 0]

    for (let vertexOffset = 0; vertexOffset < 3; vertexOffset += 1) {
      vertex.fromBufferAttribute(position, index + vertexOffset).normalize()
      coordinates[vertexOffset * 2] = 0.5 + Math.atan2(vertex.z, vertex.x) / (Math.PI * 2)
      coordinates[vertexOffset * 2 + 1] =
        0.5 - Math.asin(MathUtils.clamp(vertex.y, -1, 1)) / Math.PI
    }

    const maxU = Math.max(coordinates[0], coordinates[2], coordinates[4])
    const minU = Math.min(coordinates[0], coordinates[2], coordinates[4])

    if (maxU - minU > 0.5) {
      for (let vertexOffset = 0; vertexOffset < 3; vertexOffset += 1) {
        const uvIndex = vertexOffset * 2
        if (coordinates[uvIndex] < 0.5) coordinates[uvIndex] += 1
      }
    }

    for (let vertexOffset = 0; vertexOffset < 3; vertexOffset += 1) {
      vertex.fromBufferAttribute(position, index + vertexOffset)
      if (Math.hypot(vertex.x, vertex.z) < 1e-6) {
        const nextOffset = ((vertexOffset + 1) % 3) * 2
        const previousOffset = ((vertexOffset + 2) % 3) * 2
        coordinates[vertexOffset * 2] =
          (coordinates[nextOffset] + coordinates[previousOffset]) * 0.5
      }
    }

    for (let vertexOffset = 0; vertexOffset < 3; vertexOffset += 1) {
      const uvIndex = vertexOffset * 2
      const targetIndex = (index + vertexOffset) * 2
      uv[targetIndex] = coordinates[uvIndex]
      uv[targetIndex + 1] = coordinates[uvIndex + 1]
    }
  }

  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
}

export function createIcosphere(radius: number, detail: number): BufferGeometry {
  const indexedGeometry = new IcosahedronGeometry(radius, Math.max(0, Math.round(detail)))
  const rawGeometry = indexedGeometry.index ? indexedGeometry.toNonIndexed() : indexedGeometry

  if (indexedGeometry !== rawGeometry) indexedGeometry.dispose()

  applySphericalUVs(rawGeometry)
  const smoothGeometry = mergeVertices(rawGeometry)
  rawGeometry.dispose()

  return smoothGeometry
}
