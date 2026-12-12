import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieViewHermite,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import type { IOutwardInterval } from "../outward-interval/IOutwardInterval";
import { addOutwardIntervals } from "../outward-interval/addOutwardIntervals";
import { divideOutwardIntervals } from "../outward-interval/divideOutwardIntervals";
import { encloseOutwardInterval } from "../outward-interval/encloseOutwardInterval";
import { multiplyOutwardIntervals } from "../outward-interval/multiplyOutwardIntervals";
import { pointOutwardInterval } from "../outward-interval/pointOutwardInterval";

export function viewHermiteDerivativeRange(
  curve: IAutoMovieViewHermite.ICurve,
): IAutoMovieResult<readonly [number, number], IAutoMovieGeometryError, null> {
  let stage: string = "input";
  try {
    const n: number = curve.xs.length;
    if (
      n < 2 ||
      curve.first.length !== n ||
      curve.coefficients.length !== n - 1
    )
      throw new Error("inconsistent source dimensions");
    let lower: number = Infinity;
    let upper: number = -Infinity;
    for (const first of curve.first) {
      lower = Math.min(lower, first);
      upper = Math.max(upper, first);
    }
    const u: number = Number.EPSILON / 2;
    const denominator: number = 1 - 13 * u;
    const gamma: IOutwardInterval = divideOutwardIntervals(
      pointOutwardInterval(13 * u),
      pointOutwardInterval(denominator),
    );
    for (let i: number = 0; i + 1 < n; i++) {
      stage = "span " + i;
      const h: number = curve.xs[i + 1]! - curve.xs[i]!;
      if (h <= 0) throw new Error("source interval is not positive");
      const c: readonly number[] = curve.coefficients[i]!;
      if (c.length !== 5)
        throw new Error("quintic coefficients are not complete");
      const d: IOutwardInterval[] = [
        pointOutwardInterval(c[0]!),
        multiplyOutwardIntervals(
          pointOutwardInterval(2),
          pointOutwardInterval(c[1]!),
        ),
        multiplyOutwardIntervals(
          pointOutwardInterval(3),
          pointOutwardInterval(c[2]!),
        ),
        multiplyOutwardIntervals(
          pointOutwardInterval(4),
          pointOutwardInterval(c[3]!),
        ),
        multiplyOutwardIntervals(
          pointOutwardInterval(5),
          pointOutwardInterval(c[4]!),
        ),
      ];
      const controls: IOutwardInterval[] = [
        d[0]!,
        addOutwardIntervals(
          d[0]!,
          divideOutwardIntervals(d[1]!, pointOutwardInterval(4)),
        ),
        addOutwardIntervals(
          addOutwardIntervals(
            d[0]!,
            divideOutwardIntervals(d[1]!, pointOutwardInterval(2)),
          ),
          divideOutwardIntervals(d[2]!, pointOutwardInterval(6)),
        ),
        addOutwardIntervals(
          addOutwardIntervals(
            addOutwardIntervals(
              d[0]!,
              divideOutwardIntervals(
                multiplyOutwardIntervals(pointOutwardInterval(3), d[1]!),
                pointOutwardInterval(4),
              ),
            ),
            divideOutwardIntervals(d[2]!, pointOutwardInterval(2)),
          ),
          divideOutwardIntervals(d[3]!, pointOutwardInterval(4)),
        ),
        addOutwardIntervals(
          addOutwardIntervals(
            addOutwardIntervals(addOutwardIntervals(d[0]!, d[1]!), d[2]!),
            d[3]!,
          ),
          d[4]!,
        ),
      ];
      let magnitude: IOutwardInterval = pointOutwardInterval(0);
      for (const coefficient of d)
        magnitude = addOutwardIntervals(
          magnitude,
          pointOutwardInterval(Math.max(Math.abs(coefficient[0]), Math.abs(coefficient[1]))),
        );
      const weight: IOutwardInterval = addOutwardIntervals(
        pointOutwardInterval(11),
        pointOutwardInterval(Math.abs(c[4]!)),
      );
      const eta: IOutwardInterval = pointOutwardInterval(Number.MIN_VALUE);

      // Finite inflated prefixes are a premise of the usual rounding model;
      // the separately bounded t*5 intermediate cannot overflow.
      divideOutwardIntervals(
        addOutwardIntervals(magnitude, multiplyOutwardIntervals(eta, weight)),
        pointOutwardInterval(denominator),
      );
      const error: number = addOutwardIntervals(
        divideOutwardIntervals(
          multiplyOutwardIntervals(gamma, magnitude),
          pointOutwardInterval(h),
        ),
        divideOutwardIntervals(
          multiplyOutwardIntervals(
            eta,
            addOutwardIntervals(
              divideOutwardIntervals(weight, pointOutwardInterval(h)),
              pointOutwardInterval(1),
            ),
          ),
          pointOutwardInterval(denominator),
        ),
      )[1];
      if (error < 0) throw new Error("negative reader allowance");
      const hull: IOutwardInterval = divideOutwardIntervals(
        encloseOutwardInterval(
          Math.min(
            ...controls.map((control: IOutwardInterval): number => control[0]),
          ),
          Math.max(
            ...controls.map((control: IOutwardInterval): number => control[1]),
          ),
        ),
        pointOutwardInterval(h),
      );
      const bounded: IOutwardInterval = encloseOutwardInterval(
        AutoMovieEngineMath.adjacentFloat64(hull[0] - error, false),
        AutoMovieEngineMath.adjacentFloat64(hull[1] + error, true),
      );
      lower = Math.min(lower, bounded[0]);
      upper = Math.max(upper, bounded[1]);
    }
    return { success: true, value: encloseOutwardInterval(lower, upper) };
  } catch (error: unknown) {
    return refuseGeometry("surface", `Hermite derivative range ${stage}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
