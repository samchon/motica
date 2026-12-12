import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanBearing,
  AutoMovieMotionHumanPhases,
} from "../../authoring";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";

/**
 * Read the live pressing frame over the casualty's chest response window.
 *
 * @see https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-basic-life-support-
 */
export function prepareHumanCprChestResponse(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTasks.ICprChestResponse>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { by, depth, seconds }: AutoMovieMotionHumanTasks.ICprChestResponse = context.params;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"compressionWindow">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "compressionWindow", length: seconds, fixed: true }],
    });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const base: ReturnType<typeof AutoMovieMotionHumanBase.lie> = AutoMovieMotionHumanBase.lie(context, { phases });
  if (!base.success) return withContactWarnings(base, clock);
  const response: ReturnType<typeof AutoMovieMotionHumanBearing.compress> = AutoMovieMotionHumanBearing.compress(context, {
    phases,
    site: { type: "site", site: "sternum" },
    by,
    depth,
    start: "compressionWindow",
    end: "end",
  });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [response],
  }), clock);
}
