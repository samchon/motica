import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { prepareHumanBeneathObservation } from "./prepareHumanBeneathObservation";
import { readAdmittedHumanPosture } from "./readAdmittedHumanPosture";

/**
 * Play the admitted lower tracks at an action second.
 *
 * Fit new keys with `prepareHumanBeneathObservation` so that a failure at a
 * delayed input or at either velocity sample remains an authored finding.
 */
export function prepareHumanBeneath(
  context: IAutoMovieMotionHumanActionContext,
  end: number = Infinity,
  channels?: readonly AutoMovieMotionHumanChannel[],
): (t: number) => IAutoMovieMotionHumanPosture {
  return readAdmittedHumanPosture(prepareHumanBeneathObservation(context, end, channels));
}
