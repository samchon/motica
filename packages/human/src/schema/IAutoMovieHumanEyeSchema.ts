import type { IAutoMovieHumanEye } from "@automovie/interface";

/**
 * One eye opening at rest for typia validation. Supply the straight
 * three-dimensional distance between the inner and outer eye corners and the
 * lid separation at the pupil, both in millimetres.
 */
export type IAutoMovieHumanEyeSchema = IAutoMovieHumanEye & {
  /**
   * Euclidean three-dimensional distance from endocanthion to exocanthion.
   *
   * @minimum 10
   * @maximum 50
   */
  palpebralFissureLength: number;

  /**
   * Upper to lower lid margin at the pupil, eye open at rest.
   *
   * @minimum 3
   * @maximum 20
   */
  palpebralFissureHeight: number;
};
