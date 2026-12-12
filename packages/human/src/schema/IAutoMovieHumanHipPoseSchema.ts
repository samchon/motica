import type { IAutoMovieHumanHipPose } from "@automovie/interface";

/**
 * Hip flexion, abduction and rotation in degrees from neutral. Positive values
 * lift the thigh forward, lift it away from the body or turn it externally.
 */
export type IAutoMovieHumanHipPoseSchema = IAutoMovieHumanHipPose & {
  /**
   * Flexion 132.1, extension 17.75 (measured).
   *
   * @minimum -17.75
   * @maximum 132.1
   */
  flexion?: number;

  /**
   * Abduction 40, adduction 20 (AAOS).
   *
   * @minimum -20
   * @maximum 40
   */
  abduction?: number;

  /**
   * External rotation 45, internal rotation 45 (recalled, Greene and Heckman 1994).
   *
   * @minimum -45
   * @maximum 45
   */
  rotation?: number;
};
