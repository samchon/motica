import type { IAutoMovieHumanElbowPose } from "@automovie/interface";

/**
 * Elbow hinge angle in degrees from the straight neutral position. Positive
 * flexion bends the elbow and negative values are hyperextension.
 */
export type IAutoMovieHumanElbowPoseSchema = IAutoMovieHumanElbowPose & {
  /**
   * Flexion 147.3, hyperextension 2.75.
   *
   * @minimum -2.75
   * @maximum 147.3
   */
  flexion?: number;
};
