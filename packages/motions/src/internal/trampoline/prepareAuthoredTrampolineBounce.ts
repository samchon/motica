import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanFlight } from "../../authoring/AutoMovieMotionHumanFlight";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanApparatus } from "../../exercise/AutoMovieMotionHumanApparatus";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { BOUNCE_CUTS } from "./prepare-authored-trampoline-bounce/BOUNCE_CUTS";

/** Bind the bounce primitive to its authored spring-bed window. */
export function prepareAuthoredTrampolineBounce(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanApparatus.ITrampolineBounce>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { seconds, ...bed }: AutoMovieMotionHumanApparatus.ITrampolineBounce = context.params;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"bounce", "relax">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "bounce", length: seconds, fixed: true, event: false }],
      names: { end: "relax" },
    });
  if (!clock.success) return clock;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: clock.value,
    base: AutoMovieMotionHumanFlight.bounce(context, {
      ...bed,
      phases: clock.value,
      start: "start",
      end: "end",
    }),
    parts: [],
    family: "trampolineBounce",
    decisive: "relax",
    interrupts: BOUNCE_CUTS,
  }), clock);
}
