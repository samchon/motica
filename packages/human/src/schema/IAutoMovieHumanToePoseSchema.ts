import type { IAutoMovieHumanToePose } from "@automovie/interface";

/**
 * Angles for one of the second through fifth toes, in degrees from neutral.
 * The base joint flexes and abducts. The middle and distal joints each have a
 * flexion channel.
 */
export type IAutoMovieHumanToePoseSchema = IAutoMovieHumanToePose & {
  /**
   * Metatarsophalangeal flexion 40, extension 40.
   *
   * @minimum -40
   * @maximum 40
   */
  mtpFlexion?: number;

  /**
   * Metatarsophalangeal abduction away from the second toe's line (the second toe: toward the fifth), 10 each way.
   *
   * @minimum -10
   * @maximum 10
   */
  mtpAbduction?: number;

  /**
   * Proximal interphalangeal flexion, 0 to 35.
   *
   * @minimum 0
   * @maximum 35
   */
  pipFlexion?: number;

  /**
   * Distal interphalangeal flexion, 0 to 60.
   *
   * @minimum 0
   * @maximum 60
   */
  dipFlexion?: number;
};
