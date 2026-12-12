import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLexiconBladeParams,
} from "@automovie/interface";

import { prepareStagedBladeAction } from "../striking-actions/prepareStagedBladeAction";

/**
 * Play the staged reply after a parry.
 */
export function strikeRiposte(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLexiconBladeParams["riposte"]>,
): ReturnType<typeof prepareStagedBladeAction> {
  return prepareStagedBladeAction(context, "riposte");
}
