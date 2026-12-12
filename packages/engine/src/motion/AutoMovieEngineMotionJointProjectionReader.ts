import type {
  IAutoMovieJointPose,
  IAutoMovieQuaternion,
} from "@automovie/interface";

/**
 * The nearest admitted clinical joint of one bone for a bone-local rotation,
 * as a prepared joint projection
 * (`AutoMovieEngineMotionJointProjection.prepare`) reads it.
 *
 * @param rotation The bone-local articulation rotation.
 * @returns The admitted joint, clinical degrees.
 */
export type AutoMovieEngineMotionJointProjectionReader = (
  rotation: IAutoMovieQuaternion,
) => IAutoMovieJointPose;
