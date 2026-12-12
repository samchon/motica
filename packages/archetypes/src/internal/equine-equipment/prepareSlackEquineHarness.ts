import {
  AutoMovieEngineMotionCatenary,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { AutoMovieArchetypeEquineDraftPlan } from "../../animals/AutoMovieArchetypeEquineDraftPlan";
import type { IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/**
 * A hooked trace or strap hanging between its two world ends at its fixed
 * length: straight when the ends reach that length and hanging in its
 * catenary when they are closer (`AutoMovieEngineMotionCatenary`).
 * @param length The strap's length, metres; its taut chord.
 * @param count The points laid, ends included, at least two.
 * @param maximumArcLoss Optional maximum difference in metres between the
 * declared arc and the displayed polyline. The initial intervals subdivide
 * where their chords exceed their share of that budget.
 * @returns The points in arc order. Without a loss budget, they are equally
 * spaced. A trace that cannot bridge the span or meet the budget has no line.
 */
export function prepareSlackEquineHarness(
  length: number,
  count: number,
  maximumArcLoss?: number,
): (
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
) => IAutoMovieResult<IAutoMovieVector3[], AutoMovieArchetypeEquineDraftPlan.ITraceError, null> {
  if (maximumArcLoss !== undefined && maximumArcLoss <= 0)
    throw new RangeError("A displayed trace needs a positive arc-loss budget");
  return (from, to) => {
    const chord: number = AutoMovieEngineVector3.distance(from, to);
    // The same rigid placements can differ by a floating-point ulp when
    // their world-frame endpoints are read through different carriers.
    const roundoff: number = 8 * Number.EPSILON * Math.max(length, chord);
    if (chord - length > roundoff)
      return refuseArchetypeOperation({
        kind: "parameter",
        archetype: "horse",
        axis: "length",
        value: length,
        feasible: { kind: "range", minimum: chord, maximum: null, unit: "m" },
        reason: `the trace's endpoints are ${chord} m apart`,
        fix: "Bring the hitch attachments within the trace's fixed length.",
      });
    if (Math.abs(chord - length) <= roundoff) {
      const line: (ratio: number) => IAutoMovieVector3 =
        AutoMovieEngineVector3.prepareLerp(from, to);
      return {
        success: true,
        value: Array.from({ length: count }, (_: unknown, k: number) => line(k / (count - 1))),
      };
    }
    const prepared = AutoMovieEngineMotionCatenary.prepare({ from, to, length });
    if (!prepared.success) return prepared;
    const curve: AutoMovieEngineMotionCatenary.ICurve = prepared.value;
    const equal: IAutoMovieVector3[] = Array.from(
      { length: count },
      (_: unknown, k: number) => curve.point(length * (k / (count - 1))),
    );
    const value: IAutoMovieVector3[] | null = maximumArcLoss === undefined
      ? equal
      : boundTraceArcLoss(curve, equal, maximumArcLoss);
    return value === null
      ? {
          ...refuseArchetypeOperation({
          kind: "articulation", archetype: "horse", axis: "trace", value: maximumArcLoss,
          reason: "The trace's displayed arc needs a representable subdivision.",
          fix: "Place the hitch endpoints where the trace can be sampled to the requested accuracy.",
          location: { point: from },
          }),
          ...(prepared.warnings === undefined ? {} : { warnings: prepared.warnings }),
        }
      : { ...prepared, value };
  };
  /** Subdivide chords against exact, proportionally budgeted arc distances. */
  function boundTraceArcLoss(
    curve: AutoMovieEngineMotionCatenary.ICurve,
    equal: readonly IAutoMovieVector3[],
    maximumLoss: number,
  ): IAutoMovieVector3[] | null {
    const total: number = curve.length;
    if (curve.parameter === 0) {
      // A doubled vertical line may fold between the equally spaced samples.
      const descent: number = AutoMovieEngineVector3.distance(
        equal[0]!,
        curve.lowest,
      );
      const place: number = Math.ceil((descent / total) * (equal.length - 1));
      const points: IAutoMovieVector3[] = [...equal];
      if (
        place > 0 &&
        place < points.length &&
        AutoMovieEngineVector3.distance(points[place - 1]!, curve.lowest) !== 0 &&
        AutoMovieEngineVector3.distance(points[place]!, curve.lowest) !== 0
      )
        points.splice(place, 0, curve.lowest);
      return points;
    }
    const points: IAutoMovieVector3[] = [equal[0]!];
    for (let end: number = 1; end < equal.length; ++end)
      if (!append(
        total * ((end - 1) / (equal.length - 1)),
        total * (end / (equal.length - 1)),
        equal[end - 1]!,
        equal[end]!,
      )) return null;
    return points;

    function append(
      start: number,
      end: number,
      from: IAutoMovieVector3,
      to: IAutoMovieVector3,
    ): boolean {
      const arc: number = end - start;
      const chord: number = AutoMovieEngineVector3.distance(from, to);
      if (arc - chord <= (arc / total) * maximumLoss) {
        points.push(to);
        return true;
      }
      const middle: number = start + arc / 2;
      if (middle === start || middle === end) return false;
      const point: IAutoMovieVector3 = curve.point(middle);
      return append(start, middle, from, point) && append(middle, end, point, to);
    }
  }
}
