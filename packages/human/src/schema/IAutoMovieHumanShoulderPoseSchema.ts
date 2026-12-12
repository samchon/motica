import type { IAutoMovieHumanShoulderPose } from "@automovie/interface";

/**
 * Glenohumeral flexion, abduction and rotation, in degrees from neutral. The
 * positive directions are forward elevation, sideways elevation and external
 * rotation.
 */
export type IAutoMovieHumanShoulderPoseSchema = IAutoMovieHumanShoulderPose & {
  /**
   * Forward elevation 170.4 (measured), extension 60 (AAOS).
   *
   * @minimum -60
   * @maximum 170.4
   */
  flexion?: number;

  /**
   * Sideways elevation 180, adduction across the body 40 (AAOS).
   *
   * @minimum -40
   * @maximum 180
   */
  abduction?: number;

  /**
   * External rotation 90, internal rotation 70 (recalled, Greene and Heckman 1994).
   *
   * @minimum -70
   * @maximum 90
   */
  rotation?: number;
};
