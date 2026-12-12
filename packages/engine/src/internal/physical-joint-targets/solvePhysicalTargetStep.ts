import type {
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
  IAutoMovieSingularDecomposition,
  IAutoMovieSolvePhysicalTargetStep,
} from "@automovie/interface";

import { decomposeSingularMatrix } from "../dense-linear-algebra/matrixReduction";
import { PHYSICAL_SINGULAR_BUDGET } from "../physical-singular-budget/PHYSICAL_SINGULAR_BUDGET";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";

export function solvePhysicalTargetStep(
  input: IAutoMovieSolvePhysicalTargetStep.IInput,
): IAutoMovieResult<number[], IAutoMoviePhysicalSimulationError, null> {
  /*
   * Damped least-squares target update with an active set at box boundaries.
   * Re-solve on free columns when a bound coordinate requests outward travel;
   * clipping a complete unconstrained step can otherwise stall every coordinate.
   * SVD acts on the original design. Bounds constrain the search direction and
   * the nonlinear caller still owns backtracking and actual residual admission.
   */
  if (
    !input.errors.length ||
    input.columns.length !== input.coordinates.length ||
    input.columns.length > 64 ||
    input.damping <= 0 ||
    input.columns.some(
      (column: readonly number[]): boolean =>
        column.length !== input.errors.length,
    ) ||
    input.coordinates.some(
      (coordinate): boolean =>
        coordinate.minimum > coordinate.maximum ||
        coordinate.value < coordinate.minimum ||
        coordinate.value > coordinate.maximum,
    )
  )
    return refusePhysicalSimulation({
      kind: "target", path: "$input", value: input,
      expected: "nonempty residuals, at most 64 columns, matching coordinate and row counts, positive damping, and coordinates within ordered bounds",
      reason: "The bounded physical target step cannot be solved from these rows and coordinates.",
      fix: "Compare the residual and coordinate dimensions, damping and limits with the requested solve.",
    });
  let free: number[] = input.coordinates
    .map((_: unknown, index: number): number => index)
    .filter(
      (index: number): boolean =>
        input.coordinates[index]!.minimum < input.coordinates[index]!.maximum &&
        input.columns[index]!.some((value: number): boolean => value !== 0),
    );
  const rows: number[] = input.errors
    .map((_: number, row: number): number => row)
    .filter((row: number): boolean =>
      input.columns.some(
        (column: readonly number[]): boolean => column[row] !== 0,
      ),
    );
  const delta: number[] = input.coordinates.map((): number => 0);
  for (
    let pass: number = 0;
    pass <= input.coordinates.length && free.length;
    pass++
  ) {
    delta.fill(0);
    const design: number[][] = rows.map((row: number): number[] =>
      free.map((index: number): number => input.columns[index]![row]!),
    );
    const decomposition: IAutoMovieSingularDecomposition =
      decomposeSingularMatrix(design, PHYSICAL_SINGULAR_BUDGET);
    for (let column: number = 0; column < free.length; column++) {
      const singular: number = decomposition.singularValues[column]!;
      const projection: number = decomposition.leftColumns[column]!.reduce(
        (sum: number, component: number, row: number): number =>
          sum + component * input.errors[rows[row]!]!,
        0,
      );
      const coefficient: number =
        (-singular * projection) / (singular * singular + input.damping ** 2);
      for (let index: number = 0; index < free.length; index++)
        delta[free[index]!] =
          delta[free[index]!]! +
          decomposition.rightColumns[column]![index]! * coefficient;
    }
    const retained: number[] = free.filter((index: number): boolean => {
      const coordinate: (typeof input.coordinates)[number] =
        input.coordinates[index]!;
      const tolerance: number =
        32 * Number.EPSILON * Math.max(1, Math.abs(coordinate.value));
      return (
        (coordinate.value - coordinate.minimum > tolerance ||
          delta[index]! >= 0) &&
        (coordinate.maximum - coordinate.value > tolerance ||
          delta[index]! <= 0)
      );
    });
    if (retained.length === free.length) return { success: true, value: delta };
    free = retained;
  }
  return { success: true, value: delta.fill(0) };
}
