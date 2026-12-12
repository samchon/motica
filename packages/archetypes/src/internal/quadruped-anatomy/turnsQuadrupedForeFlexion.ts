import { AutoMovieEngineMath } from "@automovie/engine";

import type { IQuadrupedForeAttachment } from "./IQuadrupedForeAttachment";

/**
 * Find projected humeral-limit crossings for an ankle outside the sagittal plane.
 *
 * For ankle displacement D = (x,y,z) from the shoulder, the support plane
 * spans (x,y,0) and +Z. At a candidate flexion the carried upper direction's
 * sagittal projection (u,v) lies in that plane along V = (xu,yu,yv).
 * With upper length a and folded lower length b, the elbow lies on both
 * length spheres where (D² + a² - b²)² V² = 4a²(D·V)².
 * The half-angle substitution makes its numerator a polynomial. The actual
 * limb solve chooses the anatomical branch and rejects extraneous roots from
 * squaring. At y = 0 the projection may degenerate, so include that cut.
 *
 * @param input The geometry at the current selected height and fold.
 * @param bound The positive scapula turn limit in radians.
 * @param limits Humeral flexion boundaries, in radians.
 * @returns Candidate turns, in radians.
 * @see {@link https://www.maths.ox.ac.uk/system/files/attachments/integration_0.pdf Oxford Mathematics, Integration, section 8} The tangent half-angle substitution.
 */
export function turnsQuadrupedForeFlexion(
  input: IQuadrupedForeAttachment,
  bound: number,
  limits: readonly number[],
): number[] {
  const { joint, target, height, upper, lowerLength } = input;
  const half: number = Math.tan(bound / 2);
  const h2: number = half * half;
  // t = h(2s - 1), for the engine's unit-interval root solver.
  const q: readonly number[] = [1 + h2, -4 * h2, 4 * h2];
  const cosine: readonly number[] = [1 - h2, 4 * h2, -4 * h2];
  const sine: readonly number[] = [-2 * half, 4 * half, 0];
  const q2: readonly number[] = multiply(q, q);
  const shoulderY: number = joint.glenoid.y - joint.pivot.y;
  const shoulderZ: number = joint.glenoid.z - joint.pivot.z;
  const targetY: number = target.y - joint.pivot.y - height;
  const targetZ: number = target.z - joint.pivot.z;
  const x2: number = (target.x - joint.glenoid.x) ** 2;
  const upper2: number = upper.y ** 2 + upper.z ** 2;
  const constant: number =
    x2 + targetY ** 2 + targetZ ** 2 + shoulderY ** 2 + shoulderZ ** 2 +
    upper2 - lowerLength ** 2;
  const dot: number = targetY * shoulderY + targetZ * shoulderZ;
  const cross: number = targetZ * shoulderY - targetY * shoulderZ;
  const y: readonly number[] = combine(targetY, -shoulderY, shoulderZ);
  const z: readonly number[] = combine(targetZ, -shoulderZ, -shoulderY);
  const y2: readonly number[] = multiply(y, y);
  const zy: readonly number[] = multiply(z, y);
  const xy2: readonly number[] = add(y2, q2, x2);
  const k: readonly number[] = combine(constant, -2 * dot, -2 * cross);
  const k2: readonly number[] = multiply(multiply(k, k), q2);
  const roots: number[] = AutoMovieEngineMath.polynomialUnitRoots(y);
  for (const angle of limits) {
    const c: number = Math.cos(angle);
    const s: number = Math.sin(angle);
    const u: number = upper.y * c - upper.z * s;
    const v: number = upper.y * s + upper.z * c;
    const uAt: readonly number[] = combine(0, u, -v);
    const vAt: readonly number[] = combine(0, v, u);
    const vector2: readonly number[] = y2.map(
      (value: number): number => value * upper2,
    );
    const norm: readonly number[] = add(vector2, multiply(uAt, uAt), x2);
    const projected: readonly number[] = add(multiply(xy2, uAt), multiply(zy, vAt), 1);
    const equation: readonly number[] = add(
      multiply(k2, norm),
      multiply(projected, projected),
      -4 * upper2,
    );
    roots.push(...AutoMovieEngineMath.polynomialUnitRoots(equation));
  }
  return roots.map((root: number): number => 2 * Math.atan(half * (2 * root - 1)));

  /** A linear combination with denominator q. */
  function combine(c0: number, c1: number, c2: number): number[] {
    return q.map((value: number, i: number): number =>
      value * c0 + cosine[i]! * c1 + sine[i]! * c2,
    );
  }

  /** Add coefficient vectors of the same degree. */
  function add(a: readonly number[], b: readonly number[], scale: number): number[] {
    return a.map((value: number, i: number): number => value + scale * b[i]!);
  }

  /** The coefficient convolution of a product. */
  function multiply(a: readonly number[], b: readonly number[]): number[] {
    const product: number[] = new Array<number>(a.length + b.length - 1).fill(0);
    for (const [i, x] of a.entries())
      for (const [j, y] of b.entries()) product[i + j]! += x * y;
    return product;
  }
}
