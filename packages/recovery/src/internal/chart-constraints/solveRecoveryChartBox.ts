import type {
  IAutoMovieRecoveryChartBoxSolve,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Minimizes a sparse Gram quadratic within original-coordinate bounds.
 *
 * The objective is `sum_axis(0.5 * x' H x - rhs' x)` on the control box. The
 * caller supplies H as an exactly symmetric sparse positive-semidefinite Gram
 * matrix; the solver checks distinct sparse addresses, reciprocal symmetry and
 * nonnegative diagonals, and certifies neither semidefiniteness nor rank. An
 * exactly zero diagonal requires an exactly zero row and three zero `rhs`
 * entries; that unseen coordinate takes scale one and keeps its initial value.
 *
 * With `D_ii = 1 / sqrt(H_ii)`, `x = D y`, `H_s = D H D` and `b_s = D b`, the
 * scaled problem has the same objective and box in real arithmetic. FISTA
 * projects in y and restarts its momentum on an objective increase. A scaling
 * that fails in binary64 reports the unrepresentable input. Active bounds keep
 * their original endpoints. Termination reads the
 * original infinity norm of `G_L(x) = L * (x - proj(x - gradient / L))`,
 * through an equivalent component formula that avoids cancelling two nearly
 * equal x values. Reported gradients and objectives are binary64 evaluations,
 * not exact KKT, uniqueness, eigenvalue or geometric accuracy certificates.
 *
 * @param input The sparse Hessian rows, `rhs`, the box, the positive safe
 *   integer attempt budget, the finite nonnegative gradient tolerance and the
 *   optional initial values: finite, feasible original normalized coordinates,
 *   three axes per control, copied and never clipped. Without them the solve
 *   starts at projected zero.
 * @returns The best finite feasible iterate with its own gradient metric and
 *   objective, the objective of the initial values, and the projected
 *   proposals counted, rejected momentum attempts included. Each call starts
 *   with fresh momentum, and an exhausted budget is not convergence. An empty
 *   system returns empty. A failed proposal retains the previous best iterate.
 */
export function solveRecoveryChartBox(
  input: IAutoMovieRecoveryChartBoxSolve.IInput,
): IAutoMovieResult<IAutoMovieRecoveryChartBoxSolve.IResult, IAutoMovieRecoveryError.IAdmission, IAutoMovieRecoveryChartBoxSolve.IResult | null> {
  function refuse(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path,
      value,
      "A representable and feasible original-coordinate Gram system.",
      reason,
      "Correct the named Gram entry or budget, or place the original problem on a representable scale.",
    );
  }
  const count: number = input.hessian.length,
    width: number = 3 * count;
  if (
    input.rhs.length !== width ||
    input.maxIterations < 1 ||
    input.gradientTolerance < 0
  )
    return refuse(
      "$input",
      { rhs: input.rhs.length, expectedRhs: width, maxIterations: input.maxIterations, gradientTolerance: input.gradientTolerance },
      "Box solve requires matching dimensions, bounds, RHS and explicit iteration/gradient budgets",
    );
  for (let axis: number = 0; axis < 3; axis++)
    if (input.lower[axis]! > input.upper[axis]!)
      return refuse(`$input.lower[${axis}]`, { lower: input.lower[axis], upper: input.upper[axis] }, "Box endpoints must be ordered on each axis");
  if (
    input.initialValues !== undefined &&
    (input.initialValues.length !== width ||
      Array.from(input.initialValues).some(
        (value: number, i: number): boolean =>
          value < input.lower[i % 3]! || value > input.upper[i % 3]!,
      ))
  )
    return refuse(
      "$input.initialValues",
      input.initialValues,
      "Initial values require exactly three feasible original coordinates per control",
    );
  const rows: Map<number, number>[] = [];
  for (const [index, entries] of input.hessian.entries()) {
    const row: Map<number, number> = new Map();
    for (const [at, entry] of entries.entries()) {
      if (entry[0] < 0 || entry[0] >= count || row.has(entry[0]))
        return refuse(`$input.hessian[${index}][${at}][0]`, entry[0], "Sparse Gram entries need unique valid addresses");
      row.set(entry[0], entry[1]);
    }
    rows.push(row);
  }
  const scales: Float64Array = new Float64Array(count);
  let minimumPositiveDiagonal: number | null = null,
    maximumDiagonal: number = 0,
    originalLipschitz: number = 0;
  for (let i: number = 0; i < count; i++) {
    const diagonal: number = rows[i]!.get(i) ?? 0;
    if (diagonal < 0)
      return refuse(`$input.hessian[${i}]`, diagonal, "A PSD Gram premise requires nonnegative diagonals");
    if (
      diagonal === 0 &&
      ([...rows[i]!.values()].some((value: number): boolean => value !== 0) ||
        [0, 1, 2].some((k: number): boolean => input.rhs[3 * i + k] !== 0))
    )
      return refuse(
        `$input.hessian[${i}]`,
        input.hessian[i],
        "A zero Gram diagonal must be an unseen exact zero row with zero RHS",
      );
    scales[i] = diagonal > 0 ? 1 / Math.sqrt(diagonal) : 1;
    if (scales[i]! <= 0)
      return refuse(`$input.hessian[${i}]`, diagonal, "Diagonal congruence scale is unrepresentable");
    if (diagonal > 0)
      minimumPositiveDiagonal =
        minimumPositiveDiagonal === null
          ? diagonal
          : Math.min(minimumPositiveDiagonal, diagonal);
    maximumDiagonal = Math.max(maximumDiagonal, diagonal);
    let sum: number = 0;
    for (const [j, value] of rows[i]!) {
      if ((rows[j]!.get(i) ?? 0) !== value)
        return refuse(
          `$input.hessian[${i}]`,
          { column: j, value, reciprocal: rows[j]!.get(i) ?? 0 },
          "Gram reciprocity must be exactly symmetric before scaling",
        );
      sum += Math.abs(value);
    }
    originalLipschitz = Math.max(originalLipschitz, sum);
  }
  const scaled: [number, number][][] = [];
  for (const [i, row] of rows.entries()) {
    const entries: [number, number][] = [];
    for (const [j, value] of row) {
      // Reciprocal entries use one order; the larger scale first avoids premature
      // underflow when the two diagonal scales are very different.
      const coefficient: number =
        value *
        Math.max(scales[i]!, scales[j]!) *
        Math.min(scales[i]!, scales[j]!);
      // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
      if (
        (value !== 0 && coefficient === 0) ||
        Math.abs(coefficient) === Infinity
      )
        return refuse(`$input.hessian[${i}]`, { column: j, value, coefficient }, "Scaled Gram entry is unrepresentable");
      entries.push([j, coefficient]);
    }
    scaled.push(entries);
  }
  let scaledLipschitz: number = 0;
  for (const row of scaled) {
    let sum: number = 0;
    for (const [, value] of row) sum += Math.abs(value);
    scaledLipschitz = Math.max(scaledLipschitz, sum);
  }
  const scaledRhs: Float64Array = Float64Array.from(
    input.rhs,
    (value: number, i: number): number => value * scales[Math.floor(i / 3)]!,
  );
  const lo: Float64Array = Float64Array.from(
    { length: width },
    (_: unknown, i: number): number =>
      input.lower[i % 3]! / scales[Math.floor(i / 3)]!,
  );
  const hi: Float64Array = Float64Array.from(
    { length: width },
    (_: unknown, i: number): number =>
      input.upper[i % 3]! / scales[Math.floor(i / 3)]!,
  );
  // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
  if (
    [scaledRhs, lo, hi].some((vector: Float64Array): boolean =>
      vector.some((value: number): boolean => Math.abs(value) === Infinity),
    ) ||
    scaledRhs.some(
      (value: number, i: number): boolean => value === 0 && input.rhs[i] !== 0,
    ) ||
    lo.some(
      (value: number, i: number): boolean =>
        (value === 0 && input.lower[i % 3] !== 0) ||
        (hi[i] === 0 && input.upper[i % 3] !== 0) ||
        (value === hi[i] && input.lower[i % 3] !== input.upper[i % 3]),
    )
  )
    return refuse("$input", { lower: input.lower, upper: input.upper, rhs: input.rhs }, "Scaled RHS or box is unrepresentable");

  // Original qualification never subtracts nearly equal projected coordinates.
  function metric(values: Float64Array, gradient: Float64Array): number {
    let result: number = 0;
    for (let i: number = 0; i < width; i++) {
      const g: number = gradient[i]!;
      if (g === 0) continue;
      const available: number =
        g > 0
          ? values[i]! - input.lower[i % 3]!
          : input.upper[i % 3]! - values[i]!;
      result = Math.max(
        result,
        Math.min(Math.abs(g), originalLipschitz * available),
      );
    }
    return result;
  }
  function evaluate(values: Float64Array, gradient: Float64Array): number | IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    let objective: number = 0;
    for (let i: number = 0; i < count; i++)
      for (let k: number = 0; k < 3; k++) {
        let product: number = 0;
        for (const [j, coefficient] of rows[i]!)
          product += coefficient * values[3 * j + k]!;
        const at: number = 3 * i + k;
        gradient[at] = product - input.rhs[at]!;
        objective += values[at]! * (product / 2 - input.rhs[at]!);
        // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
        if (
          [product, gradient[at]!, objective].some(
            (value: number): boolean => Math.abs(value) === Infinity,
          )
        )
          return refuse(`$input.hessian[${i}]`, { axis: k, product, gradient: gradient[at], objective }, "Original quadratic evaluation is unrepresentable");
      }
    return objective;
  }
  const current: Float64Array =
    input.initialValues === undefined
      ? Float64Array.from({ length: width }, (_: unknown, i: number): number =>
          Math.max(input.lower[i % 3]!, Math.min(input.upper[i % 3]!, 0)),
        )
      : Float64Array.from(input.initialValues);
  const scaledStart: Float64Array = Float64Array.from(
    current,
    (value: number, i: number): number => value / scales[Math.floor(i / 3)]!,
  );
  let y: Float64Array = scaledStart,
    search: Float64Array = y.slice(),
    momentum: number = 1;
  const originalGradient: Float64Array = new Float64Array(width),
    scaledGradient: Float64Array = new Float64Array(width);
  const initialObjective: ReturnType<typeof evaluate> = evaluate(current, originalGradient);
  if (typeof initialObjective !== "number") return initialObjective;
  let objective: number = initialObjective,
    bestObjective: number = objective,
    best: Float64Array = current.slice(),
    bestMetric: number = metric(current, originalGradient);
  let iterations: number = 0,
    restarts: number = 0;
  function result(firstObjective: number): IAutoMovieRecoveryChartBoxSolve.IResult {
    return {
      values: best,
      iterations,
      projectedGradient: bestMetric,
      restarts,
      objective: bestObjective,
      initialObjective: firstObjective,
      minimumPositiveDiagonal,
      maximumDiagonal,
      originalLipschitz,
      scaledLipschitz,
    };
  }
  while (
    iterations < input.maxIterations &&
    bestMetric > input.gradientTolerance &&
    scaledLipschitz > 0
  ) {
    for (let i: number = 0; i < count; i++)
      for (let k: number = 0; k < 3; k++) {
        let product: number = 0;
        for (const [j, coefficient] of scaled[i]!)
          product += coefficient * search[3 * j + k]!;
        scaledGradient[3 * i + k] = product - scaledRhs[3 * i + k]!;
      }
    const next: Float64Array = new Float64Array(width),
      nextY: Float64Array = new Float64Array(width);
    for (let i: number = 0; i < width; i++) {
      const raw: number = search[i]! - scaledGradient[i]! / scaledLipschitz;
      // Projection onto an active scaled bound publishes the original endpoint.
      next[i] =
        raw <= lo[i]!
          ? input.lower[i % 3]!
          : raw >= hi[i]!
            ? input.upper[i % 3]!
            : raw * scales[Math.floor(i / 3)]!;
      if (next[i]! < input.lower[i % 3]! || next[i]! > input.upper[i % 3]!)
        return {
          ...refuse(
            `$input.hessian[${Math.floor(i / 3)}]`,
            { axis: i % 3, candidate: next[i], lower: input.lower[i % 3], upper: input.upper[i % 3] },
            "Scaled proposal cannot represent a feasible original control",
          ),
          value: result(initialObjective),
        };
      nextY[i] = next[i]! / scales[Math.floor(i / 3)]!;
    }
    const nextObjective: ReturnType<typeof evaluate> = evaluate(next, originalGradient);
    if (typeof nextObjective !== "number")
      return { ...nextObjective, value: result(initialObjective) };
    const nextMetric: number = metric(next, originalGradient);
    iterations++;
    if (
      nextObjective < bestObjective ||
      (nextObjective === bestObjective && nextMetric < bestMetric)
    ) {
      best = next.slice();
      bestObjective = nextObjective;
      bestMetric = nextMetric;
    }
    if (nextObjective > objective && momentum !== 1) {
      search = y.slice();
      momentum = 1;
      restarts++;
      continue;
    }
    const nextMomentum: number =
        (1 + Math.sqrt(1 + 4 * momentum * momentum)) / 2,
      beta: number = (momentum - 1) / nextMomentum;
    search = Float64Array.from(
      nextY,
      (value: number, i: number): number => value + beta * (value - y[i]!),
    );
    y = nextY;
    objective = nextObjective;
    momentum = nextMomentum;
  }
  return { success: true, value: result(initialObjective) };
}
