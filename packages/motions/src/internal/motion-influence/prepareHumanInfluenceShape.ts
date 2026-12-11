import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieMotionPhases, IAutoMovieResult } from "@automovie/interface";

import type { IHumanInfluenceShapeKey } from "./IHumanInfluenceShapeKey";
import { prepareHumanInfluenceQuintic } from "./prepareHumanInfluenceQuintic";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * A scalar keyed at instants: the first value until the first key, the last
 * from the last key, minimum-jerk between consecutive keys, each key's second
 * resolved once; refused with no key or with a key before the one listed
 * before it.
 */
export function prepareHumanInfluenceShape<Instant extends string>(
  at: (instant: Instant) => number,
  spec: IAutoMovieMotionPhases.IShape<Instant>,
): IAutoMovieResult<(t: number) => number, IAutoMovieMotionError, null> {
  if (spec.keys.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "keys",
      value: 0,
      feasible: { kind: "range", minimum: 1, maximum: null, unit: "", whole: true },
      reason: "a shape has no key",
      fix: "give the shape at least one value at an instant",
    });
  const keys: IHumanInfluenceShapeKey[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const [i, key] of spec.keys.entries()) {
    const time: number = at(key.time);
    const before: number | undefined = keys[i - 1]?.time;
    if (before !== undefined && time < before)
      errors.push(toHumanMotionError({
        kind: "parameter",
        axis: `keys[${i}].time`,
        value: key.time,
        feasible: {
          kind: "range",
          minimum: before,
          maximum: null,
          unit: "s",
        },
        reason: `"${key.time}" falls at ${time} s, before the key listed before it at ${before} s`,
        fix: "list the keys in the order their instants fall",
      }));
    keys.push({ time, value: key.value, stops: key.through === false });
  }
  if (errors.length > 0) return { success: false, value: null, errors };
  // Each key's rate: 0 at the ends, at a turning point, beside a tie or a
  // step, and where the author stops; otherwise the weighted harmonic mean of
  // the two secants (Fritsch and Butland 1984), which keeps every span within
  // its two keys.
  const rates: readonly number[] = keys.map(
    (key: IHumanInfluenceShapeKey, i: number): number => {
      if (i === 0 || i === keys.length - 1 || key.stops) return 0;
      const before: IHumanInfluenceShapeKey = keys[i - 1]!;
      const after: IHumanInfluenceShapeKey = keys[i + 1]!;
      const h0: number = key.time - before.time;
      const h1: number = after.time - key.time;
      if (h0 <= 0 || h1 <= 0) return 0;
      const d0: number = (key.value - before.value) / h0;
      const d1: number = (after.value - key.value) / h1;
      if (d0 * d1 <= 0) return 0;
      const w0: number = 2 * h1 + h0;
      const w1: number = h1 + 2 * h0;
      return (w0 + w1) / (w0 / d0 + w1 / d1);
    },
  );
  const spans: readonly ((u: number) => number)[] = keys
    .slice(1)
    .map((after: IHumanInfluenceShapeKey, i: number): ((u: number) => number) => {
      const before: IHumanInfluenceShapeKey = keys[i]!;
      return prepareHumanInfluenceQuintic(
        before.value,
        after.value,
        rates[i]!,
        rates[i + 1]!,
        after.time - before.time,
      );
    });
  function timeAt(index: number): number {
    return keys[index]!.time;
  }
  const after: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(keys.length, timeAt);
  function sample(t: number): number {
    // The last key at or before the second; the first when none is.
    const i: number = Math.max(0, after(t) - 1);
    const { time, value }: IHumanInfluenceShapeKey = keys[i]!;
    return i + 1 === keys.length || t <= time
      ? value
      : spans[i]!((t - time) / (timeAt(i + 1) - time));
  }
  return { success: true, value: sample };
}
