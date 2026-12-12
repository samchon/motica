import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieConstructionOutlineRange,
  IAutoMovieNaturalCubicSpline,
  IAutoMovieViewHermite,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieEngineConstructionRelativeTolerance } from "../../../geometry/AutoMovieEngineConstructionRelativeTolerance";
import { lowerFactor } from "./lowerFactor";

/** Admit normalized source jets and an optional scalar hull bound. */
export function create(
  spline: IAutoMovieNaturalCubicSpline,
  knots: readonly IAutoMovieViewPart.IKnot[],
  range: IAutoMovieConstructionOutlineRange | undefined,
): IAutoMovieResult<IAutoMovieViewHermite.ICurve, IAutoMovieGeometryError, null> {
  const { xs, ys, curvatures }: IAutoMovieNaturalCubicSpline = spline;
  const n: number = xs.length;
  const span: number = xs[n - 1]! - xs[0]!;
  const first: number[] = [];
  const second: number[] = [];
  if (span <= 0)
    return refuseGeometry("surface", "normalized source jets need a positive whole parameter span");
  if (
    range !== undefined &&
    range.minimum !== null &&
    range.maximum !== null &&
    range.minimum > range.maximum
  )
    return refuseGeometry("surface", "source range needs ordered bounds or null unbounded sides");
  const minimum: number = range?.minimum ?? -Infinity;
  const maximum: number = range?.maximum ?? Infinity;
  const allowance: number =
    AutoMovieEngineConstructionRelativeTolerance *
    Math.max(
      ...ys.map(Math.abs),
      ...[minimum, maximum]
        .filter((bound: number): boolean => Math.abs(bound) !== Infinity)
        .map(Math.abs),
    );
  for (let i: number = 0; i < n; i++) {
    if (ys[i]! < minimum - allowance || ys[i]! > maximum + allowance)
      return refuseGeometry("surface", `source knot ${knots[i]!.site}=${ys[i]} is outside its declared range [${minimum}, ${maximum}]`);
    const k: number = i + 1 < n ? i : i - 1;
    const h: number = xs[k + 1]! - xs[k]!;
    const natural: number =
      (ys[k + 1]! - ys[k]!) / h -
      (h * (2 * curvatures[k]! + curvatures[k + 1]!)) / 6 +
      (i + 1 < n ? 0 : (h * (curvatures[k]! + curvatures[k + 1]!)) / 2);
    const jet: IAutoMovieViewPart.IKnot["jet"] = knots[i]!.jet;
    first.push(
      jet?.first === null || jet?.first === undefined
        ? natural
        : jet.first / span,
    );
    second.push(
      jet?.second === null || jet?.second === undefined
        ? curvatures[i]!
        : jet.second / span / span,
    );
  }
  for (let i: number = 0; range !== undefined && i < n; i++) {
    // The parameter jets are multiplied before the control arithmetic;
    // recheck that actual arithmetic rather than assuming associativity.
    const inside = (f: number): boolean => {
      for (const sign of [-1, 1]) {
        const neighbour: number = i + sign;
        if (neighbour < 0 || neighbour >= n) continue;
        const h: number = Math.abs(xs[neighbour]! - xs[i]!);
        const m: number = first[i]! * f;
        const a: number = second[i]! * f;
        const controls: number[] = [
          ys[i]! + (sign * h * m) / 5,
          ys[i]! + (sign * 2 * h * m) / 5 + (h * (h * a)) / 20,
        ];
        if (
          !controls.every(
            (v: number): boolean => v >= minimum && v <= maximum,
          )
        )
          return false;
      }
      return true;
    };
    const authored: boolean =
      knots[i]!.jet !== undefined &&
      (knots[i]!.jet!.first !== null || knots[i]!.jet!.second !== null);
    // An authored jet is never scaled, so its actual controls alone decide;
    // the quotient bound below can round under one while they lie in range.
    if (authored) {
      if (!inside(1))
        return refuseGeometry("surface", `source knot ${knots[i]!.site}: authored jet has no admitted range control hull; this sufficient hull refusal does not prove an actual curve violation`);
      continue;
    }
    const displacement: number[] = [];
    for (const sign of [-1, 1]) {
      const neighbour: number = i + sign;
      if (neighbour < 0 || neighbour >= n) continue;
      const h: number = Math.abs(xs[neighbour]! - xs[i]!);
      displacement.push(
        (sign * h * first[i]!) / 5,
        (sign * 2 * h * first[i]!) / 5 + (h * (h * second[i]!)) / 20,
      );
    }
    let factor: number = 1;
    for (const d of displacement)
      factor = Math.min(
        factor,
        d > 0 ? (maximum - ys[i]!) / d : d < 0 ? (minimum - ys[i]!) / d : 1,
      );
    for (let step: number = 0; !inside(factor) && step < 64; step++)
      factor = lowerFactor(factor);
    if (!inside(factor))
      return refuseGeometry("surface", `source knot ${knots[i]!.site}: parameter jets have no representable in-range control hull within 64 inward binary64 steps`);
    first[i] = first[i]! * factor;
    second[i] = second[i]! * factor;
  }
  const coefficients: number[][] = [];
  for (let i: number = 0; i + 1 < n; i++) {
    const h: number = xs[i + 1]! - xs[i]!;
    const c1: number = h * first[i]!;
    const c2: number = (h * (h * second[i]!)) / 2;
    const a: number = ys[i + 1]! - ys[i]! - c1 - c2;
    const b: number = h * first[i + 1]! - c1 - 2 * c2;
    const c: number = h * (h * second[i + 1]!) - 2 * c2;
    const polynomial: number[] = [
      c1,
      c2,
      10 * a - 4 * b + c / 2,
      -15 * a + 7 * b - c,
      6 * a - 3 * b + c / 2,
    ];
    coefficients.push(polynomial);
  }
  return {
    success: true,
    value: { xs, ys, first, second, coefficients },
  };
}
