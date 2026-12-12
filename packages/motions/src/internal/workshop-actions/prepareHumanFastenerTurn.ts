import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import type { AutoMovieMotionHumanUtensilTasks } from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { prepareWheelStrokePhases } from "./prepareWheelStrokePhases";

/** Apply a held-tool joint drive from the entered supports. */
export function prepareHumanFastenerTurn(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IFastenerTurn>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { fastener, wrench, side, angle, clearance } = context.params;
  const clock: ReturnType<typeof prepareWheelStrokePhases> =
    prepareWheelStrokePhases(context, context.params);
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [AutoMovieMotionHumanGrip.driveTool(context, {
      phases,
      target: fastener,
      tool: { prop: wrench.entity, site: wrench.site },
      side,
      angle,
      clearance,
      time: "engaged",
      holdEnd: "turned",
      end: "returned",
    })],
    decisive: "turned",
    family: "turnFastener",
  });
}
