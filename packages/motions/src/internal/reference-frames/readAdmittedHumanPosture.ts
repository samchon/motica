import type { IAutoMovieMotionHumanPosture } from "@automovie/interface";

import type { prepareHumanBeneathObservation } from "./prepareHumanBeneathObservation";

/** Reuse the fit's lower-track reader during playback of its admitted interval. */
export function readAdmittedHumanPosture(
  observe: ReturnType<typeof prepareHumanBeneathObservation>,
): (t: number) => IAutoMovieMotionHumanPosture {
  return (t: number): IAutoMovieMotionHumanPosture => {
    const admitted: ReturnType<typeof observe> = observe(t);
    if (!admitted.success)
      throw new Error("Playback lost an admitted lower posture.", { cause: admitted });
    return admitted.value;
  };
}
