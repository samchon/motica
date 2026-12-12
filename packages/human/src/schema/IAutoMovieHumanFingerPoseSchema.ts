import type { IAutoMovieHumanFingerPose } from "@automovie/interface";

/**
 * Angles for one of the four non-thumb fingers, in degrees from neutral. The
 * base joint flexes and abducts. The middle and distal joints flex.
 */
export type IAutoMovieHumanFingerPoseSchema = IAutoMovieHumanFingerPose & {
  /**
   * Metacarpophalangeal flexion, 0 to 80.
   *
   * @minimum 0
   * @maximum 80
   */
  mcpFlexion?: number;

  /**
   * Metacarpophalangeal abduction away from the middle finger (the middle finger: toward the thumb), 20 each way (convention).
   *
   * @minimum -20
   * @maximum 20
   */
  mcpAbduction?: number;

  /**
   * Proximal interphalangeal flexion, 0 to 90.
   *
   * @minimum 0
   * @maximum 90
   */
  pipFlexion?: number;

  /**
   * Distal interphalangeal flexion, 0 to 65.
   *
   * @minimum 0
   * @maximum 65
   */
  dipFlexion?: number;
};
