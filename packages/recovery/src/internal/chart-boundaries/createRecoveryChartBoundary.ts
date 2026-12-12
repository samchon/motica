import type {
  AutoMovieCubicBezierControls3,
  AutoMovieVector3Tuple,
  IAutoMovieCubicBezierCurve64,
  IAutoMoviePolylineFit,
  IAutoMovieRecoveryChartBoundary,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";
import { fitRecoveryBezierPolyline } from "../polyline-fitting/fitRecoveryBezierPolyline";
import { isReversedRecoveryWord } from "./isReversedRecoveryWord";

/** Create a boundary owner for one fit policy in millimetres. */
export function createRecoveryChartBoundary(
  policy: IAutoMovieRecoveryChartBoundary.IPolicy,
): IAutoMovieRecoveryChartBoundary.IResult {
  type Value = {
    id: string;
    points: readonly Readonly<AutoMovieVector3Tuple>[];
    fit: IAutoMoviePolylineFit;
    parameters: number[];
    knots: number[];
    canonicalIntervals: readonly number[];
  };
  interface IBoundaryTrieNode {
    readonly children: Map<string, IBoundaryTrieNode>;
    value?: Value;
  }
  const root: IBoundaryTrieNode = { children: new Map() };
  let registrySize: number = 0;
  function findBoundaryNode(
    word: readonly string[],
    reversed: boolean,
    create: boolean,
  ): IBoundaryTrieNode | undefined {
    let node: IBoundaryTrieNode = root;
    const last: number = word.length - 1;
    for (let step: number = 0; step < word.length; ++step) {
      const part: string = word[reversed ? last - step : step]!;
      let next: IBoundaryTrieNode | undefined = node.children.get(part);
      if (next === undefined) {
        if (!create) return undefined;
        next = { children: new Map() };
        node.children.set(part, next);
      }
      node = next;
    }
    return node;
  }
  const corners: Map<string, IRecoveryChartBoundaryCornersEntry> = new Map();
  if (policy.cornerDegrees <= 0 || policy.cornerDegrees >= 180)
    throw new Error(
      "Boundary corner policy must lie strictly between zero and 180 degrees",
    );
  const get: IAutoMovieRecoveryChartBoundary.IResult["get"] = (
    word: readonly string[],
    pointsMm: readonly Readonly<AutoMovieVector3Tuple>[],
  ): ReturnType<IAutoMovieRecoveryChartBoundary.IResult["get"]> => {
    function refuse(path: string, observed: unknown, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
      return refuseRecoveryAdmission(
        path, observed,
        "A complete private boundary with consistent physical observations and strict normalized phases.",
        reason,
        "Supply consistent private identities and distinct neighboring physical observations.",
      );
    }
    const length: number = word.length;
    if (
      length !== pointsMm.length ||
      length < 2 ||
      word.some((id: string): boolean => !id)
    )
      return refuse(
        "$input.word", { word, observationCount: pointsMm.length },
        "A complete private boundary word and physical observations are required",
      );
    const reversed: boolean = isReversedRecoveryWord(word);
    const last: number = length - 1;
    for (const i of [0, last]) {
      const id: string = word[i]!;
      const observed: Readonly<AutoMovieVector3Tuple> = pointsMm[i]!;
      const previous: Readonly<AutoMovieVector3Tuple> | undefined =
        corners.get(id)?.point ?? (i === last && word[0] === id ? pointsMm[0] : undefined);
      if (
        previous &&
        (previous[0] !== observed[0] || previous[1] !== observed[1] || previous[2] !== observed[2])
      )
        return refuse(
          `$input.pointsMm[${i}]`, { id, previous, observed },
          "One private corner identity has conflicting physical observations",
        );
    }
    function registerCorner(i: number): string {
      const id: string = word[i]!;
      const corner: IRecoveryChartBoundaryCornersEntry = corners.get(id) ?? {
        id: `corner.${corners.size}`,
        point: pointsMm[i]!,
      };
      corners.set(id, corner);
      return corner.id;
    }
    let value: Value | undefined = findBoundaryNode(
      word,
      reversed,
      false,
    )?.value;
    if (value !== undefined) {
      for (let step: number = 0; step < length; ++step) {
        const stored: Readonly<AutoMovieVector3Tuple> = value.points[step]!;
        const incoming: Readonly<AutoMovieVector3Tuple> =
          pointsMm[reversed ? last - step : step]!;
        if (
          stored[0] !== incoming[0] ||
          stored[1] !== incoming[1] ||
          stored[2] !== incoming[2]
        )
          return refuse(
            `$input.pointsMm[${reversed ? last - step : step}]`, { stored, incoming },
            "One private boundary identity has conflicting physical observations",
          );
      }
    }
    if (!value) {
      const points: Readonly<AutoMovieVector3Tuple>[] = reversed
        ? [...pointsMm].reverse()
        : [...pointsMm];
      const corners: number[] = [],
        accepted: IRecoveryChartBoundaryAcceptedItem[] = [];
      for (let i: number = 1; i + 1 < points.length; i++) {
        const a: number[] = points[i]!.map(
          (x: number, k: number): number => x - points[i - 1]![k]!,
        ),
          b: number[] = points[i + 1]!.map(
            (x: number, k: number): number => x - points[i]![k]!,
          );
        const denominator: number = Math.hypot(...a) * Math.hypot(...b);
        // Detects overflow of this code's own arithmetic, so no NaN reaches the solvers.
        if (denominator <= 0 || denominator === Infinity)
          return refuse(
            `$input.pointsMm[${reversed ? last - i : i}]`, { adjacentLengthProduct: denominator },
            "A private boundary observation edge is collapsed or unrepresentable",
          );
        const cosine: number =
          a.reduce(
            (sum: number, x: number, k: number): number => sum + x * b[k]!,
            0,
          ) / denominator;
        if (
          (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI >=
          policy.cornerDegrees
        )
          corners.push(i);
      }
      const id: string = `boundary.${registrySize}`;
      const fitted: ReturnType<typeof fitRecoveryBezierPolyline> = fitRecoveryBezierPolyline(
          {
            name: id,
            pointsMm: points,
            closed: false,
            corners,
            toleranceMm: policy.toleranceMm,
            maxSpans: policy.maxSpans,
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
      if (!fitted.success)
        return {
          ...fitted,
          value: null,
          errors: fitted.errors.map((finding): IAutoMovieRecoveryError.IAdmission => {
            const index: RegExpMatchArray | null = finding.path.match(/^\$input\.pointsMm\[(\d+)\]$/);
            return index !== null && reversed
              ? { ...finding, path: `$input.pointsMm[${last - Number(index[1])}]` }
              : finding;
          }),
        };
      const fit: IAutoMoviePolylineFit = fitted.value;
      const total: number = fit.curve.phaseIntervals.reduce(
        (sum: number, width: number): number => sum + width,
        0,
      ),
        knots: number[] = [0];
      for (const width of fit.curve.phaseIntervals)
        knots.push(knots.at(-1)! + width / total);
      knots[knots.length - 1] = 1;
      const parameters: number[] = new Array(points.length).fill(NaN);
      for (const row of accepted)
        for (let i: number = row.first; i <= row.last; i++)
          parameters[i] =
            knots[row.span]! +
            (knots[row.span + 1]! - knots[row.span]!) *
              row.parameters[i - row.first]!;
      parameters[0] = 0;
      parameters[parameters.length - 1] = 1;
      if (
        parameters.some(
          (x: number, i: number): boolean => i > 0 && x <= parameters[i - 1]!,
        )
      )
        return refuse(
          "$input.pointsMm", parameters,
          "The canonical boundary correspondence is not a strict normalized chart",
        );
      const canonicalIntervals: number[] = knots
        .slice(1)
        .map((end: number, i: number): number => end - knots[i]!);
      value = { id, points, fit, parameters, knots, canonicalIntervals };
      findBoundaryNode(word, reversed, true)!.value = value;
      ++registrySize;
    }
    const knots: number[] = reversed
      ? [...value.knots].reverse().map((x: number): number => 1 - x)
      : [...value.knots];
    const curve: IAutoMovieCubicBezierCurve64 = {
      ...value.fit.curve,
      phaseUnit: "normalized",
      phaseIntervals: reversed
        ? knots
            .slice(1)
            .map((end: number, i: number): number => end - knots[i]!)
        : [...value.canonicalIntervals],
      spans: reversed
        ? [...value.fit.curve.spans]
            .reverse()
            .map(
              (
                span: AutoMovieCubicBezierControls3,
              ): AutoMovieCubicBezierControls3 => [
                span[3],
                span[2],
                span[1],
                span[0],
              ],
            )
        : value.fit.curve.spans,
    };
    const canonicalCurve: IAutoMovieCubicBezierCurve64 = {
      ...value.fit.curve,
      phaseUnit: "normalized",
      phaseIntervals: [...value.canonicalIntervals],
    };
    return {
      success: true,
      value: {
        id: value.id,
        reversed,
        corners: [registerCorner(0), registerCorner(last)],
        fit: { ...value.fit, curve },
        parameters: reversed
          ? [...value.parameters].reverse().map((x: number): number => 1 - x)
          : [...value.parameters],
        knots,
        canonicalCurve,
        canonicalKnots: [...value.knots],
      },
    };
  };
  return { get, size: (): number => registrySize };
}

interface IRecoveryChartBoundaryCornersEntry {
  id: string;
  point: Readonly<AutoMovieVector3Tuple>;
}

interface IRecoveryChartBoundaryAcceptedItem {
  span: number;
  first: number;
  last: number;
  parameters: readonly number[];
}
