import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanApparatus } from "../../exercise/AutoMovieMotionHumanApparatus";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { ROPE_TRAVERSE_CUTS } from "./ROPE_TRAVERSE_CUTS";

/**
 * Traverse a fixed rope or bar from a single entered grip.
 */
export function apparatusRopeTraverse(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.IRopeTraverse>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { seconds, hold = 0, ...course }: AutoMovieMotionHumanApparatus.IRopeTraverse = context.params;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"traverse" | "settle">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "traverse", length: seconds, fixed: true, event: false },
        { name: "settle", length: hold, fixed: true },
      ],
    });
  if (!clock.success) return clock;
  const base: ReturnType<typeof AutoMovieMotionHumanBase.climb<"traverse" | "settle">> =
    AutoMovieMotionHumanBase.climb(context, {
      phases: clock.value,
      route: { ...course, type: "hands" },
      start: "start",
      end: "settle",
    });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: !base.success && base.value !== null
      ? { end: base.value.end, events: (): [] => [] }
      : clock.value,
    base,
    parts: [],
    family: "ropeTraverse",
    decisive: "settle",
    interrupts: ROPE_TRAVERSE_CUTS,
  }), clock);
}
