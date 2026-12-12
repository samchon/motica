/**
 * Carry one rest tangent frame through its mean skin Jacobian.
 *
 * The nearest orthonormal columns form the rectangular polar factor.
 * In the image plane with normal n, maximize r·u + (n × r)·v over
 * unit r, where u and v are the carried columns. Brannon's planar
 * polar formula gives r along u + v × n. The common factor of three
 * in the sums cancels. See posed-surface-strain.md.
 * https://my.mech.utah.edu/~brannon/public/rotation.pdf#page=81
 */
export function transportSkinFrame(
  frames: Float64Array,
  face: number,
  tangent: Float64Array,
  jacobian: Float64Array,
  a: number,
  b: number,
  c: number,
): void {
  const o: number = 9 * face;
  const p: number = 6 * face;
  for (let row: number = 0; row < 3; ++row) {
    const i: number = 3 * row;
    const x: number = jacobian[a + i]! + jacobian[b + i]! + jacobian[c + i]!;
    const y: number = jacobian[a + i + 1]! + jacobian[b + i + 1]! + jacobian[c + i + 1]!;
    const z: number = jacobian[a + i + 2]! + jacobian[b + i + 2]! + jacobian[c + i + 2]!;
    frames[o + row] = x * tangent[p]! + y * tangent[p + 1]! + z * tangent[p + 2]!;
    frames[o + 3 + row] = x * tangent[p + 3]! + y * tangent[p + 4]! + z * tangent[p + 5]!;
  }
  const x: number = frames[o]!;
  const y: number = frames[o + 1]!;
  const z: number = frames[o + 2]!;
  const u: number = frames[o + 3]!;
  const v: number = frames[o + 4]!;
  const w: number = frames[o + 5]!;
  let nx: number = y * w - z * v;
  let ny: number = z * u - x * w;
  let nz: number = x * v - y * u;
  const area: number = Math.sqrt(nx * nx + ny * ny + nz * nz);
  // NumPy matrix_rank on a 3 by 2 matrix. The singular values multiply
  // to the area. Their squared sum bounds the larger one's square.
  // https://numpy.org/doc/stable/reference/generated/numpy.linalg.matrix_rank.html
  const trace: number = x * x + y * y + z * z + u * u + v * v + w * w;
  if (area <= 3 * Number.EPSILON * trace) {
    frames.fill(0, o, o + 9);
    return;
  }
  nx /= area;
  ny /= area;
  nz /= area;
  let rx: number = x + v * nz - w * ny;
  let ry: number = y + w * nx - u * nz;
  let rz: number = z + u * ny - v * nx;
  const length: number = Math.sqrt(rx * rx + ry * ry + rz * rz);
  rx /= length;
  ry /= length;
  rz /= length;
  frames[o] = rx;
  frames[o + 1] = ry;
  frames[o + 2] = rz;
  frames[o + 3] = ny * rz - nz * ry;
  frames[o + 4] = nz * rx - nx * rz;
  frames[o + 5] = nx * ry - ny * rx;
  frames[o + 6] = nx;
  frames[o + 7] = ny;
  frames[o + 8] = nz;
}
