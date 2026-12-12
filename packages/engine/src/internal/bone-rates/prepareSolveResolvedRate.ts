import type { AutoMovieEngineKinematicsTypes } from "../../kinematics/AutoMovieEngineKinematicsTypes";
import { prepareDenseSolver } from "../dense-linear-algebra/prepareDenseSolver";
import { refuseResolvedRate } from "./refuseResolvedRate";
import { resolvedRateOverflow } from "./resolvedRateOverflow";
import { rowDot } from "./rowDot";

export function prepareSolveResolvedRate(
  rowScale: readonly number[],
): (
  jacobian: readonly (readonly number[])[],
  goalRate: readonly number[],
) => AutoMovieEngineKinematicsTypes.IAutoMovieEngineKinematicsSolveResolvedRateResult {
  const supported: boolean = rowScale.every(
    (scale: number): boolean => !(scale <= 0),
  );
  return (
    jacobian: readonly (readonly number[])[],
    goalRate: readonly number[],
  ): AutoMovieEngineKinematicsTypes.IAutoMovieEngineKinematicsSolveResolvedRateResult => {
    const size: number = jacobian.length;
    if (
    size === 0 ||
    goalRate.length !== size ||
    rowScale.length !== size ||
    !supported
  )
    return refuseResolvedRate("unsupported", { rows: size, goal: goalRate.length, scales: rowScale.length });
    for (let row: number = 0; row < size; ++row)
    if (jacobian[row]!.length !== size)
      return refuseResolvedRate("unsupported", { row, columns: jacobian[row]!.length });

    const scaled: number[][] = jacobian.map(
      (row: readonly number[], index: number): number[] =>
        row.map((value: number): number => value / rowScale[index]!),
    );
    const right: number[] = goalRate.map(
      (value: number, row: number): number => value / rowScale[row]!,
    );
    for (let row: number = 0; row < size; ++row) {
    // Detects arithmetic overflow or underflow of the row scaling, not an
    // invalid input.
      if (
      resolvedRateOverflow(right[row]!) ||
      (goalRate[row] !== 0 && right[row] === 0)
    )
      return refuseResolvedRate("unrepresentable", { row, goalRate: goalRate[row], scale: rowScale[row] });
      for (let column: number = 0; column < size; ++column)
      if (
        resolvedRateOverflow(scaled[row]![column]!) ||
        (jacobian[row]![column] !== 0 && scaled[row]![column] === 0)
      )
        return refuseResolvedRate("unrepresentable", { row, column, value: jacobian[row]![column], scale: rowScale[row] });
    }
    const solve: ((right: readonly number[]) => number[]) | null =
    prepareDenseSolver(scaled);
    if (solve === null) return refuseResolvedRate("singular");
    const velocity: number[] = solve(right);
  // Detects arithmetic overflow of the solved rate, not an invalid input.
    if (velocity.some(resolvedRateOverflow))
    return refuseResolvedRate("unrepresentable");
    const inverse: number[][] = [];
    const identity: number[] = new Array<number>(size).fill(0);
    const inverseRows: number[] = new Array<number>(size).fill(0);
    for (let column: number = 0; column < size; ++column) {
      identity[column] = 1;
      const values: number[] = solve(identity);
      identity[column] = 0;
    // Detects arithmetic overflow of the inverse column, not an invalid input.
      if (values.some(resolvedRateOverflow))
      return refuseResolvedRate("unrepresentable");
      inverse.push(values);
      for (let row: number = 0; row < size; ++row)
      inverseRows[row]! += Math.abs(values[row]!);
    }
    const scratch: Float64Array = new Float64Array(4);
    let matrixNorm: number = 0;
    for (const row of scaled)
    matrixNorm = Math.max(
      matrixNorm,
      row.reduce(
        (sum: number, value: number): number => sum + Math.abs(value),
        0,
      ),
    );
    const inverseNorm: number = Math.max(...inverseRows);
    const conditionEstimate: number = matrixNorm * inverseNorm;
  // Detects arithmetic overflow of the norm product, not an invalid input.
    if (resolvedRateOverflow(conditionEstimate))
    return refuseResolvedRate("unrepresentable", conditionEstimate);
    let inverseDefect: number = 0;
    for (let row: number = 0; row < size; ++row) {
      let sum: number = 0;
      for (let column: number = 0; column < size; ++column) {
        rowDot(
          scratch,
          scaled[row]!,
          inverse[column]!,
          row === column ? -1 : 0,
          false,
        );
        sum += Math.abs(scratch[0]! + scratch[1]!);
      }
      inverseDefect = Math.max(inverseDefect, sum);
    }
  // Detects arithmetic overflow of the defect sum, not an invalid input.
    if (resolvedRateOverflow(inverseDefect))
    return refuseResolvedRate("unrepresentable", inverseDefect);

    const residual: number[] = [];
    const scaledResidual: number[] = [];
    let componentwiseBackwardError: number = 0;
    let residualNorm: number = 0;
    const velocityNorm: number = Math.max(
      ...velocity.map((value: number): number => Math.abs(value)),
    );
    const rightNorm: number = Math.max(
      ...right.map((value: number): number => Math.abs(value)),
    );
    for (let row: number = 0; row < size; ++row) {
      rowDot(scratch, jacobian[row]!, velocity, -goalRate[row]!);
      const error: number = scratch[0]! + scratch[1]!;
      const magnitude: number = scratch[2]! + scratch[3]!;
    // Detects arithmetic overflow of the residual sums, not an invalid input.
      if (resolvedRateOverflow(error) || resolvedRateOverflow(magnitude))
      return refuseResolvedRate("unrepresentable", { row, error, magnitude });

      residual.push(error);
      componentwiseBackwardError = Math.max(
      componentwiseBackwardError,
      magnitude === 0
        ? error === 0
          ? 0
          : Infinity
        : Math.abs(error) / magnitude,
    );
      rowDot(scratch, scaled[row]!, velocity, -right[row]!, false);
      const scaledError: number = scratch[0]! + scratch[1]!;
    // Detects arithmetic overflow of the scaled residual, not an invalid input.
      if (resolvedRateOverflow(scaledError))
      return refuseResolvedRate("unrepresentable", { row, scaledError });
      scaledResidual.push(scaledError);
      residualNorm = Math.max(residualNorm, Math.abs(scaledError));
    }
    const denominator: number = matrixNorm * velocityNorm + rightNorm;
  // Detects arithmetic overflow of the backward-error scale, not an invalid
  // input.
    if (resolvedRateOverflow(denominator))
    return refuseResolvedRate("unrepresentable", denominator);
    const normwiseBackwardError: number =
    denominator === 0
      ? residualNorm === 0
        ? 0
        : Infinity
      : residualNorm / denominator;
  // A nonzero error against a zero magnitude has no relative size.
    if (
    componentwiseBackwardError === Infinity ||
    normwiseBackwardError === Infinity
  )
    return refuseResolvedRate("unrepresentable", { componentwiseBackwardError, normwiseBackwardError });
    return {
      success: true,
      value: {
        type: "solved",
        velocity,
        residual,
        scaledResidual,
        conditionEstimate,
        inverseDefect,
        componentwiseBackwardError,
        normwiseBackwardError,
      },
    };
  };
}
