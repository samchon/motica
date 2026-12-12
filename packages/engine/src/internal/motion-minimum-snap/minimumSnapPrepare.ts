import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../math/AutoMovieEngineKeyframeSearch";
import type { AutoMovieEngineMotionMinimumSnap } from "../../motion/AutoMovieEngineMotionMinimumSnap";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { ZERO } from "../vectors/vector3/ZERO";
import type { ISpan } from "./ISpan";
import { fit } from "./fit";
import { precision } from "./precision";
import { prepareSegment as prepareSegmentInternal } from "./prepareSegment";

/**
 * Prepare the least-snap trajectory through the authored key states.
 */
export function minimumSnapPrepare(
  keys: readonly AutoMovieEngineMotionMinimumSnap.IKey[],
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionMinimumSnap.IPrepared, never>
  | IKernelRefusal<AutoMovieEngineMotionMinimumSnap.RefusalKind> {
  if (keys.length < 2)
    return {
      success: false,
      type: "keys",
      axis: "keys",
      value: keys.length,
      feasible: { type: "range", minimum: 2, maximum: null, unit: "keys" },
      fix: "Give at least two keys.",
    };
  const times: number[] = [];
  for (const key of keys) {
    const previous: number | undefined = times[times.length - 1];
    if (previous !== undefined && key.time <= previous)
      return {
        success: false,
        type: "seconds",
        axis: `keys[${times.length}].time`,
        value: key.time,
        feasible: null,
        fix: `Move the key strictly after ${previous} seconds.`,
      };
    times.push(key.time);
  }

  const durations: number[] = [];
  let shortest: number = Infinity;
  for (let index: number = 1; index < times.length; ++index) {
    const duration: number = times[index]! - times[index - 1]!;
    durations.push(duration);
    shortest = Math.min(shortest, duration);
  }
  const spans: ISpan[] = [];
  for (const [index, duration] of durations.entries()) {
    const inverse: number = 1 / duration;
    const weight: number = (shortest / duration) ** 7;
    const square: number = duration * duration;
    const cube: number = square * duration;
    // The cost weight can underflow and the cost scale can overflow.
    if (weight === 0 || cube + inverse ** 4 === Infinity)
      return precision(
        `keys[${index + 1}].time`,
        duration,
        "Use key intervals closer to one second and to each other.",
      );
    const from: IAutoMovieVector3 = keys[index]!.position;
    const to: IAutoMovieVector3 = keys[index + 1]!.position;
    spans.push({
      inverse,
      weight,
      scales: [1, duration, square, cube],
      displacement: { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z },
    });
  }

  const fixed: (IAutoMovieVector3 | undefined)[] = keys.flatMap(
    (key: AutoMovieEngineMotionMinimumSnap.IKey, index: number): (IAutoMovieVector3 | undefined)[] => [
      key.position,
      key.velocity ??
        (index === 0 || index === keys.length - 1 ? ZERO : undefined),
      key.acceleration,
      undefined,
    ],
  );
  const derivatives: IAutoMovieVector3[] | null = fit(spans, fixed);
  if (derivatives === null)
    return precision(
      "keys",
      keys.length,
      "Use more even key spacing or reduce the magnitudes of the key states.",
    );
  const segments: ((t: number) => AutoMovieEngineMotionMinimumSnap.IState)[] = [];
  for (const [index, span] of spans.entries()) {
    const segment: ((t: number) => AutoMovieEngineMotionMinimumSnap.IState) | null = prepareSegmentInternal(
      span,
      derivatives.slice(index * 4, index * 4 + 8),
      times[index]!,
      index === spans.length - 1 ? times[index + 1]! : undefined,
    );
    if (segment === null)
      return precision(
        `keys[${index + 1}].time`,
        durations[index]!,
        "Use wider key spacing or reduce the magnitudes of the key states.",
      );
    segments.push(segment);
  }
  const start: number = times[0]!;
  const end: number = times[times.length - 1]!;
  const first: (t: number) => AutoMovieEngineMotionMinimumSnap.IState = segments[0]!;
  const last: (t: number) => AutoMovieEngineMotionMinimumSnap.IState = segments[segments.length - 1]!;
  const locate: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareSegment(
      times.length,
      (index: number): number => times[index]!,
      "next",
    );
  return {
    success: true,
    value: {
      start,
      end,
      at: (t: number): AutoMovieEngineMotionMinimumSnap.IState => {
        if (t <= start) return first(start);
        if (t >= end) return last(end);
        return segments[locate(t)]!(t);
      },
    },
  };
}
