import {
  type AutoMovieCubicBezierControls3,
  type IAutoMovieCubicBezierCurve64,
  type IAutoMovieCurveLengthMeasurement64,
  type IAutoMovieCurveLengthQuadrature64,
  type IAutoMovieMeasureCurveLength64,
} from "@automovie/interface";

import { measure as measureCurveLengthQuadrature64 } from "../engineCurveLengthQuadrature64/measure";
import { assertCurve64 } from "./assertCurve64";
import { cubicSpanDerivative64 } from "./cubicSpanDerivative64";

/**
 * Estimate an admitted cubic curve's length in millimetres.
 *
 * Integrates eight interior Gauss–Legendre nodes per panel (1 to 1024, default
 * 1), then again at twice the panels. Returns the finer length and the
 * difference as a diagnostic. Throws on overflow.
 */
export function measureCubicCurveLength64(
  curve: IAutoMovieCubicBezierCurve64,
  subdivisions: number = 1,
): IAutoMovieCurveLengthMeasurement64 {
  assertCurve64(curve);
  if (subdivisions < 1 || subdivisions > 1024)
    throw new Error("Cubic length subdivisions must be an integer in [1,1024]");
  const measured: IAutoMovieCurveLengthQuadrature64.IMeasureResult =
    measureCurveLengthQuadrature64(
      curve.spans.map(
        (
          p: AutoMovieCubicBezierControls3,
        ): IAutoMovieMeasureCurveLength64.IPiece => ({
          domain: { start: 0, end: 1 },
          derivative: cubicSpanDerivative64(p),
        }),
      ),
      subdivisions,
      false,
    );
  // Detects overflow of this code's own integration, not an invalid input.
  if (measured.fineMm === Infinity || measured.coarseMm === Infinity)
    throw new Error("Cubic speed integration overflow");
  return {
    lengthMm: measured.fineMm,
    differenceMm: Math.abs(measured.fineMm - measured.coarseMm),
  };
}
