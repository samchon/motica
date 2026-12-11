import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCollapse,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanPose,
} from "../../../../authoring/AutoMovieMotionHumanPose";
import { BRACE } from "./BRACE";
import type { CollapseInstant } from "./CollapseInstant";

/**
 * A protective body's arms: raised toward the floor from the legs' giving
 * way, fullest as the hands reach it, back on the transition's arms as the
 * body is down.
 */
export function braced(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCollapse.IParams>,
  phases: IAutoMovieMotionHumanPhases<CollapseInstant>,
  direction: Exclude<IAutoMovieMotionHumanCollapse.Direction, "inPlace">,
  side: AutoMovieHumanSide,
  size: number,
): ReturnType<typeof AutoMovieMotionHumanPose.add<CollapseInstant>> {
  const angles: IAutoMovieMotionHumanJoints.Angles = {};
  for (const arm of ["left", "right"] as const) {
    if (direction === "sideways" && arm !== side) continue;
    angles[`${arm}UpperArm` as const] =
      direction === "sideways"
        ? [0, BRACE.aside * size, 0]
        : [BRACE.ahead * size, 0, 0];
    angles[`${arm}LowerArm` as const] = [BRACE.elbow * size, 0, 0];
  }
  return AutoMovieMotionHumanPose.add(context, {
    phases,
    start: "sag",
    end: "down",
    rise: phases.time("hands") - phases.time("sag"),
    fall: phases.time("down") - phases.time("hands"),
    angles,
  });
}
