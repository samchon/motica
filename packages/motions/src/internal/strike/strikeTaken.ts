import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconBladeParams,
} from "@automovie/interface";

import { prepareStagedBladeAction } from "../striking-actions/prepareStagedBladeAction";

/**
 * Keep the staged blade at the place where the named parry left it.
 */
export function strikeTaken(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconBladeParams["taken"]>,
): ReturnType<typeof prepareStagedBladeAction> {
  return prepareStagedBladeAction(context, "taken");
}
