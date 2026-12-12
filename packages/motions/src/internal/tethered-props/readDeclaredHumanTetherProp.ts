import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanTether as refuse } from "./refuseHumanTether";

/**
 * The prop of a state a prop's name found, or a refusal.
 */
export function readDeclaredHumanTetherProp(
  state: IAutoMovieMotionHumanPerformanceState.IPropState | undefined,
  subject: string,
): IAutoMovieResult<IAutoMovieMotionHumanProp, IAutoMovieMotionError, null> {
  if (state === undefined)
    return refuse("tether", subject, `no prop is named ${subject}`);
  return { success: true, value: state.prop };
}
