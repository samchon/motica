import type { IAutoMovieViewHermite } from "@automovie/interface";

import { rootsViewPolynomial } from "../../exact-polynomials/rootsViewPolynomial";

/** Isolated zero-slope parameters strictly inside each source span. */
export function critical(curve: IAutoMovieViewHermite.ICurve): number[] {
  return curve.coefficients.flatMap(
    (c: readonly number[], i: number): number[] => {
      const scale: number = Math.max(...c.map(Math.abs));
      return scale === 0
        ? []
        : rootsViewPolynomial(
            c.map((v: number, j: number): number => (j + 1) * (v / scale)),
          ).map(
            (t: number): number =>
              curve.xs[i]! + t * (curve.xs[i + 1]! - curve.xs[i]!),
          );
    },
  );
}
