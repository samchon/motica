import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan, IAutoMovieResult } from "@automovie/interface";

import type { IWardrobeFootClock } from "./IWardrobeFootClock";
import type { IWardrobeFootKeyPose } from "./IWardrobeFootKeyPose";

export interface IWardrobeFootPreparation {
  clock: IWardrobeFootClock;
  /** Worst interference at the posed keys, before continuous admission. */
  depth: number;
  /** Fitted support and grip poses at the keys of the selected path. */
  keys: readonly IWardrobeFootKeyPose[];
  /** The attained pull line's horizontal turn from the shoe, degrees. */
  heelYaw?: number;
  /** Certify the motion, then supply its playback preparation on demand. */
  certify(): IAutoMovieResult<() => IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null>;
}
