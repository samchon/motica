import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type {
  AutoMovieMotionHumanUtensilTasks,
} from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { prepareHumanCleaningStroke } from "./prepareHumanCleaningStroke";

/**
 * Guide the mop over its authored course with both hands.
 *
 * @see https://obis.osha.gov/SLTC/etools/hospital/hazards/ergo/ergo.html
 */
export function prepareHumanMop(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.ITwoHandFloorStroke>,
): ReturnType<typeof prepareHumanCleaningStroke> {
  return prepareHumanCleaningStroke(context, "mop", "pushed", [
    { side: "left", site: context.params.leftGrip },
    { side: "right", site: context.params.rightGrip },
  ]);
}
