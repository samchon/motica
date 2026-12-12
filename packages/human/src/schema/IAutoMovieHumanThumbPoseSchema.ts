import type { IAutoMovieHumanThumbPose } from "@automovie/interface";

/**
 * Thumb angles in degrees from neutral. Three carpometacarpal channels
 * describe flexion, palmar abduction and opposition. The metacarpophalangeal
 * and interphalangeal joints each have a flexion channel.
 */
export type IAutoMovieHumanThumbPoseSchema = IAutoMovieHumanThumbPose & {
  /**
   * Carpometacarpal flexion across the palm 15, extension 20 (recalled, Greene and Heckman 1994).
   *
   * @minimum -20
   * @maximum 15
   */
  cmcFlexion?: number;

  /**
   * Carpometacarpal palmar abduction away from the palm, 0 to 60 (AAOS).
   *
   * @minimum 0
   * @maximum 60
   */
  cmcAbduction?: number;

  /**
   * Carpometacarpal opposition, axial rotation turning the pad toward the fingers, 0 to 45 (convention).
   *
   * @minimum 0
   * @maximum 45
   */
  cmcOpposition?: number;

  /**
   * Metacarpophalangeal flexion, 0 to 50 (AAOS).
   *
   * @minimum 0
   * @maximum 50
   */
  mcpFlexion?: number;

  /**
   * Interphalangeal flexion, 0 to 80 (AAOS).
   *
   * @minimum 0
   * @maximum 80
   */
  ipFlexion?: number;
};
