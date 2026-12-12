/**
 * Area-weighted normals on the posed, reconstructed triangulation. Use
 * physical representatives for seams, keeping contributions from both
 * pieces. Three r187 BufferGeometry.computeVertexNormals uses the same
 * unnormalized cross products on indexed geometry.
 */
export function accumulateSkinNormals(
  faces: Int32Array,
  areas: Float64Array,
  positions: Float64Array,
  normals: Float64Array,
): void {
  normals.fill(0);
  for (let t: number = 0; t < faces.length; t += 3) {
    if (!areas[t / 3]) continue;
    const a: number = 3 * faces[t]!;
    const b: number = 3 * faces[t + 1]!;
    const c: number = 3 * faces[t + 2]!;
    const x: number = positions[b]! - positions[a]!;
    const y: number = positions[b + 1]! - positions[a + 1]!;
    const z: number = positions[b + 2]! - positions[a + 2]!;
    const u: number = positions[c]! - positions[a]!;
    const v: number = positions[c + 1]! - positions[a + 1]!;
    const w: number = positions[c + 2]! - positions[a + 2]!;
    const nx: number = y * w - z * v;
    const ny: number = z * u - x * w;
    const nz: number = x * v - y * u;
    for (let k: number = t; k < t + 3; ++k) {
      const i: number = 3 * faces[k]!;
      normals[i] = normals[i]! + nx;
      normals[i + 1] = normals[i + 1]! + ny;
      normals[i + 2] = normals[i + 2]! + nz;
    }
  }
}
