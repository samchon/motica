import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryFeasibleArithmetic,
  IAutoMovieRecoveryFeasibleDirection,
  IAutoMovieResult,
  IAutoMovieSimplexAtom,
  IAutoMovieSimplexBudget,
  IAutoMovieSimplexMinimum,
} from "@automovie/interface";

import { measureRecoveryFeasibleArithmetic } from "./measureRecoveryFeasibleArithmetic";

/** Solve the tilted direction model in a common metric chart. */
export function solveRecoveryFeasibleDirection(
  width: number,
  rows: readonly IAutoMovieSimplexAtom[],
  tolerance: number,
  budget: IAutoMovieSimplexBudget,
  charge: AutoMovieRecoveryBudgetCallback.Charge = (): undefined => undefined,
): IAutoMovieResult<IAutoMovieRecoveryFeasibleDirection, IAutoMovieRecoveryError.ISceneBudget, null> {
  const metadataWork: number = 4 * rows.length;
  if (metadataWork >= budget.maxWork)
    throw new Error("camera-feasible: bounded metadata admission required");
  const sized: ReturnType<typeof charge> = charge(metadataWork);
  if (sized?.success === false) return sized;
  if (
    rows[0]?.offset !== 0 ||
    rows.some((row: IAutoMovieSimplexAtom): boolean => row.offset < 0)
  )
    throw new Error(
      "camera-feasible: objective first and feasible constraint offsets required",
    );
  const certificateWork: number =
    256 *
      rows.reduce(
        (sum: number, row: IAutoMovieSimplexAtom): number =>
          sum + row.indices.length,
        0,
      ) +
    1024 * rows.length +
    128 * width +
    1024;
  if (
    metadataWork + certificateWork >= budget.maxWork ||
    width + 128 >= budget.maxEntries
  )
    throw new Error("camera-feasible: complete certificate work required");
  const solved: IAutoMovieResult<IAutoMovieSimplexMinimum, IAutoMovieRecoveryError.ISceneBudget, null> =
    AutoMovieEngineMath.minimizeSimplexQuadratic(
      width,
      rows,
      tolerance,
      {
        ...budget,
        maxWork: budget.maxWork - metadataWork - certificateWork,
        maxEntries: budget.maxEntries - width - 128,
      },
      { charge },
    );
  if (!solved.success) return solved;
  const solution: IAutoMovieSimplexMinimum = solved.value;
  const charged: ReturnType<typeof charge> = charge(certificateWork);
  if (charged?.success === false) return charged;
  const reconstruction: IAutoMovieRecoveryFeasibleArithmetic =
    measureRecoveryFeasibleArithmetic(rows, solution);
  const step: number[] = solution.aggregate.map(
    (value: number): number => -value,
  );
  const gamma: number = -solution.minimumPrice;
  // The minimizer transfers this owned array; reuse it for an independent
  // original-QP stationarity reconstruction without another width allocation.
  for (let axis: number = 0; axis < width; axis++)
    solution.aggregate[axis] = step[axis]!;
  let maximumViolation: number = 0,
    complementarity: number = 0,
    arithmeticAllowance: number = 0;
  let stationarityScale: number = step.reduce(
    (maximum: number, value: number): number =>
      Math.max(maximum, Math.abs(value)),
    0,
  );
  let rowsQualified: boolean = true,
    reconstructionRowsQualified: boolean = true;
  for (let at: number = 0; at < rows.length; at++) {
    const row: IAutoMovieSimplexAtom = rows[at]!;
    const slack: number = row.indices.reduce(
      (sum: number, axis: number, entry: number): number =>
        sum + row.values[entry]! * step[axis]!,
      -gamma - row.offset,
    );
    const absoluteTerms: number = row.indices.reduce(
      (total: number, axis: number, entry: number): number =>
        total + Math.abs(row.values[entry]! * step[axis]!),
      Math.abs(gamma) + row.offset,
    );
    const allowance: number =
      64 * Number.EPSILON * (row.indices.length + 1) * absoluteTerms;
    const rowNorm: number = row.values.reduce(
      (total: number, value: number): number =>
        AutoMovieEngineMath.adjacentFloat64(total + Math.abs(value), true),
      0,
    );
    const reconstructionAllowance: number = AutoMovieEngineMath.adjacentFloat64(
      allowance +
        AutoMovieEngineMath.adjacentFloat64(
          AutoMovieEngineMath.adjacentFloat64(
            rowNorm * reconstruction.aggregate,
            true,
          ) + reconstruction.minimumPrice,
          true,
        ),
      true,
    );
    arithmeticAllowance = Math.max(arithmeticAllowance, allowance);
    // An overflowing allowance bounds nothing, so it qualifies no row.
    // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
    rowsQualified &&=
      allowance !== Infinity &&
      reconstructionAllowance !== Infinity &&
      slack <= tolerance + allowance &&
      Math.abs(solution.weights[at]! * slack) <= tolerance + allowance;
    reconstructionRowsQualified &&=
      slack <= tolerance + reconstructionAllowance &&
      Math.abs(solution.weights[at]! * slack) <=
        tolerance +
          AutoMovieEngineMath.adjacentFloat64(
            Math.max(1, solution.weights[at]!) * reconstructionAllowance,
            true,
          );
    let rowMaximum: number = 0;
    for (let entry: number = 0; entry < row.indices.length; entry++) {
      const value: number = solution.weights[at]! * row.values[entry]!;
      solution.aggregate[row.indices[entry]!]! += value;
      rowMaximum = Math.max(rowMaximum, Math.abs(value));
    }
    stationarityScale += rowMaximum;
    maximumViolation = Math.max(maximumViolation, slack);
    complementarity = Math.max(
      complementarity,
      Math.abs(solution.weights[at]! * slack),
    );
  }
  const sum: number = solution.weights.reduce(
    (total: number, value: number): number => total + value,
    0,
  );
  const objective: number = step.reduce(
    (total: number, value: number): number => total + 0.5 * value * value,
    gamma,
  );
  const stationarityResidual: number = solution.aggregate.reduce(
    (maximum: number, value: number): number =>
      Math.max(maximum, Math.abs(value)),
    0,
  );
  const stationarityAllowance: number =
    64 * Number.EPSILON * (rows.length + 1) * stationarityScale;
  const roundoffCandidate: boolean =
    solution.termination === "stalled" &&
    solution.gap <= tolerance + reconstruction.gap;
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  function unbounded(value: number): boolean {
    return Math.abs(value) === Infinity;
  }
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  const numericalChecks: boolean =
    !step.some(unbounded) &&
    ![gamma, objective, maximumViolation, complementarity].some(unbounded) &&
    Math.abs(sum - 1) <= 64 * Number.EPSILON * rows.length &&
    stationarityAllowance !== Infinity &&
    stationarityResidual <= tolerance + stationarityAllowance &&
    solution.weights.every((value: number): boolean => value >= 0);
  const gapUpperBound: number = AutoMovieEngineMath.adjacentFloat64(
    solution.gap + reconstruction.gap,
    true,
  );
  const value: IAutoMovieRecoveryFeasibleDirection = {
    termination: solution.termination,
    step,
    gamma,
    multipliers: solution.weights,
    objective,
    gap: solution.gap,
    maximumViolation,
    complementarity,
    arithmeticAllowance,
    simplexResidual: Math.abs(sum - 1),
    stationarityResidual,
    stationarityAllowance,
    returnedRowsQualified: rowsQualified,
    reconstructionRowsQualified,
    aggregateAllowance: reconstruction.aggregate,
    minimumPriceAllowance: reconstruction.minimumPrice,
    gapAllowance: reconstruction.gap,
    gapUpperBound,
    exactGapTargetMet: gapUpperBound <= tolerance,
    roundoffLimited:
      roundoffCandidate && numericalChecks && reconstructionRowsQualified,
    certified:
      numericalChecks &&
      ((solution.converged && rowsQualified) ||
        (roundoffCandidate && reconstructionRowsQualified)),
    iterations: solution.iterations,
    work: metadataWork + solution.work + certificateWork,
  };
  return { success: true, value };
}
