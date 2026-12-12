import type { IAutoMovieMotionHumanActionLaw } from "@automovie/interface";

/** The upper-body channels a gait yields while its root and legs carry it. */
export const GAIT_YIELDS: NonNullable<IAutoMovieMotionHumanActionLaw["yields"]> = [
  "trunk",
  "head",
  "leftHand",
  "rightHand",
  "leftArm",
  "rightArm",
];
