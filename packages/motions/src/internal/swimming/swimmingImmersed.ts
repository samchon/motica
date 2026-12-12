import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanSwimImmersed,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";
import { AutoMovieMotionHumanWater } from "../../perform/AutoMovieMotionHumanWater";

/**
 * Float, glide head first or perform one breaststroke in still water.
 */
export function swimmingImmersed(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwimImmersed>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const base: ReturnType<typeof AutoMovieMotionHumanWater.prepareImmersed> = AutoMovieMotionHumanWater.prepareImmersed(context);
  if (!base.success) return base;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"start" | "immersed" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "immersed",
          length: context.params.duration,
          fixed: true,
          event: false,
        },
      ],
    });
  if (!clock.success) return base.warnings === undefined ? clock : {
    ...clock,
    warnings: [...base.warnings, ...(clock.warnings ?? [])],
  };
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: clock.value,
      base,
      parts: [],
      family: "swim",
    });
  return clock.warnings === undefined ? prepared : {
    ...prepared,
    warnings: [...clock.warnings, ...(prepared.warnings ?? [])],
  };
}
