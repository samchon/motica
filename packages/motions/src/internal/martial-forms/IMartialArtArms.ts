import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBend,
  IAutoMovieMotionHumanHand,
} from "@automovie/interface";

import type { IMartialArtArmKey } from "./IMartialArtArmKey";

/** A form's arm blocking: each arm's places in clock order, its hand and elbow. */
export interface IMartialArtArms {
  /** Each arm's places, from the stance's set to its return. */
  keys: Record<AutoMovieHumanSide, readonly IMartialArtArmKey[]>;

  /** The hand both arms hold. */
  shape: IAutoMovieMotionHumanHand.Shape;

  /** Where both elbows bend. */
  elbow: IAutoMovieMotionHumanBend.Arm;
}
