import type {
  AutoMovieVector3Tuple,
  IAutoMoviePolylineFit,
  IAutoMovieRecoveryChartMap,
  IAutoMovieRecoveryChartSurface,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { parameterizeRecoveryChart } from "../chart-topology/parameterizeRecoveryChart";
import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { fitRecoveryBezierPolyline } from "../polyline-fitting/fitRecoveryBezierPolyline";
import { fitRecoveryChartLeaf } from "./fitRecoveryChartLeaf";

/**
 * Fit one observed orientable disk with four ordered boundary paths in
 * millimetres. Paths include shared endpoint indices, in bottom, right, top
 * and left order with increasing chart parameters. Supply a complete shared
 * boundary authority or let the owner fit each path. Report numerical fit and
 * map qualifications independently.
 */
export function fitRecoveryChartSurface(
  input: IAutoMovieRecoveryChartSurface.IFitInput,
): IAutoMovieResult<IAutoMovieRecoveryChartSurface.IFitResult, IAutoMovieRecoveryError, IAutoMovieRecoveryChartSurface.IFitResult | null> {
  function refuse(path: string, value: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
    return refuseRecoveryAdmission(
      path, value,
      "A four-sided chart with complete boundary registration and representable fit budgets.",
      reason,
      "Correct the named boundary registration or fit policy.",
    );
  }
  const curves: IAutoMoviePolylineFit[] = [],
    registrations: number[][] = [],
    partitions: number[][] = [];
  for (let side: number = 0; side < 4; side++) {
    const ids: readonly number[] = input.sides[side]!,
      accepted: IFitAcceptedItem[] = [];
    if (
      ids.length < 2 ||
      ids.some(
        (id: number): boolean => id < 0 || id >= input.verticesMm.length,
      )
    )
      return refuse(`$input.sides[${side}]`, ids, "Four nonempty private boundary paths are required");
    if (input.boundaries) {
      if (input.boundaries.length !== 4)
        return refuse(
          "$input.boundaries", input.boundaries.length,
          "A shared authority must supply all four chart boundaries",
        );
      const boundary: NonNullable<typeof input.boundaries>[number] =
        input.boundaries[side]!;
      if (
        boundary.parameters.length !== ids.length ||
        boundary.knots.length !== boundary.fit.curve.spans.length + 1
      )
        return refuse(
          `$input.boundaries[${side}]`, boundary,
          "Shared boundary registration does not address every private observation",
        );
      curves.push(boundary.fit);
      registrations.push([...boundary.parameters]);
      partitions.push([...boundary.knots]);
      continue;
    }
    const points: Readonly<AutoMovieVector3Tuple>[] = ids.map(
        (id: number): Readonly<AutoMovieVector3Tuple> =>
          input.verticesMm[id]!,
      ),
      corners: number[] = [];
    for (let i: number = 1; i + 1 < points.length; i++) {
      const a: number[] = points[i]!.map(
        (x: number, k: number): number => x - points[i - 1]![k]!,
      ),
        b: number[] = points[i + 1]!.map(
          (x: number, k: number): number => x - points[i]![k]!,
        );
      const denominator: number = Math.hypot(...a) * Math.hypot(...b);
      if (denominator <= 0)
        return refuse(
          `$input.sides[${side}][${i}]`, { previous: ids[i - 1], current: ids[i], next: ids[i + 1] },
          "A private boundary path has a collapsed observation edge",
        );
      const cosine: number =
        a.reduce(
          (sum: number, x: number, k: number): number => sum + x * b[k]!,
          0,
        ) / denominator;
      if (
        (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI >=
        input.cornerDegrees
      )
        corners.push(i);
    }
    const boundaryFit: ReturnType<typeof fitRecoveryBezierPolyline> = fitRecoveryBezierPolyline(
      {
        name: `${input.name}.boundary.${side}`,
        pointsMm: points,
        closed: false,
        corners,
        toleranceMm: input.toleranceMm,
        maxSpans: input.maxSpans,
        parameterization: "chord",
      },
      (
        span: number,
        first: number,
        last: number,
        parameters: readonly number[],
      ): void => {
        accepted.push({ span, first, last, parameters });
      },
    );
    if (!boundaryFit.success)
      return {
        ...boundaryFit,
        value: null,
        errors: boundaryFit.errors.map((finding): IAutoMovieRecoveryError.IAdmission => ({
          ...finding,
          path: finding.path.replace(/^\$input\.pointsMm/, `$input.sides[${side}]`),
        })),
      };
    const fitted: IAutoMoviePolylineFit = boundaryFit.value;
    const widths: readonly number[] = fitted.curve.phaseIntervals,
      total: number = widths.reduce(
        (sum: number, width: number): number => sum + width,
        0,
      ),
      knots: number[] = [0];
    for (const width of widths) knots.push(knots.at(-1)! + width / total);
    knots[knots.length - 1] = 1;
    const values: number[] = new Array(ids.length).fill(NaN);
    for (const row of accepted)
      for (let i: number = row.first; i <= row.last; i++)
        values[i] =
          knots[row.span]! +
          (knots[row.span + 1]! - knots[row.span]!) *
            row.parameters[i - row.first]!;
    values[0] = 0;
    values[values.length - 1] = 1;
    if (
      values.some(
        (value: number, i: number): boolean =>
          i > 0 && value <= values[i - 1]!,
      )
    )
      return refuse(
        `$input.sides[${side}]`, values,
        "Accepted boundary fit parameters are not a strictly ordered chart",
      );
    curves.push(fitted);
    registrations.push(values);
    partitions.push(knots);
  }
  const fixed: Map<number, IFitFixedEntry> = new Map();
  for (const [side, ids] of input.sides.entries())
    for (const [i, vertex] of ids.entries()) {
      const value: number = registrations[side]![i]!,
        pair: [number, number] =
          side === 0
            ? [value, 0]
            : side === 1
              ? [1, value]
              : side === 2
                ? [value, 1]
                : [0, value];
      const previous: IFitPrevious | undefined = fixed.get(vertex);
      if (previous && (previous.u !== pair[0] || previous.v !== pair[1]))
        return refuse(`$input.sides[${side}][${i}]`, { vertex, previous, current: pair }, "Boundary paths disagree at a private chart corner");
      fixed.set(vertex, { vertex, u: pair[0], v: pair[1] });
    }
  const mapped: ReturnType<typeof parameterizeRecoveryChart> = parameterizeRecoveryChart({
    vertices: input.verticesMm.length,
    triangles: input.triangles,
    fixed: [...fixed.values()],
    tolerance: 1e-10,
    maxIterations: input.maxIterations,
  });
  if (!mapped.success) return { ...mapped, value: null };
  const map: IAutoMovieRecoveryChartMap.IResult = mapped.value;
  const maximumRows: number = input.maxObservationRows ?? 250_000,
    maximumRefinements: number = input.maxRefinements ?? 4;
  if (maximumRows < 49 || maximumRefinements < 0)
    return refuse(
      maximumRows < 49 ? "$input.maxObservationRows" : "$input.maxRefinements",
      maximumRows < 49 ? maximumRows : maximumRefinements,
      "Area-observation and refinement budgets are required",
    );
  const fitted: ReturnType<typeof fitRecoveryChartLeaf> = fitRecoveryChartLeaf({
    name: input.name,
    verticesMm: input.verticesMm,
    triangles: input.triangles,
    parameters: map.parameters,
    curves,
    knots: [partitions[0]!, partitions[1]!, partitions[2]!, partitions[3]!],
    toleranceMm: input.toleranceMm,
    maxPatches: input.maxPatches,
    maxIterations: input.maxIterations,
    maxObservationRows: maximumRows,
    maxRefinements: maximumRefinements,
    physicalGradientLengthMm: input.physicalGradientLengthMm,
  });
  if (!fitted.success && fitted.value === null) return { ...fitted, value: null };
  const value: IAutoMovieRecoveryChartSurface.IFitResult = {
    ...fitted.value!,
    boundary: curves,
    map,
    partition: {
      u: [...new Set([...partitions[0]!, ...partitions[2]!])].sort(
        (a: number, b: number): number => a - b,
      ),
      v: [...new Set([...partitions[1]!, ...partitions[3]!])].sort(
        (a: number, b: number): number => a - b,
      ),
    },
    continuity: "C0-only",
  };
  return { ...fitted, value };
}

interface IFitAcceptedItem {
  span: number;
  first: number;
  last: number;
  parameters: readonly number[];
}

interface IFitFixedEntry {
  vertex: number;
  u: number;
  v: number;
}

interface IFitPrevious {
  vertex: number;
  u: number;
  v: number;
}
