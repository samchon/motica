import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconBladeParams,
} from "@automovie/interface";

import { prepareStagedBladeAction } from "../striking-actions/prepareStagedBladeAction";

/**
 * Play the parry and keep its staged hold.
 */
export function strikeBind(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconBladeParams["bind"]>,
): ReturnType<typeof prepareStagedBladeAction> {
  return prepareStagedBladeAction(context, "bind");
}
