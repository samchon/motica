import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type {
  AutoMovieMotionHumanUtensilTasks,
} from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { prepareHumanCleaningStroke } from "./prepareHumanCleaningStroke";

/**
 * Guide the vacuum over its authored course with the handle hand.
 *
 * @see https://obis.osha.gov/SLTC/etools/hospital/hazards/ergo/ergo.html
 */
export function prepareHumanVacuum(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IVacuum>,
): ReturnType<typeof prepareHumanCleaningStroke> {
  return prepareHumanCleaningStroke(context, "vacuum", "forward", [
    { side: context.params.side, site: context.params.grip },
  ]);
}
