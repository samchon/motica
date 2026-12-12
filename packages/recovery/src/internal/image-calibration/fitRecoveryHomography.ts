import { AutoMovieEngineMath, AutoMovieEngineMatrix3 } from "@automovie/engine";
import type {
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryHomographyFitting,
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
 * Fit a normalized homography from at least four paired pixel-centre
 * observations.
 */
export function fitRecoveryHomography(
  first: readonly (readonly [number, number])[],
  second: readonly (readonly [number, number])[],
  minimumRatio: number,
  maxSweeps: number,
): IAutoMovieResult<IAutoMovieRecoveryHomographyFitting.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  function refuse(value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      "$input", value,
      "Four or more paired pixels admitting a representable invertible homography.",
      reason,
      "Supply distinct matched points that constrain both projective axes.",
    );
  }
  if (first.length !== second.length || first.length < 4)
    return refuse({ first: first.length, second: second.length }, "camera-homography: at least four paired points required");
  const normalizedFirst: ReturnType<typeof normalizeRecoveryImagePoints> = normalizeRecoveryImagePoints(first, "$input.first");
  if (!normalizedFirst.success) return normalizedFirst;
  const normalizedSecond: ReturnType<typeof normalizeRecoveryImagePoints> = normalizeRecoveryImagePoints(second, "$input.second");
  if (!normalizedSecond.success) return normalizedSecond;
  const a: IAutoMovieRecoveryImagePointsNormalization.IResult = normalizedFirst.value;
  const b: IAutoMovieRecoveryImagePointsNormalization.IResult = normalizedSecond.value;
  const rows: number[][] = [];
  for (let at: number = 0; at < first.length; at++) {
    const x: number = a.points[at]![0],
      y: number = a.points[at]![1];
    const u: number = b.points[at]![0],
      v: number = b.points[at]![1];
    rows.push(
      [-x, -y, -1, 0, 0, 0, u * x, u * y, u],
      [0, 0, 0, -x, -y, -1, v * x, v * y, v],
    );
  }
  const options: IAutoMovieSingularMatrixBudget = {
    maxEntries: Math.max(81, rows.length * 9),
    maxSweeps,
    orthogonalityTolerance: 1e-12,
  };
  const factors: IAutoMovieSingularDecomposition =
    AutoMovieEngineMath.decomposeSingularMatrix(rows, options);
  const ratio: number = factors.singularValues[7]! / factors.singularValues[0]!;
  if (factors.singularValues[0] === 0 || ratio < minimumRatio)
    return refuse({ designSingularRatio: ratio, minimumRatio }, "camera-homography: rank-degenerate design");
  // Hartley normalization is a similarity: its inverse can be written directly
  // without a general matrix inverse or fitting any additional observations.
  const bt: number[] = b.transform;
  const inverseTransform: number[] = [
    1 / bt[0]!,
    0,
    -bt[2]! / bt[0]!,
    0,
    1 / bt[4]!,
    -bt[5]! / bt[4]!,
    0,
    0,
    1,
  ];
  const raw: number[] = AutoMovieEngineMatrix3.multiply(
    inverseTransform,
    AutoMovieEngineMatrix3.multiply(factors.rightColumns[8]!, a.transform),
  );
  const norm: number = Math.hypot(...raw);
  if (norm <= 0 || norm === Infinity) return refuse(norm, "camera-homography: nonrepresentable map");
  const matrix: number[] = raw.map((value: number): number => value / norm);
  const singular: IAutoMovieSingularDecomposition =
    AutoMovieEngineMath.decomposeSingularMatrix(
      [matrix.slice(0, 3), matrix.slice(3, 6), matrix.slice(6, 9)],
      options,
    );
  const inverseRatio: number = singular.singularValues[2]! / singular.singularValues[0]!;
  if (inverseRatio <= singular.relativeNullCutoff)
    return refuse({ inverseRatio, cutoff: singular.relativeNullCutoff }, "camera-homography: unresolved inverse");
  const inverse: number[] = new Array<number>(9).fill(0);
  for (let row: number = 0; row < 3; row++)
    for (let column: number = 0; column < 3; column++)
      for (let at: number = 0; at < 3; at++)
        inverse[row * 3 + column] +=
          (singular.rightColumns[at]![row]! *
            singular.leftColumns[at]![column]!) /
          singular.singularValues[at]!;
  return { success: true, value: { matrix, inverse, designSingularRatio: ratio } };
}
