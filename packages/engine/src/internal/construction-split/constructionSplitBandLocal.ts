import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieBlendColumn,
  IAutoMovieConstructionLocalScaleMinorant,
  IAutoMovieConstructionSplitBandTrace,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import { createConstructionLocalScaleMinorant } from "../solid-construction/createConstructionLocalScaleMinorant";
import { CONSTRUCTION_SPLIT_BAND_LOCAL_SLOPE } from "./CONSTRUCTION_SPLIT_BAND_LOCAL_SLOPE";
import { CONSTRUCTION_SPLIT_BAND_LOCAL_SMOOTH } from "./CONSTRUCTION_SPLIT_BAND_LOCAL_SMOOTH";
import { constructionSplitBandMonotone } from "./constructionSplitBandMonotone";
import { emitConstructionSplitBandTrace } from "./emitConstructionSplitBandTrace";
import { largestConstructionSplitBand } from "./largestConstructionSplitBand";
import { targetsConstructionSplitBandTrace } from "./targetsConstructionSplitBandTrace";

/**
 * Read each column's ribbon scale, or the refusal for a column with none.
 *
 * The scale field is smooth along the loop and at or below every forward
 * column's largest monotone scale (`factors`). In log scale it is the lower
 * envelope of the targets, each widened by `LOCAL_SLOPE`, smoothed by a
 * periodic `LOCAL_SMOOTH` Gaussian. Where smoothing lifts the field above a
 * column's own scale, that target drops by the excess; a column still
 * failing takes its largest monotone scale below the field, and the field is
 * read again. A `backward` column takes its neighbours' field.
 *
 * Scaling first derivatives by `f` and second by `f^2` reparameterizes a
 * column, so each rail stays G2. Each pass costs O(n^2). After 64 passes
 * changing only above-own goals, the last field takes one uniform
 * attenuation through LocalScaleMinorant and is certified again on the
 * column data, not the interpolation between columns.
 */
export function constructionSplitBandLocal(
  columns: readonly IAutoMovieBlendColumn[],
  backward: readonly number[],
  factors: readonly number[],
  forward: readonly IAutoMovieBlendColumn[],
  trace?: IAutoMovieConstructionSplitBandTrace.Sink,
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  const n: number = columns.length;
  if (forward.length === 0)
    return { success: true, value: columns.map((): number => 1) };
  const turn: number = 2 * Math.PI;
  const own: number[] = columns.map((column: IAutoMovieBlendColumn): number => {
    const i: number = forward.indexOf(column);
    return i < 0 ? Infinity : Math.log(factors[i]!);
  });
  /** Measure the cyclic clock distance between two columns, in radians. */
  function distance(j: number, k: number): number {
    const d: number = Math.abs(j - k) % n;
    return (turn * Math.min(d, n - d)) / n;
  }
  // The targets the envelope is built on: each forward column's own log scale, pushed further down wherever the smoothing still carries
  // the field above the column's own.
  const goal: number[] = [...own];
  let lastField: number[] | null = null;
  let hadPredicate: boolean = false;
  for (let pass: number = 0; pass < 64; ++pass) {
    const observedOwn: IAutoMovieConstructionSplitBandTrace.ITarget[] =
      trace === undefined
        ? []
        : targetsConstructionSplitBandTrace(own, backward);
    const observedGoal: IAutoMovieConstructionSplitBandTrace.ITarget[] =
      trace === undefined
        ? []
        : targetsConstructionSplitBandTrace(goal, backward);
    const adjustments: IAutoMovieConstructionSplitBandTrace.IAdjustment[] =
      [];
    const envelope: number[] = columns.map(
      (_: IAutoMovieBlendColumn, k: number): number =>
        Math.min(
          0,
          ...goal.map(
            (g: number, j: number): number =>
              g + CONSTRUCTION_SPLIT_BAND_LOCAL_SLOPE * distance(j, k),
          ),
        ),
    );
    const smooth: number[] = columns.map(
      (_: IAutoMovieBlendColumn, k: number): number => {
        let [sum, weight]: [number, number] = [0, 0];
        for (let j: number = 0; j < n; ++j) {
          const w: number = Math.exp(
            -((distance(j, k) / CONSTRUCTION_SPLIT_BAND_LOCAL_SMOOTH) ** 2) / 2,
          );
          sum += w * envelope[j]!;
          weight += w;
        }
        return sum / weight;
      },
    );
    const field: number[] = smooth.map((h: number): number => Math.exp(h));
    lastField = field;
    let settled: boolean = true;
    for (const [k, column] of columns.entries()) {
      if (backward.includes(k)) continue;
      if (smooth[k]! > own[k]!) {
        goal[k] = goal[k]! - (smooth[k]! - own[k]!) - 1e-9;
        if (trace !== undefined)
          adjustments.push({
            column: k,
            reason: "above-own",
            goal: goal[k]!,
            lower: null,
          });
        settled = false;
        continue;
      }
      if (constructionSplitBandMonotone(column, field[k]!)) continue;
      hadPredicate = true;
      const lower: number | null = largestConstructionSplitBand(
        column,
        field[k]!,
      );
      if (lower === null) {
        const reason: string =
          "no ribbon scale keeps every column monotone along its chord";
        if (trace !== undefined) {
          emitConstructionSplitBandTrace(trace, {
            kind: "local-pass",
            pass,
            backward: [...backward],
            own: observedOwn,
            goal: observedGoal,
            envelope,
            smooth,
            field,
            adjustments,
            settled: false,
          });
          emitConstructionSplitBandTrace(trace, {
            kind: "refusal",
            stage: "local",
            reason,
            pass,
          });
        }
        return refuseGeometry("construction", reason);
      }
      own[k] = Math.log(lower);
      goal[k] = Math.min(goal[k]!, own[k]!);
      if (trace !== undefined)
        adjustments.push({
          column: k,
          reason: "predicate",
          goal: goal[k]!,
          lower,
        });
      settled = false;
    }
    if (trace !== undefined)
      emitConstructionSplitBandTrace(trace, {
        kind: "local-pass",
        pass,
        backward: [...backward],
        own: observedOwn,
        goal: observedGoal,
        envelope,
        smooth,
        field,
        adjustments,
        settled,
      });
    if (settled) return { success: true, value: field };
  }

  // The original settled returns above keep their exact arithmetic. Only
  // above-own exhaustion can use the last already computed field, with
  // original held factors rather than a reconstructed log inverse.
  if (!hadPredicate && lastField !== null) {
    const backwardSet: Set<number> = new Set(backward);
    const caps: IAutoMovieConstructionLocalScaleMinorant.ICap[] = [];
    let forwardIndex: number = 0;
    for (let index: number = 0; index < columns.length; ++index) {
      if (backwardSet.has(index)) continue;
      caps.push({
        index,
        factor: factors[forwardIndex]!,
        logarithm: own[index]!,
      });
      ++forwardIndex;
    }
    const result: IAutoMovieConstructionLocalScaleMinorant.IResult =
      createConstructionLocalScaleMinorant(
        lastField,
        caps,
        (
          index: number,
          factor: number,
          isForward: boolean,
        ): string | null => {
          const column: IAutoMovieBlendColumn = columns[index]!;
          for (const ribbon of [column.start, column.end]) {
            const first: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(ribbon.first, factor);
            const second: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
              ribbon.second,
              factor * factor,
            );
            if ((isForward || AutoMovieEngineSolidVector.norm(ribbon.first) > 0) && AutoMovieEngineSolidVector.norm(first) <= 0)
              return "a scaled first ribbon vector vanishes";
            if (
              ribbon.second.some(
                (value: number, axis: number): boolean =>
                  value !== 0 && second[axis] === 0,
              )
            )
              return "a nonzero second ribbon component underflows to zero";
          }
          if (isForward && !constructionSplitBandMonotone(column, factor))
            return "the literal forward projected-control predicate refused";
          return null;
        },
      );
    if (trace !== undefined) emitConstructionSplitBandTrace(trace, { kind: "minorant", result });
    if (result.success) return { success: true, value: result.value.field };
    const { stage, index } = result.value;
    const prefix: string = `no smooth ribbon scale: ${stage}${index === null ? "" : " at column " + index}`;
    const reason: string = `${prefix}: ${readGeometryFailureReason(result)}`;
    if (trace !== undefined)
      emitConstructionSplitBandTrace(trace, {
        kind: "refusal",
        stage: "local",
        reason,
        pass: 63,
      });
    return {
      success: false,
      value: null,
      errors: result.errors.map((error): IAutoMovieGeometryError => ({
        ...error,
        reason: `${prefix}: ${error.reason}`,
      })),
      ...(result.warnings === undefined ? {} : { warnings: result.warnings }),
    };
  }
  const reason: string =
    "no smooth ribbon scale keeps every column monotone along its chord";
  if (trace !== undefined)
    emitConstructionSplitBandTrace(trace, { kind: "refusal", stage: "local", reason, pass: 63 });
  return refuseGeometry("construction", reason);
}
