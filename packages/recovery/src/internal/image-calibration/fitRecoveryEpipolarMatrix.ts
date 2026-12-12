import { AutoMovieEngineMath, AutoMovieEngineMatrix3 } from "@automovie/engine";
import type {
  IAutoMovieRecoveryEpipolarMatrixFitting,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryImagePointsNormalization,
  IAutoMovieResult,
  IAutoMovieSingularDecomposition,
  IAutoMovieSingularMatrixBudget,
} from "@automovie/interface";

import {
  normalizeRecoveryImagePoints,
} from "../camera-calibration/normalizeRecoveryImagePoints";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Fit a normalized algebraic fundamental matrix from at least eight paired
 * image points in pixel-centre coordinates.
 */
export function fitRecoveryEpipolarMatrix(
  first: readonly (readonly [number, number])[],
  second: readonly (readonly [number, number])[],
  minimumRatio: number,
  maxSweeps: number,
): IAutoMovieResult<IAutoMovieRecoveryEpipolarMatrixFitting.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  function refuse(value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      "$input", value,
      "Eight or more paired pixels with a representable rank-two fundamental matrix.",
      reason,
      "Supply distinct matched points with enough nondegenerate camera geometry.",
    );
  }
  if (first.length !== second.length || first.length < 8)
    return refuse({ first: first.length, second: second.length }, "camera-design: at least eight paired points required");
  const normalizedFirst: ReturnType<typeof normalizeRecoveryImagePoints> = normalizeRecoveryImagePoints(first, "$input.first");
  if (!normalizedFirst.success) return normalizedFirst;
  const normalizedSecond: ReturnType<typeof normalizeRecoveryImagePoints> = normalizeRecoveryImagePoints(second, "$input.second");
  if (!normalizedSecond.success) return normalizedSecond;
  const a: IAutoMovieRecoveryImagePointsNormalization.IResult = normalizedFirst.value;
  const b: IAutoMovieRecoveryImagePointsNormalization.IResult = normalizedSecond.value;
  const rows: number[][] = a.points.map(
    (point: [number, number], at: number): number[] => {
      const other: [number, number] = b.points[at]!;
      return [
        other[0] * point[0],
        other[0] * point[1],
        other[0],
        other[1] * point[0],
        other[1] * point[1],
        other[1],
        point[0],
        point[1],
        1,
      ];
    },
  );
  const options: IAutoMovieSingularMatrixBudget = {
    maxEntries: Math.max(81, 9 * rows.length),
    maxSweeps,
    orthogonalityTolerance: 1e-12,
  };
  const decomposition: IAutoMovieSingularDecomposition =
    AutoMovieEngineMath.decomposeSingularMatrix(rows, options);
  const ratio: number =
    decomposition.singularValues[7]! / decomposition.singularValues[0]!;
  if (decomposition.singularValues[0] === 0 || ratio < minimumRatio)
    return refuse({ designSingularRatio: ratio, minimumRatio }, "camera-design: rank-degenerate eight-point design");
  const homogeneous: number[] = decomposition.rightColumns[8]!;
  const rank: IAutoMovieSingularDecomposition =
    AutoMovieEngineMath.decomposeSingularMatrix(
      [
        homogeneous.slice(0, 3),
        homogeneous.slice(3, 6),
        homogeneous.slice(6, 9),
      ],
      options,
    );
  const rankTwo: number[] = new Array<number>(9).fill(0);
  for (let row: number = 0; row < 3; row++)
    for (let column: number = 0; column < 3; column++)
      for (let at: number = 0; at < 2; at++)
        rankTwo[3 * row + column] +=
          rank.singularValues[at]! *
          rank.leftColumns[at]![row]! *
          rank.rightColumns[at]![column]!;
  const matrix: number[] = AutoMovieEngineMatrix3.multiply(
    AutoMovieEngineMatrix3.transpose(b.transform),
    AutoMovieEngineMatrix3.multiply(rankTwo, a.transform),
  );
  const norm: number = Math.hypot(...matrix);
  if (norm <= 0 || norm === Infinity)
    return refuse(norm, "camera-design: nonrepresentable fundamental matrix");
  let anchor: number = 0;
  for (let at: number = 1; at < 9; at++)
    if (Math.abs(matrix[at]!) > Math.abs(matrix[anchor]!)) anchor = at;
  const sign: number = matrix[anchor]! < 0 ? -1 : 1;
  return {
    success: true,
    value: {
      matrix: matrix.map((value: number): number => (sign * value) / norm),
      designSingularRatio: ratio,
    },
  };
}
