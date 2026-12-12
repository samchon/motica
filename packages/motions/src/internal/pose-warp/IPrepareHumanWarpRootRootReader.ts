import type { IAutoMovieMotionHumanPosture, IAutoMovieRigidTransform } from "@automovie/interface";

/** The root's world frame by the second. */
export interface IPrepareHumanWarpRootRootReader {
  at: (t: number, posture: IAutoMovieMotionHumanPosture) => IAutoMovieRigidTransform;

  /** The seconds of the keys the root track of a second places the body by. */
  times: (t: number) => readonly number[];
}
