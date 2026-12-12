import type { IAutoMovieMotionHumanVariationProfiled } from "@automovie/interface";

import type { IStepLocomotionStage as IPlaceStepLocomotionStepLocomotionStage } from "../place-step-locomotion/IStepLocomotionStage";

/** The stepped schedule in seconds relative to its opening. */
export interface IStepLocomotion {
  end: number;
  /** Whether the planned stages reach the authored route's end. */
  arrives: boolean;
  stages: readonly IPlaceStepLocomotionStepLocomotionStage[];
  profile?: IAutoMovieMotionHumanVariationProfiled;
}
