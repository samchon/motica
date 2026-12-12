import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type {
  AutoMovieMotionHumanUtensilTasks,
} from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { prepareHumanCleaningStroke } from "./prepareHumanCleaningStroke";

/**
 * Guide the broom over its authored course with both hands.
 *
 * @see https://obis.osha.gov/SLTC/etools/hospital/hazards/ergo/ergo.html
 */
export function prepareHumanSweep(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.ITwoHandFloorStroke>,
): ReturnType<typeof prepareHumanCleaningStroke> {
  return prepareHumanCleaningStroke(context, "sweep", "swept", [
    { side: "left", site: context.params.leftGrip },
    { side: "right", site: context.params.rightGrip },
  ]);
}
