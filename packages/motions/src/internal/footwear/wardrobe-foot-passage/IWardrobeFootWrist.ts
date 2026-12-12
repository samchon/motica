import type { IAutoMovieMotionHumanHand } from "@automovie/interface";

/** Wrist pose and the heel counter handle selected for its grip. */
export interface IWardrobeFootWrist {
  wrist: IAutoMovieMotionHumanHand.IWrist;
  heel?: "heelLeft" | "heelRight";
}
