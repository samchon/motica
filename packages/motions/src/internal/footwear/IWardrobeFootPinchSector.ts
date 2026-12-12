import type { IAutoMovieMotionContactFreedom, IAutoMovieMotionHumanHand } from "@automovie/interface";

/** A wrist seed and its floor-clear axial turn limits. */
export interface IWardrobeFootPinchSector {
  wrist: IAutoMovieMotionHumanHand.IWrist;
  turn: IAutoMovieMotionContactFreedom.ITurn;
}
