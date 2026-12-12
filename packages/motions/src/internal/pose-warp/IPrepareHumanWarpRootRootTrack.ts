import type {
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieMotionHumanPosture, IAutoMovieRigidTransform,
} from "@automovie/interface";

/** A track that places the body over a window. */
export interface IPrepareHumanWarpRootRootTrack {
  track:
    | IAutoMovieMotionHumanPreparedRoot
    | IAutoMovieMotionHumanPreparedPosture;

  /** The root's world frame the track places. */
  read: (t: number, posture: IAutoMovieMotionHumanPosture) => IAutoMovieRigidTransform;
}
