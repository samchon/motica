import type {
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/**
 * The same-second thigh placement and the posture reader's yaw carrier.
 */
export interface ILap {
  /**
   * Receiver bones needed by the physical pairing.
   */
  bones: IAutoMovieResolvedBones;

  /** Vertical distance from the mean hip to the mean knee in metres. */
  drop: number;
  /**
   * The heading and mean height of the thighs' top surfaces.
   */
  frame: IAutoMovieRigidTransform;
}
