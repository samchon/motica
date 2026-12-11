import type {
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { prepareHumanBeneathObservation } from "./prepareHumanBeneathObservation";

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
  const observe: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context, end, channels);
  return (t: number): IAutoMovieMotionHumanPosture => {
    const admitted: ReturnType<typeof observe> = observe(t);
    if (!admitted.success)
      throw new Error("Playback lost an admitted lower posture.", { cause: admitted });
    return admitted.value;
  };
}
