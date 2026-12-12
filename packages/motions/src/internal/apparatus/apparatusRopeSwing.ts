import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IAutoMovieResult, IAutoMovieMotionError } from "@automovie/interface";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanFlight } from "../../authoring/AutoMovieMotionHumanFlight";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanApparatus } from "../../exercise/AutoMovieMotionHumanApparatus";
import { ROPE_LANDING_CUTS } from "./ROPE_LANDING_CUTS";

/**
 * Swing from both entered rope grips, let go and land.
 */
export function apparatusRopeSwing(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.IRopeSwing>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { release, seconds, ...rope }: AutoMovieMotionHumanApparatus.IRopeSwing = context.params;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "start" | "swing" | "release" | "end" | "relax"
  >, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "swing", length: release, fixed: true, event: false },
      {
        name: "release",
        length: { type: "at", time: seconds },
        event: false,
      },
    ],
    names: { end: "relax" },
  });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "swing" | "release" | "end" | "relax"
  > = timing.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanFlight.swing(context, {
      ...rope,
      phases,
      start: "start",
      release: "release",
      end: "end",
    }),
    parts: [],
    family: "ropeSwing",
    decisive: "release",
    interrupts: ROPE_LANDING_CUTS,
  }), timing);
}
