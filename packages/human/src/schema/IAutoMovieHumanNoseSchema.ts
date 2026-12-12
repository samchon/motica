import type { IAutoMovieHumanNose } from "@automovie/interface";

/**
 * Nasal width, height and protrusion for typia validation, in millimetres.
 * Measure width between the alae, height from nasion to subnasale, and
 * protrusion from subnasale to pronasale.
 */
export type IAutoMovieHumanNoseSchema = IAutoMovieHumanNose & {
  /**
   * Alare to alare.
   *
   * @minimum 10
   * @maximum 70
   */
  width: number;

  /**
   * Nasion to subnasale.
   *
   * @minimum 15
   * @maximum 90
   */
  height: number;

  /**
   * Subnasale to pronasale.
   *
   * @minimum 4
   * @maximum 45
   */
  protrusion: number;
};
