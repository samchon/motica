import {
  type IAutoMovieConstraintError,
  IAutoMovieDrivenCurve,
  IAutoMovieDrivenCurvePoint,
} from "@automovie/interface";

import { prepareFirstAtOrAfter } from "../../keyframes/keyframeSearch";
import { deferPreparation } from "./deferPreparation";

/** Prepare fixed driven keys and spans, deferring an invalid curve to use. */
export function prepareEvaluateDrivenCurve(
  curve: IAutoMovieDrivenCurve,
): (source: number | undefined) => number {
  const prepared = deferPreparation(() => {
    const [first] = drivenCurveFindings(curve, "$input.curve");
    if (first !== undefined) throw new Error(first.reason);
    const { points } = curve;
    const from = points[0]!.source;
    const initial = points[0]!.output;
    const final = points[points.length - 1]!.output;
    const spans = points.slice(1).map(({ source, output }, i) => {
      const before = points[i]!;
      const span = source - before.source;
      const change = output - before.output;
      const start = before.source;
      const value = before.output;
      return {
        source,
        read: (x: number) => value + change * ((x - start) / span),
      };
    });
    const next = prepareFirstAtOrAfter(spans.length, (i) => spans[i]!.source);
    return (source: number | undefined): number => {
      const x = source ?? from;
      if (x <= from) return initial;
      return spans[next(x)]?.read(x) ?? final;
    };
  });
  return (source) => prepared()(source);
}

/** Locate unusable keys in a curve before preparing its interpolation spans. */
export function drivenCurveFindings(
  curve: IAutoMovieDrivenCurve,
  path: string,
): readonly IAutoMovieConstraintError[] {
  if (curve.points.length === 0)
    return [{
      domain: "constraint",
      kind: "range",
      severity: "error",
      path: `${path}.points`,
      value: curve.points,
      expected: "At least one driven curve point.",
      reason: "driven driver curve.points must contain at least one point",
      fix: "Supply the curve's source and output keys.",
    }];

  const errors: IAutoMovieConstraintError[] = [];
  let previousSource: number | null = null;
  for (let i: number = 0; i < curve.points.length; ++i) {
    const point: IAutoMovieDrivenCurvePoint = curve.points[i]!;
    if (previousSource !== null && point.source <= previousSource)
      errors.push({
        domain: "constraint",
        kind: "temporal",
        severity: "error",
        path: `${path}.points[${i}].source`,
        value: point.source,
        expected: "Each source key strictly exceeds its predecessor.",
        reason: `driven driver curve.points source values must be strictly increasing, but point ${i} was ${point.source} after ${previousSource}`,
        fix: "Order the curve by source value and resolve duplicate sources.",
      });
    previousSource = point.source;
  }
  return errors;
}
