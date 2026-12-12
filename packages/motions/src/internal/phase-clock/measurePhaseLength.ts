import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionPhasesAt,
  IAutoMovieMotionPhasesCycleSpan,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import type { IPhaseTimingMeasured } from "./IPhaseTimingMeasured";
import { admitPhaseDuration } from "./admitPhaseDuration";
import { readScaledPhaseLength } from "./readScaledPhaseLength";

/**
 * A length's seconds other than an anchored phase's: as given; the
 * performer's time for an aimed or a free-space movement; or a declared range
 * read at the performer's skill, with every range read. A negative second is
 * refused on its axis.
 *
 * A range drawn again in one sequence, such as each beat of a ladder climb,
 * is another trial of the same quantity: `repeat` numbers it, so each
 * occurrence takes its own instance scatter while the performer's style share
 * stays the same.
 *
 * @param context The action's context.
 * @param axis The length's axis.
 * @param length The length.
 * @param repeat Earlier phases of the sequence that drew the same range.
 * @returns The seconds and the variation reads they made.
 */
export function measurePhaseLength(
  context: IAutoMovieMotionHumanActionContext,
  axis: string,
  length: Exclude<
    IAutoMovieMotionHumanPhases.Length,
    IAutoMovieMotionPhasesCycleSpan | IAutoMovieMotionPhasesAt
  >,
  repeat: number = 0,
): IAutoMovieResult<IPhaseTimingMeasured, IAutoMovieMotionError, null> {
  if (typeof length === "number") return measured(admitPhaseDuration(axis, length));
  if (length.type === "range") {
    const read: IAutoMovieMotionHumanVariation.IQuantified =
      AutoMovieMotionHumanVariation.quantity(context, {
        range: length.range,
        repeat,
      });
    return measured(admitPhaseDuration(axis, read.value), [read.use]);
  }
  if (length.type === "scaled")
    return measured(readScaledPhaseLength(context, axis, length));
  if (length.type === "action-tempo")
    return measured(admitPhaseDuration(axis, length.seconds * (context.tempo ?? 1)));
  const timed: ReturnType<typeof AutoMovieMotionHumanVariation.accuracy> =
    length.type === "aimed"
      ? AutoMovieMotionHumanVariation.accuracy(context, {
          distance: length.reach,
          target: length.target,
        })
      : AutoMovieMotionHumanVariation.transport(context, {
          distance: length.reach,
          target: 0,
        });
  if (!timed.success) return timed;
  return { ...timed, value: { duration: timed.value.duration, uses: timed.value.uses } };

  function measured(
    duration: IAutoMovieResult<number, IAutoMovieMotionError, null>,
    uses: readonly IAutoMovieMotionHumanVariation.IUse[] = [],
  ): IAutoMovieResult<IPhaseTimingMeasured, IAutoMovieMotionError, null> {
    return duration.success ? { ...duration, value: { duration: duration.value, uses } } : duration;
  }
}
