import type {
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryChartControlRelations,
  IAutoMovieRecoveryChartFit,
  IAutoMovieRecoveryChartFitPrepare,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { relateRecoveryChartControls } from "../chart-constraints/relateRecoveryChartControls";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { computeRecoveryCubicBasis } from "./computeRecoveryCubicBasis";

/**
 * Admit one chart enclosure, control registry and weighted observations
 * before building a sparse fit. Positions and enclosure use millimetres. The
 * returned preparation carries the origin and scale that normalize the fit.
 * A refusal identifies the invalid source value or declared work bound.
 */
export function prepareRecoveryChartFit(
  input: IAutoMovieRecoveryChartFit.IInput,
): IAutoMovieResult<IAutoMovieRecoveryChartFitPrepare.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  function refuse(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path,
      value,
      "A registered chart with ordered bounds, valid source references and positive work limits.",
      reason,
      "Correct the named chart data or fit policy before preparing its coefficients.",
    );
  }
  const lower: Readonly<AutoMovieVector3Tuple> = input.enclosureMm.lower,
    upper: Readonly<AutoMovieVector3Tuple> = input.enclosureMm.upper;
  if (lower.some((x: number, k: number): boolean => x > upper[k]!))
    return refuse("$input.enclosureMm", input.enclosureMm, "An ordered constrained chart and positive fit budgets are required");
  for (const field of ["toleranceMm", "gradientTolerance", "maxIterations"] as const)
    if (field === "maxIterations" ? input[field] < 1 : input[field] <= 0)
      return refuse(`$input.${field}`, input[field], "An ordered constrained chart and positive fit budgets are required");
  for (const field of ["controls", "patches", "observations"] as const)
    if (input[field].length === 0)
      return refuse(`$input.${field}`, input[field], "An ordered constrained chart and positive fit budgets are required");
  const origin: number[] = lower.map(
    (x: number, k: number): number => x + (upper[k]! - x) / 2,
  );
  const extent: number = Math.max(
    ...upper.map((x: number, k: number): number => x - lower[k]!),
  );
  const scale: number = extent || 1;
  const slots: Int32Array = new Int32Array(input.controls.length).fill(-1);
  for (const [id, p] of input.controls.entries())
    if (
      p !== null &&
      p.some((x: number, k: number): boolean => x < lower[k]! || x > upper[k]!)
    )
      return refuse(
        `$input.controls[${id}]`,
        p,
        "Fixed curve controls must lie in the declared enclosure",
      );
  if (input.relations && !input.relationBudget)
    return refuse(
      "$input.relationBudget",
      input.relationBudget,
      "Affine coefficient substitution requires explicit term and depth budgets",
    );
  const maximumRowBudget: number =
    input.relationBudget?.maxRowTerms ?? (input.relations ? 128 : 16);
  if (maximumRowBudget < 1)
    return refuse(
      "$input.relationBudget.maxRowTerms",
      maximumRowBudget,
      "An explicit positive reduced observation-stencil budget is required",
    );
  if (
    input.relationBudget &&
    (input.relationBudget.maxTerms < 1 || input.relationBudget.maxDepth < 0)
  )
    return refuse("$input.relationBudget", input.relationBudget, "Affine coefficient term and depth budgets are invalid");
  for (const [index, patch] of input.patches.entries()) {
    if (patch.controlIds.length !== 16)
      return refuse(`$input.patches[${index}].controlIds`, patch.controlIds, "Bicubic patches need sixteen valid control identities");
    for (const [at, id] of patch.controlIds.entries())
      if (id < 0 || id >= slots.length)
        return refuse(
          `$input.patches[${index}].controlIds[${at}]`,
          id,
          "Bicubic patches need sixteen valid control identities",
        );
    const bounds: typeof patch.parameterBounds = patch.parameterBounds;
    if (bounds !== undefined) {
      const [uMin, uMax, vMin, vMax] = bounds;
      if (
        ![uMin, uMax, vMin, vMax].every(
          (value: number): boolean => value >= 0 && value <= 1,
        ) ||
        uMin > uMax ||
        vMin > vMax
      )
        return refuse(
          `$input.patches[${index}].parameterBounds`,
          bounds,
          "Chart patch bounds require ordered normalized U and V intervals",
        );
    }
  }
  function validSample(
    sample:
      | IAutoMovieRecoveryChartFit.IInput["observations"][number]
      | NonNullable<IAutoMovieRecoveryChartFit.IInput["validation"]>[number],
  ): boolean {
    return (
      Number.isSafeInteger(sample.patch) &&
      sample.patch >= 0 &&
      sample.patch < input.patches.length &&
      sample.u >= 0 &&
      sample.u <= 1 &&
      sample.v >= 0 &&
      sample.v <= 1
    );
  }
  let totalWeight: number = 0;
  for (const [index, sample] of input.observations.entries()) {
    if (
      !validSample(sample) ||
      sample.weight <= 0 ||
      sample.pointMm.some(
        (value: number, axis: number): boolean =>
          value < lower[axis]! || value > upper[axis]!,
      )
    )
      return refuse(`$input.observations[${index}]`, sample, "Chart-local point correspondences are required");
    totalWeight += sample.weight;
  }
  for (const [index, sample] of (input.validation ?? []).entries())
    if (!validSample(sample))
      return refuse(`$input.validation[${index}]`, sample, "Chart-local validation correspondences are required");
  const relations: ReturnType<typeof relateRecoveryChartControls> = relateRecoveryChartControls({
    controls: input.controls.length,
    fixed: input.controls.flatMap(
      (
        p: Readonly<AutoMovieVector3Tuple> | null,
        id: number,
      ): { id: number; pointMm: Readonly<AutoMovieVector3Tuple> }[] =>
        p === null ? [] : [{ id, pointMm: p }],
    ),
    relations: input.relations ?? [],
    maxTerms: input.relationBudget?.maxTerms ?? 1,
    maxDepth: input.relationBudget?.maxDepth ?? 0,
  });
  if (!relations.success)
    return {
      ...relations,
      errors: relations.errors.map((finding): IAutoMovieRecoveryError.IAdmission => ({
        ...finding,
        path: finding.path === "$input.maxTerms" || finding.path === "$input.maxDepth"
          ? finding.path.replace("$input.", "$input.relationBudget.")
          : finding.path,
      })),
    };
  const reduced: IAutoMovieRecoveryChartControlRelations.IResult = relations.value;
  const unknowns: number = reduced.independent.length;
  reduced.independent.forEach((id: number, slot: number): void => {
    slots[id] = slot;
  });
  const normalizedConstants: Readonly<AutoMovieVector3Tuple>[] =
    reduced.expressions.map(
      (
        expression: (typeof reduced.expressions)[number],
      ): Readonly<AutoMovieVector3Tuple> => {
        const mass: number = expression.terms.reduce(
          (sum: number, term: { id: number; weight: number }): number =>
            sum + term.weight,
          0,
        );
        return [
          (expression.constant[0]! + origin[0]! * (mass - 1)) / scale,
          (expression.constant[1]! + origin[1]! * (mass - 1)) / scale,
          (expression.constant[2]! + origin[2]! * (mass - 1)) / scale,
        ];
      },
    );

  return {
    success: true,
    value: {
      lower,
      upper,
      origin,
      scale,
      slots,
      maximumRowBudget,
      reduced,
      unknowns,
      normalizedConstants,
      totalWeight,
      basis: computeRecoveryCubicBasis,
    },
  };
}
