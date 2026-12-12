import type { IAutoMovieHumanWristPose } from "@automovie/interface";

/**
 * Palmar flexion and radial deviation in degrees from neutral. Positive values
 * bend toward the palm and toward the thumb. Negative values describe
 * extension and ulnar deviation.
 */
export type IAutoMovieHumanWristPoseSchema = IAutoMovieHumanWristPose & {
  /**
   * Palmar flexion 80, extension 70 (AAOS).
   *
   * @minimum -70
   * @maximum 80
   */
  flexion?: number;

  /**
   * Radial deviation 20, ulnar deviation 30 (recalled, Greene and Heckman 1994).
   *
   * @minimum -30
   * @maximum 20
   */
  radialDeviation?: number;
};
