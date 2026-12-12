import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";

/** Place the selected public course on the authored climb clock. */
export function climbCourse(
  context: IAutoMovieMotionHumanActionContext,
  route: IAutoMovieMotionHumanBase.IClimbRoute,
  seconds: number,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"climb">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "climb", length: seconds, fixed: true, event: false }],
    });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const base: ReturnType<typeof AutoMovieMotionHumanBase.climb<"climb">> =
    AutoMovieMotionHumanBase.climb(context, { phases, route, start: "start", end: "end" });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: !base.success && base.value !== null
      ? { end: base.value.end, events: (): [] => [] }
      : phases,
    base,
    parts: [],
  }), clock);
}
