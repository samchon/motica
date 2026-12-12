import { solveDenseSystem } from "../dense-linear-algebra/solveDenseSystem";
import type { IHermiteField } from "./IHermiteField";

/**
 * Fit the Hermite radial basis function field that is zero at each centre
 * with the centre's normal as its gradient.
 *
 * Derived: Vaillant et al. 2013, equation 1,
 * `d(x) = sum_k alpha_k phi(||x - v_k||) + beta_k . grad phi(||x - v_k||)`
 * with `phi(r) = r^3`, whose `4m` weights solve `d(v_k) = 0` and
 * `grad d(v_k) = n_k`.
 *
 * @param centres Centres, `[x, y, z, ...]`, metres.
 * @param normals Each centre's unit outward normal, `[x, y, z, ...]`.
 * @returns The field, or null when the centres leave the system singular.
 */
export function fitHermiteField(
  centres: ArrayLike<number>,
  normals: ArrayLike<number>,
): IHermiteField | null {
  const count: number = centres.length / 3;
  const rows: number[][] = [];
  const right: number[] = [];
  for (let k: number = 0; k < count; ++k) {
    const value: number[] = [];
    const gradient: number[][] = [[], [], []];
    for (let j: number = 0; j < count; ++j) {
      const ux: number = centres[3 * k]! - centres[3 * j]!;
      const uy: number = centres[3 * k + 1]! - centres[3 * j + 1]!;
      const uz: number = centres[3 * k + 2]! - centres[3 * j + 2]!;
      const u: number[] = [ux, uy, uz];
      const r: number = Math.hypot(ux, uy, uz);
      // phi = r^3, grad phi = 3 r u, and the Hessian of phi is
      // 3 (u u^T / r + r I), zero at r = 0.
      value.push(r ** 3, 3 * r * ux, 3 * r * uy, 3 * r * uz);
      for (let b: number = 0; b < 3; ++b) {
        gradient[b]!.push(3 * r * u[b]!);
        for (let a: number = 0; a < 3; ++a)
          gradient[b]!.push(
            r === 0 ? 0 : 3 * ((u[a]! * u[b]!) / r + (a === b ? r : 0)),
          );
      }
    }
    rows.push(value, ...gradient);
    right.push(0, normals[3 * k]!, normals[3 * k + 1]!, normals[3 * k + 2]!);
  }
  const solved: number[] | null = solveDenseSystem(rows, right);
  if (solved === null) return null;
  const alphas: Float64Array = new Float64Array(count);
  const betas: Float64Array = new Float64Array(3 * count);
  for (let j: number = 0; j < count; ++j) {
    alphas[j] = solved[4 * j]!;
    betas[3 * j] = solved[4 * j + 1]!;
    betas[3 * j + 1] = solved[4 * j + 2]!;
    betas[3 * j + 2] = solved[4 * j + 3]!;
  }
  return { centres: Float64Array.from(centres), alphas, betas };
}
