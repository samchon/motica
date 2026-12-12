import {
  type IAutoMovieCurveLengthMeasurement64,
  type IAutoMovieError,
  type IAutoMovieGeometryError,
  type IAutoMovieMeasureCurveLength64,
  type IAutoMovieResult,
} from "@automovie/interface";

import { measure as measureCurveLengthQuadrature64 } from "../engineCurveLengthQuadrature64/measure";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";

/**
 * Estimate a curve's length and panel discrepancy in millimetres.
 *
 * Panels range from 1 to 1024, default 1. The caller sets convergence criteria.
 * Invalid arithmetic produces a measurement finding.
 */
export function measureCurveLength64<ErrorT extends IAutoMovieError = never>(
  pieces: readonly (IAutoMovieMeasureCurveLength64.IPiece | IAutoMovieMeasureCurveLength64.ICheckedPiece<ErrorT>)[],
  subdivisions: number = 1,
): IAutoMovieResult<IAutoMovieCurveLengthMeasurement64, ErrorT | IAutoMovieGeometryError, null> {
  if (!Number.isInteger(subdivisions) || subdivisions < 1 || subdivisions > 1024)
    return reject("Curve length subdivisions must be an integer in [1,1024]", "$input.subdivisions", subdivisions);
  if (pieces.length === 0)
    return reject("Curve length needs an original piece", "$input.pieces", pieces.length);

  // Closed derivative charts are admitted before either numerical observation.
  for (const piece of pieces) {
    const {
      start: a,
      end: b,
    }: IAutoMovieMeasureCurveLength64.IPieces[number]["domain"] = piece.domain;
    // A finite domain can still overflow its own width.
    if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a || b - a === Infinity)
      return reject("Curve length needs increasing representable domains", "$input.pieces.domain", piece.domain);
  }
  const estimate = measureCurveLengthQuadrature64(pieces, subdivisions, true, true);
  if (!estimate.success) return estimate;
  const warnings = estimate.warnings;
  const measured = estimate.value;
  if (measured.overflowedDerivative)
    return reject(
      "Curve length original world derivatives or speed overflow",
      "$input.pieces.derivative",
      undefined,
      warnings,
    );
  if (measured.collapsedNode)
    return reject(
      "Curve length quadrature nodes are not representable inside their panels",
      "$input.pieces.domain",
      undefined,
      warnings,
    );
  if (measured.overflowedContribution || measured.underflowingContribution)
    return reject(
      "Curve speed integration contribution is not representable",
      "$input.pieces",
      undefined,
      warnings,
    );
  // Detects overflow of this code's own integration, not an invalid input.
  if (measured.coarseMm === Infinity || measured.fineMm === Infinity)
    return reject("Curve speed integration overflow", "$input.pieces", undefined, warnings);
  const value: IAutoMovieCurveLengthMeasurement64 = {
    lengthMm: measured.fineMm,
    differenceMm: Math.abs(measured.fineMm - measured.coarseMm),
  };
  return { ...estimate, value };

  function reject(
    reason: string,
    path: string,
    observed?: unknown,
    warnings?: readonly ErrorT[],
  ): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError | ErrorT> {
    const failure = refuseGeometry("measurement", reason, { path, value: observed });
    return warnings === undefined ? failure : { ...failure, warnings };
  }
}
