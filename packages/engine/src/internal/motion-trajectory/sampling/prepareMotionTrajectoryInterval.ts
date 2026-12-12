import { AutoMovieEngineKeyframeSearch } from "../../../math/AutoMovieEngineKeyframeSearch";
import type { IMotionTrajectoryDenseStep } from "./IMotionTrajectoryDenseStep";
import type { IMotionTrajectoryIntervalResult } from "./IMotionTrajectoryIntervalResult";

/**
 * Locate one completed dense interval for the full and quaternion-only readers.
 * Parameter t0: The held left endpoint, seconds.
 * Parameter t1: The held right endpoint, seconds.
 * Parameter steps: Completed forward steps, sorted by their actual start times.
 * Returns: An integration-free reader of `t` seconds. A held right
 * end or NaN returns undefined.
 */
export function prepareMotionTrajectoryInterval(
  t0: number,
  t1: number,
  steps: readonly IMotionTrajectoryDenseStep[],
): (t: number) => IMotionTrajectoryIntervalResult | undefined {
  if (steps.length === 0) return () => undefined;
  // A segment per step: the last key is only its end.
  const locate: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareSegment(
      steps.length + 1,
      (index: number): number => steps[index]!.time,
      "next",
    );
  return (t: number): IMotionTrajectoryIntervalResult | undefined => {
    if (!(t < t1)) return undefined;
    const held: number = Math.max(t0, t);
    const index: number = locate(held);
    const step: IMotionTrajectoryDenseStep = steps[index]!;
    return { index, u: (held - step.time) / step.h };
  };
}
