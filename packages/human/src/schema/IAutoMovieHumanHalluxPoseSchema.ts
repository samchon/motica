import type { IAutoMovieHumanHalluxPose } from "@automovie/interface";

/**
 * Big toe angles in degrees from neutral. The base joint flexes and moves away
 * from the second toe. The interphalangeal joint has its own flexion channel.
 */
export type IAutoMovieHumanHalluxPoseSchema = IAutoMovieHumanHalluxPose & {
  /**
   * Metatarsophalangeal flexion 45, extension 70 (AAOS).
   *
   * @minimum -70
   * @maximum 45
   */
  mtpFlexion?: number;

  /**
   * Metatarsophalangeal abduction away from the second toe, 15 each way (convention).
   *
   * @minimum -15
   * @maximum 15
   */
  mtpAbduction?: number;

  /**
   * Interphalangeal flexion, 0 to 90 (recalled, Greene and Heckman 1994).
   *
   * @minimum 0
   * @maximum 90
   */
  ipFlexion?: number;
};
