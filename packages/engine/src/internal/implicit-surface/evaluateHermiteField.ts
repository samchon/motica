import type { IHermiteField } from "./IHermiteField";

/**
 * Evaluate a Hermite radial basis function field and its gradient at a
 * point.
 *
 * Derived: the derivative of Vaillant et al. 2013, equation 1, with
 * `phi(r) = r^3`: each centre adds `alpha r^3 + 3 r (beta . u)` and the
 * gradient `3 alpha r u + 3 ((beta . u) u / r + r beta)`, `u` the offset
 * from the centre and `r` its length.
 *
 * @param gradient Receives the gradient, `[x, y, z]`.
 * @returns The field's value, metres-like: zero on the fitted surface.
 */
export function evaluateHermiteField(
  field: Readonly<Record<keyof IHermiteField, ArrayLike<number>>>,
  x: number,
  y: number,
  z: number,
  gradient: Float64Array,
): number {
  const { centres, alphas, betas } = field;
  let value: number = 0;
  let gx: number = 0;
  let gy: number = 0;
  let gz: number = 0;
  for (let j: number = 0; j < alphas.length; ++j) {
    const ux: number = x - centres[3 * j]!;
    const uy: number = y - centres[3 * j + 1]!;
    const uz: number = z - centres[3 * j + 2]!;
    const r: number = Math.hypot(ux, uy, uz);
    const alpha: number = alphas[j]!;
    const bx: number = betas[3 * j]!;
    const by: number = betas[3 * j + 1]!;
    const bz: number = betas[3 * j + 2]!;
    const along: number = bx * ux + by * uy + bz * uz;
    value += alpha * r * r * r + 3 * r * along;
    const scale: number = 3 * alpha * r + (r === 0 ? 0 : (3 * along) / r);
    gx += scale * ux + 3 * r * bx;
    gy += scale * uy + 3 * r * by;
    gz += scale * uz + 3 * r * bz;
  }
  gradient[0] = gx;
  gradient[1] = gy;
  gradient[2] = gz;
  return value;
}
