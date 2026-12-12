import type { IAutoMovieMotionClockPhase, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";


/**
 * Phases laid end to end a number of times, for a movement that repeats (a
 * wave, a pump, a key press). Each repetition's phases are numbered from 1:
 * `down` and `up` repeated twice are `down1`, `up1`, `down2`, `up2`.
 * Parameter span: The phases of one repetition, in order.
 * Parameter count: How many repetitions; a positive integer, refused on the
 * `count` axis otherwise.
 * Returns: The phases, for sequence.
 */
export function motionClockRepeat(
  span: readonly IAutoMovieMotionClockPhase[],
  count: number,
): IAutoMovieResult<IAutoMovieMotionClockPhase[], IAutoMovieMotionError, null> {
  const repeated: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", count, {
    kind: "range", unit: "", minimum: 1, maximum: null, whole: true,
  });
  if (!repeated.success) return repeated;
  const value: IAutoMovieMotionClockPhase[] = Array.from(
    { length: count },
    (_: unknown, i: number): IAutoMovieMotionClockPhase[] =>
      span.map(
        (phase: IAutoMovieMotionClockPhase): IAutoMovieMotionClockPhase => ({
          name: `${phase.name}${i + 1}`,
          duration: phase.duration,
        }),
      ),
  ).flat();
  return { ...repeated, value };
}
