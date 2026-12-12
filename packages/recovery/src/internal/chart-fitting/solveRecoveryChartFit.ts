import type {
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryChartBoxSolve,
  IAutoMovieRecoveryChartFit,
  IAutoMovieRecoveryChartFitPrepare,
  IAutoMovieRecoveryChartFitSolve,
  IAutoMovieRecoveryChartFitSystem,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { solveRecoveryChartBox } from "../chart-constraints/solveRecoveryChartBox";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Solve the prepared chart's sparse bounded control problem and reconstruct
 * its original millimetre coefficient registry. A warm start, when supplied,
 * must address every coefficient inside the original enclosure. A failed
 * numerical proposal can retain the last qualified feasible iterate.
 */
export function solveRecoveryChartFit(
  input: IAutoMovieRecoveryChartFit.IInput,
  prepared: IAutoMovieRecoveryChartFitPrepare.IResult,
  system: IAutoMovieRecoveryChartFitSystem.IResult,
): IAutoMovieResult<IAutoMovieRecoveryChartFitSolve.IResult, IAutoMovieRecoveryError.IAdmission, IAutoMovieRecoveryChartFitSolve.IResult | null> {
  const {
    lower,
    upper,
    origin,
    scale,
    slots,
    reduced,
  }: IAutoMovieRecoveryChartFitPrepare.IResult = prepared;
  const {
    hessian,
    rhs,
    diagnostics,
  }: IAutoMovieRecoveryChartFitSystem.IResult = system;
  const lo: [number, number, number] = [
    (lower[0] - origin[0]!) / scale,
    (lower[1] - origin[1]!) / scale,
    (lower[2] - origin[2]!) / scale,
  ];
  const hi: [number, number, number] = [
    (upper[0] - origin[0]!) / scale,
    (upper[1] - origin[1]!) / scale,
    (upper[2] - origin[2]!) / scale,
  ];
  function refuseInitial(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path, value,
      "The complete original coefficient registry satisfying the admitted affine relations.",
      reason,
      "Prolong the field over every coefficient and preserve the original relation values.",
    );
  }
  let initialValues: number[] | undefined;
  if (input.initialControlsMm) {
    if (input.initialControlsMm.length !== input.controls.length)
      return refuseInitial(
        "$input.initialControlsMm",
        { count: input.initialControlsMm.length, expected: input.controls.length },
        "Prolonged initialization must retain the complete coefficient registry",
      );
    for (const [id, point] of input.initialControlsMm.entries())
      if (point === undefined)
        return refuseInitial(`$input.initialControlsMm[${id}]`, point, "Every prolonged coefficient must be present");
    let maximumDifferenceMm: number = 0;
    let witness: number = 0;
    for (let id: number = 0; id < reduced.expressions.length; id++) {
      const expression: (typeof reduced.expressions)[number] =
        reduced.expressions[id]!;
      const point: Readonly<AutoMovieVector3Tuple> = input.initialControlsMm[id]!;
      const reconstructed: number[] = expression.constant.map(
        (value: number, k: number): number =>
          value +
          expression.terms.reduce(
            (sum: number, term: (typeof expression.terms)[number]): number =>
              sum + term.weight * input.initialControlsMm![term.id]![k]!,
            0,
          ),
      );
      const difference: number = Math.hypot(
        ...reconstructed.map((value: number, k: number): number => value - point[k]!),
      );
      if (difference > maximumDifferenceMm) {
        maximumDifferenceMm = difference;
        witness = id;
      }
    }
    diagnostics.push(
      `Prolonged initialization affine-relation maximumDifferenceMm=${maximumDifferenceMm}; binary64 measurement, not an exact-arithmetic certificate`,
    );
    if (maximumDifferenceMm > input.toleranceMm)
      return refuseInitial(
        `$input.initialControlsMm[${witness}]`,
        { differenceMm: maximumDifferenceMm, toleranceMm: input.toleranceMm },
        "Prolonged field is incompatible with the new coefficient relations at the declared tolerance",
      );
    initialValues = reduced.independent.flatMap((id: number): number[] =>
      input.initialControlsMm![id]!.map(
        (value: number, k: number): number => (value - origin[k]!) / scale,
      ),
    );
  }
  const result: ReturnType<typeof solveRecoveryChartBox> = solveRecoveryChartBox(
    {
      hessian: hessian.map((row: Map<number, number>): [number, number][] => [
        ...row,
      ]),
      rhs: [...rhs],
      lower: lo,
      upper: hi,
      maxIterations: input.maxIterations,
      gradientTolerance: input.gradientTolerance,
      initialValues,
    },
  );
  if (!result.success && result.value === null) return { ...result, value: null };
  const solved: IAutoMovieRecoveryChartBoxSolve.IResult = result.value!;
  const x: Float64Array = solved.values,
    iterations: number = solved.iterations,
    projectedGradient: number = solved.projectedGradient;
  function solveAxis(id: number, k: 0 | 1 | 2): number {
    return reduced.expressions[id]!.terms.reduce(
      (sum: number, term: { id: number; weight: number }): number =>
        sum + term.weight * (origin[k]! + scale * x[3 * slots[term.id]! + k]!),
      reduced.expressions[id]!.constant[k]!,
    );
  }
  const controls: Readonly<AutoMovieVector3Tuple>[] = input.controls.map(
    (
      p: Readonly<AutoMovieVector3Tuple> | null,
      id: number,
    ): Readonly<AutoMovieVector3Tuple> =>
      p === null
        ? [solveAxis(id, 0), solveAxis(id, 1), solveAxis(id, 2)]
        : [p[0], p[1], p[2]],
  );
  const dependentEnclosureViolationMm: number = controls.reduce(
    (maximum: number, point: Readonly<AutoMovieVector3Tuple>): number =>
      Math.max(
        maximum,
        ...point.map((value: number, k: number): number =>
          Math.max(lower[k]! - value, value - upper[k]!, 0),
        ),
      ),
    0,
  );
  if (dependentEnclosureViolationMm > 0)
    diagnostics.push(
      "Affine dependent controls exceed the declared enclosure; coefficients are retained without clipping",
    );

  const value: IAutoMovieRecoveryChartFitSolve.IResult = {
    lo,
    hi,
    solved,
    x,
    iterations,
    projectedGradient,
    controls,
    dependentEnclosureViolationMm,
  };
  return { ...result, value };
}
