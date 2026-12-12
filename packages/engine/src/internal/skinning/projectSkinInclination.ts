/**
 * Read the squared distance and residual of a surface differential.
 *
 * Clamp the eigenvalues of the symmetric in-plane block from below
 * and the norm of the normal row from above at their common optimum.
 * The skew part is free. See the derivation and the source projections
 * in posed-surface-strain.md, Orientation and inclination.
 */
export function projectSkinInclination(
  residual: Float64Array,
  frames: Float64Array,
  o: number,
  minimum: number,
  slope: number,
  roundoff: number,
  x: number,
  y: number,
  z: number,
  u: number,
  v: number,
  w: number,
): number {
  const nx: number = frames[o + 6]!;
  const ny: number = frames[o + 7]!;
  const nz: number = frames[o + 8]!;
  if (!nx && !ny && !nz) return 0;
  const rx: number = frames[o]!;
  const ry: number = frames[o + 1]!;
  const rz: number = frames[o + 2]!;
  const sx: number = frames[o + 3]!;
  const sy: number = frames[o + 4]!;
  const sz: number = frames[o + 5]!;
  const a: number = rx * x + ry * y + rz * z;
  const b: number = (rx * u + ry * v + rz * w + sx * x + sy * y + sz * z) / 2;
  const c: number = sx * u + sy * v + sz * w;
  const p: number = nx * x + ny * y + nz * z;
  const q: number = nx * u + ny * v + nz * w;
  const rho: number = Math.sqrt(p * p + q * q);
  const half: number = (a + c) / 2;
  const difference: number = (a - c) / 2;
  const radius: number = Math.sqrt(difference * difference + b * b);
  const low: number = half - radius;
  if (low >= minimum - roundoff && rho <= slope * low + roundoff) return 0;
  const high: number = half + radius;
  const square: number = slope * slope;
  const t: number = slope === 0 || rho <= slope * low
    ? minimum
    : Math.max(minimum, Math.min(
        (low + slope * rho) / (1 + square),
        (low + high + slope * rho) / (2 + square),
      ));
  const first: number = Math.min(0, low - t);
  const second: number = Math.min(0, high - t);
  const excess: number = Math.max(0, rho - slope * t);
  const scale: number = rho ? excess / rho : 0;
  const average: number = (first + second) / 2;
  const spread: number = radius ? (second - first) / (2 * radius) : 0;
  const xx: number = average + spread * difference;
  const xy: number = spread * b;
  const yy: number = average - spread * difference;
  const base: number = scale * p;
  const side: number = scale * q;
  residual[0] = rx * xx + sx * xy + nx * base;
  residual[1] = ry * xx + sy * xy + ny * base;
  residual[2] = rz * xx + sz * xy + nz * base;
  residual[3] = rx * xy + sx * yy + nx * side;
  residual[4] = ry * xy + sy * yy + ny * side;
  residual[5] = rz * xy + sz * yy + nz * side;
  return first * first + second * second + excess * excess;
}
