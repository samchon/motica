import type {
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

/** A wearable's site on one posture's region. */
export interface IWearableSite {
  /** Wear socket in the wearable's local frame, metres. */
  socket: IAutoMovieVector3;

  /** The wearable's world frame at a turn about the region's normal, degrees. */
  frame: (turn: number) => IAutoMovieRigidTransform;

  /** A copy of the region's world point, metres. */
  point: () => IAutoMovieVector3;
}
