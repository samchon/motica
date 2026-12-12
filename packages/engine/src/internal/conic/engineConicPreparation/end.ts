import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieConicFieldJet,
  IAutoMovieConicHermite,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { norm } from "../engineConicArcField/norm";
import { weight } from "../engineConicArcField/weight";

/**
 * Apply the G2 end formula to this preparation's own curvature.
 *
 * Callers either just computed it or use the fixed source algebra plan.
 */
export function end<T>(
  ops: IAutoMovieConicFieldJet.IAlgebra<T>,
  a: T,
  b: T,
  r: T,
  shared: T,
  own: T,
): IAutoMovieResult<IAutoMovieConicHermite.IPatch<T> | null, IAutoMovieGeometryError, null> {
  if (
    ![a, b, own, shared].every((value: T): boolean => ops.value(value) > 0) ||
    ops.value(r) <= 0 ||
    ops.value(r) >= 1 ||
    ops.value(shared) > ops.value(own)
  )
    return refuseGeometry("surface", "G2 conic end needs positive extents/curvatures and shared curvature no greater than own");
  if (ops.value(shared) === ops.value(own))
    return { success: true, value: null };

  const one: T = ops.constant(1);
  const two: T = ops.constant(2);
  const tau: T = ops.divide(shared, own);
  const contrast: T = ops.divide(ops.subtract(own, shared), own);
  const scale: T = norm(ops, a, b);
  const A: T = ops.divide(a, scale);
  const B: T = ops.divide(b, scale);
  const budget: T = ops.divide(
    ops.multiply(ops.multiply(ops.constant(1e-7), A), B),
    ops.add(A, B),
  );
  const x: T = ops.sqrt(ops.divide(budget, ops.constant(4)));
  const native: T = ops.multiply(
    ops.divide(x, ops.add(one, ops.multiply(two, x))),
    contrast,
  );
  const u: T = ops.subtract(one, native);
  const w: T = weight(ops, r);
  const middleTerm: T = ops.multiply(
    ops.multiply(ops.multiply(two, w), native),
    u,
  );
  const denominator: T = ops.add(
    ops.add(ops.multiply(u, u), middleTerm),
    ops.multiply(native, native),
  );
  const firstWeight: T = ops.add(u, ops.multiply(w, native));
  const middle: T = ops.divide(firstWeight, ops.sqrt(denominator));
  const divisor: T = ops.add(one, ops.multiply(two, middle));
  const elevated: T = ops.divide(divisor, ops.constant(3));
  const vertical: T = ops.add(ops.multiply(ops.multiply(two, w), u), native);
  const p: T = ops.divide(
    ops.multiply(w, denominator),
    ops.multiply(firstWeight, vertical),
  );
  const root: T = ops.cbrt(tau);
  const deficit: T = ops.divide(
    ops.multiply(ops.multiply(a, native), native),
    denominator,
  );
  const height: T = ops.divide(
    ops.multiply(ops.multiply(b, native), vertical),
    denominator,
  );
  const weightedP: T = ops.multiply(ops.multiply(two, middle), p);
  const points: readonly (readonly [T, T])[] = [
    [ops.constant(0), ops.constant(0)],
    [ops.constant(0), ops.divide(weightedP, divisor)],
    [ops.divide(one, divisor), ops.divide(ops.add(weightedP, one), divisor)],
    [one, one],
  ];
  const weights: readonly T[] = [
    one,
    ops.divide(elevated, ops.multiply(root, root)),
    ops.divide(elevated, root),
    one,
  ];
  const angle: number = Math.atan2(
    ops.value(height),
    ops.value(ops.subtract(a, deficit)),
  );
  if (
    ![native, deficit, height, ...weights].every(
      (value: T): boolean => ops.value(value) > 0,
    ) ||
    angle <= 0 ||
    ops.value(p) <= 0 ||
    ops.value(p) >= 1 ||
    ops.value(points[1]![1]) <= 0 ||
    ops.value(points[1]![1]) >= ops.value(points[2]![1]) ||
    ops.value(points[2]![1]) >= 1 ||
    ops.value(points[2]![0]) <= 0 ||
    ops.value(points[2]![0]) >= 1 ||
    ops.value(deficit) >= ops.value(a)
  )
    return refuseGeometry("surface", "G2 conic end has no positive native/angular extent or rational weights");
  return {
    success: true,
    value: {
      extent: a,
      deficit,
      height,
      native,
      angle,
      curvature: shared,
      points,
      weights,
    },
  };
}
