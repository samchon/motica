import type { IHumanRigidMotion } from "../face-units/IHumanRigidMotion";

/**
 * Blend rigid motions with the identity by their weights, as the engine skins
 * a vertex whose remaining joints stay still: the dual quaternion linear
 * blend normalized by its real part, each quaternion first aligned with the
 * heaviest joint's, or the linear blend of the maps. `solve` applies the
 * inverse of the blend's linear part.
 *
 * Reference: L. Kavan, S. Collins, J. Zara and C. O'Sullivan, "Geometric
 * skinning with approximate dual quaternion blending", ACM TOG 27(4), 2008.
 *
 * @param motions The moving joints' motions.
 * @param weights Their weights; the identity takes the rest of one.
 * @param method The skin's blend.
 * @returns The blend's map and the inverse of its linear part.
 */
export function blendHumanSkinMotions(
  motions: readonly IHumanRigidMotion[],
  weights: readonly number[],
  method: "linear" | "dual-quaternion",
): {
  apply: (point: readonly number[], out: number[]) => void;
  solve: (vector: readonly number[], out: number[]) => void;
} {
  let still: number = 1;
  for (const w of weights) still -= w;
  if (method === "dual-quaternion") {
    // The heaviest joint's quaternion, the identity's (0, 0, 0, 1) when it
    // outweighs every motion.
    let pivot: readonly number[] = [0, 0, 0, 1];
    let heaviest: number = still;
    motions.forEach((m: IHumanRigidMotion, i: number): void => {
      if (weights[i]! > heaviest) {
        heaviest = weights[i]!;
        pivot = m.rotation;
      }
    });
    const real: number[] = [0, 0, 0, still * Math.sign(pivot[3]! || 1)];
    const dual: number[] = [0, 0, 0, 0];
    motions.forEach((m: IHumanRigidMotion, i: number): void => {
      const q: readonly number[] = m.rotation;
      const dot: number = q[0]! * pivot[0]! + q[1]! * pivot[1]! + q[2]! * pivot[2]! + q[3]! * pivot[3]!;
      const w: number = weights[i]! * (dot < 0 ? -1 : 1);
      const [qx, qy, qz, qw] = [q[0]!, q[1]!, q[2]!, q[3]!];
      const [tx, ty, tz] = m.translation;
      // The dual part of x -> R x + t is (t, 0) q / 2.
      dual[0]! += w * 0.5 * (tx * qw + ty * qz - tz * qy);
      dual[1]! += w * 0.5 * (-tx * qz + ty * qw + tz * qx);
      dual[2]! += w * 0.5 * (tx * qy - ty * qx + tz * qw);
      dual[3]! += w * 0.5 * (-tx * qx - ty * qy - tz * qz);
      real[0]! += w * qx;
      real[1]! += w * qy;
      real[2]! += w * qz;
      real[3]! += w * qw;
    });
    const length: number = Math.hypot(real[0]!, real[1]!, real[2]!, real[3]!);
    const r: number[] = real.map((c: number): number => c / length);
    const e: number[] = dual.map((c: number): number => c / length);
    // translation = 2 (rw d - dw r + r x d), as the engine's blend reads it.
    const slide: number[] = [
      2 * (r[3]! * e[0]! - e[3]! * r[0]! + (r[1]! * e[2]! - r[2]! * e[1]!)),
      2 * (r[3]! * e[1]! - e[3]! * r[1]! + (r[2]! * e[0]! - r[0]! * e[2]!)),
      2 * (r[3]! * e[2]! - e[3]! * r[2]! + (r[0]! * e[1]! - r[1]! * e[0]!)),
    ];
    const m: number[] = matrix(r);
    return {
      apply: (point: readonly number[], out: number[]): void => {
        for (let a: number = 0; a < 3; ++a)
          out[a] =
            m[3 * a]! * point[0]! + m[3 * a + 1]! * point[1]! + m[3 * a + 2]! * point[2]! + slide[a]!;
      },
      solve: (vector: readonly number[], out: number[]): void => {
        // The rotation's inverse is its transpose.
        for (let a: number = 0; a < 3; ++a)
          out[a] = m[a]! * vector[0]! + m[3 + a]! * vector[1]! + m[6 + a]! * vector[2]!;
      },
    };
  }
  // still x + sum w (R x + t): the linear part still I + sum w R.
  const m: number[] = [still, 0, 0, 0, still, 0, 0, 0, still];
  const t: number[] = [0, 0, 0];
  motions.forEach((motion: IHumanRigidMotion, i: number): void => {
    const w: number = weights[i]!;
    const rm: number[] = matrix(motion.rotation);
    for (let k: number = 0; k < 9; ++k) m[k]! += w * rm[k]!;
    for (let a: number = 0; a < 3; ++a) t[a]! += w * motion.translation[a]!;
  });
  const det: number =
    m[0]! * (m[4]! * m[8]! - m[5]! * m[7]!) -
    m[1]! * (m[3]! * m[8]! - m[5]! * m[6]!) +
    m[2]! * (m[3]! * m[7]! - m[4]! * m[6]!);
  const inverse: number[] = [
    m[4]! * m[8]! - m[5]! * m[7]!,
    m[2]! * m[7]! - m[1]! * m[8]!,
    m[1]! * m[5]! - m[2]! * m[4]!,
    m[5]! * m[6]! - m[3]! * m[8]!,
    m[0]! * m[8]! - m[2]! * m[6]!,
    m[2]! * m[3]! - m[0]! * m[5]!,
    m[3]! * m[7]! - m[4]! * m[6]!,
    m[1]! * m[6]! - m[0]! * m[7]!,
    m[0]! * m[4]! - m[1]! * m[3]!,
  ].map((c: number): number => c / det);
  return {
    apply: (point: readonly number[], out: number[]): void => {
      for (let a: number = 0; a < 3; ++a)
        out[a] = m[3 * a]! * point[0]! + m[3 * a + 1]! * point[1]! + m[3 * a + 2]! * point[2]! + t[a]!;
    },
    solve: (vector: readonly number[], out: number[]): void => {
      for (let a: number = 0; a < 3; ++a)
        out[a] = inverse[3 * a]! * vector[0]! + inverse[3 * a + 1]! * vector[1]! + inverse[3 * a + 2]! * vector[2]!;
    },
  };
}

/** The row-major rotation matrix of a unit quaternion `[x, y, z, w]`. */
function matrix(q: readonly number[]): number[] {
  const [x, y, z, w] = [q[0]!, q[1]!, q[2]!, q[3]!];
  return [
    1 - 2 * (y * y + z * z),
    2 * (x * y - z * w),
    2 * (x * z + y * w),
    2 * (x * y + z * w),
    1 - 2 * (x * x + z * z),
    2 * (y * z - x * w),
    2 * (x * z - y * w),
    2 * (y * z + x * w),
    1 - 2 * (x * x + y * y),
  ];
}
