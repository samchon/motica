/**
 * The point of triangle `a b c` closest to `p`, written to `out`, and its
 * squared distance. The final three slots of `out` hold its barycentric
 * weights so the depth query can distinguish a rim hit from a face hit.
 *
 * Derived: Ericson, Real-Time Collision Detection (2005), section 5.1.5,
 * `ClosestPtPointTriangle`, which classifies `p` by the triangle's Voronoi
 * regions with barycentric tests.
 */
export function closestHumanTrianglePoint(
  positions: ArrayLike<number>,
  a: number,
  b: number,
  c: number,
  px: number,
  py: number,
  pz: number,
  out: Float64Array,
): number {
  const ax: number = positions[3 * a]!;
  const ay: number = positions[3 * a + 1]!;
  const az: number = positions[3 * a + 2]!;
  const abx: number = positions[3 * b]! - ax;
  const aby: number = positions[3 * b + 1]! - ay;
  const abz: number = positions[3 * b + 2]! - az;
  const acx: number = positions[3 * c]! - ax;
  const acy: number = positions[3 * c + 1]! - ay;
  const acz: number = positions[3 * c + 2]! - az;
  const apx: number = px - ax;
  const apy: number = py - ay;
  const apz: number = pz - az;
  const d1: number = abx * apx + aby * apy + abz * apz;
  const d2: number = acx * apx + acy * apy + acz * apz;
  let u: number;
  let w: number;
  if (d1 <= 0 && d2 <= 0) {
    u = 0;
    w = 0;
  } else {
    const bpx: number = apx - abx;
    const bpy: number = apy - aby;
    const bpz: number = apz - abz;
    const d3: number = abx * bpx + aby * bpy + abz * bpz;
    const d4: number = acx * bpx + acy * bpy + acz * bpz;
    const vc: number = d1 * d4 - d3 * d2;
    if (d3 >= 0 && d4 <= d3) {
      u = 1;
      w = 0;
    } else if (vc <= 0 && d1 >= 0 && d3 <= 0) {
      u = d1 / (d1 - d3);
      w = 0;
    } else {
      const cpx: number = apx - acx;
      const cpy: number = apy - acy;
      const cpz: number = apz - acz;
      const d5: number = abx * cpx + aby * cpy + abz * cpz;
      const d6: number = acx * cpx + acy * cpy + acz * cpz;
      const vb: number = d5 * d2 - d1 * d6;
      const va: number = d3 * d6 - d5 * d4;
      if (d6 >= 0 && d5 <= d6) {
        u = 0;
        w = 1;
      } else if (vb <= 0 && d2 >= 0 && d6 <= 0) {
        u = 0;
        w = d2 / (d2 - d6);
      } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
        w = (d4 - d3) / (d4 - d3 + (d5 - d6));
        u = 1 - w;
      } else {
        const denominator: number = 1 / (va + vb + vc);
        u = vb * denominator;
        w = vc * denominator;
      }
    }
  }
  out[0] = ax + abx * u + acx * w;
  out[1] = ay + aby * u + acy * w;
  out[2] = az + abz * u + acz * w;
  out[3] = 1 - (u + w);
  out[4] = u;
  out[5] = w;
  return (px - out[0]) ** 2 + (py - out[1]) ** 2 + (pz - out[2]) ** 2;
}
