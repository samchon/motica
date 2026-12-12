import type {
  IAutoMovieMotionInterval,
  IAutoMovieMotionLinearSpeedBound,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieEngineMotionBound } from "../../geometry/AutoMovieEngineMotionBound";
import { AutoMovieEngineKeyframeSearch } from "../../math/AutoMovieEngineKeyframeSearch";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import type { IAutoMovieEngineKernelError } from "../../motion/IAutoMovieEngineKernelError";
import {
  MOTION_KEY_ZERO,
  addMotionKeyFractions,
  compareMotionKeyFractions,
  divideMotionKeyFractions,
  multiplyMotionKeyFractions,
  roundMotionKeyFraction,
  subtractMotionKeyFractions,
  toMotionKeyFraction,
  type IMotionKeyFraction,
} from "../exact-polynomials/motionKeyFraction";
import { admitKernelResult } from "../validation-shared/admitKernelResult";
import type { ISpan } from "./ISpan";
import { admitMotionSpeedSpans } from "./admitMotionSpeedSpans";
import { motionCoverageRefusal as refuse } from "./motionCoverageRefusal";

/** Prepares the exact integral of contiguous material speed bounds. */
export function prepareMotionTravel(
  bounds: readonly IAutoMovieMotionLinearSpeedBound[],
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionBound.IPrepared, never>
  | IKernelRefusal<"coverage"> {
  const admitted = admitMotionSpeedSpans(bounds);
  if (!admitted.success) return admitted;
  const { start, end }: IAutoMovieMotionInterval = admitted.value;
  let prefix: IMotionKeyFraction = MOTION_KEY_ZERO;
  const spans: ISpan[] = [];
  const ends: number[] = [];
  const speeds: number[] = [];
  for (const bound of bounds) {
    const spanStart: IMotionKeyFraction = toMotionKeyFraction(bound.start);
    const speed: IMotionKeyFraction = toMotionKeyFraction(bound.speed);
    const endPrefix: IMotionKeyFraction = addMotionKeyFractions(
      prefix,
      multiplyMotionKeyFractions(
        speed,
        subtractMotionKeyFractions(toMotionKeyFraction(bound.end), spanStart),
      ),
    );
    spans.push({ start: spanStart, speed, prefix, endPrefix });
    speeds.push(bound.speed);
    ends.push(bound.end);
    prefix = endPrefix;
  }
  const after: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      ends.length,
      (i: number): number => ends[i]!,
    );
  const firstEnd: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
      ends.length,
      (i: number): number => ends[i]!,
    );

  function integral(t: number): IMotionKeyFraction {
    if (t === end) return prefix;
    const span: ISpan = spans[after(t)]!;
    return addMotionKeyFractions(
      span.prefix,
      multiplyMotionKeyFractions(
        span.speed,
        subtractMotionKeyFractions(toMotionKeyFraction(t), span.start),
      ),
    );
  }

  function prepareWindow(
    interval: IAutoMovieMotionInterval,
  ): IAutoMovieResult<AutoMovieEngineMotionBound.IWindow, IAutoMovieEngineKernelError<"coverage">, null> {
    const { start: from, end: to }: IAutoMovieMotionInterval = interval;
    if (from < start || from > end) return admitKernelResult(refuse("interval.start", from));
    if (to < from || to > end) return admitKernelResult(refuse("interval.end", to));
    const first: number = Math.min(after(from), spans.length - 1);
    const last: number = from === to ? first : firstEnd(to);
    const origin: IMotionKeyFraction = integral(from);
    const limit: IMotionKeyFraction = from === to ? origin : integral(to);
    let speed: number = 0;
    for (let i: number = first; i <= last; ++i)
      speed = Math.max(speed, speeds[i]!);

    function travel(a: number, b: number): number | undefined {
      if (a < from || b < a || b > to) return undefined;
      if (a === b) return 0;
      return roundMotionKeyFraction(
        subtractMotionKeyFractions(
          b === to ? limit : integral(b),
          a === from ? origin : integral(a),
        ),
        1,
      );
    }

    // FCL's distance / motion-bound step, inverted across the prepared spans.
    // Use exact prefixes so cancellation cannot skip an equality at a knot.
    function advance(t: number, gap: number): number | undefined {
      if (t < from || t > to) return undefined;
      if (gap <= 0) return t;
      if (gap === Infinity) return Infinity;
      const target: IMotionKeyFraction = addMotionKeyFractions(
        t === from ? origin : integral(t),
        toMotionKeyFraction(gap),
      );
      if (compareMotionKeyFractions(target, limit) > 0) return Infinity;
      let low: number = after(t);
      let high: number = last;
      while (low < high) {
        const middle: number = low + Math.floor((high - low) / 2);
        if (compareMotionKeyFractions(spans[middle]!.endPrefix, target) < 0)
          low = middle + 1;
        else high = middle;
      }
      const span: ISpan = spans[low]!;
      const candidate: number = roundMotionKeyFraction(
        addMotionKeyFractions(
          span.start,
          divideMotionKeyFractions(
            subtractMotionKeyFractions(target, span.prefix),
            span.speed,
          ),
        ),
        -1,
      );
      return candidate > t ? candidate : undefined;
    }

    return {
      success: true,
      value: { interval: { start: from, end: to }, speed, travel, advance },
    };
  }

  return { success: true, value: { interval: { start, end }, prepareWindow } };
}
