import type { IAutoMovieHumanMoles } from "@automovie/interface";

/**
 * Mole and beauty mark input for a typia validator or schema. Count is an
 * expected population over the body. Diameter is a maximum in rest-surface
 * millimetres, and contrast is a darkness fraction.
 */
export type IAutoMovieHumanMolesSchema = IAutoMovieHumanMoles & {
  /**
   * Expected number of marks over the whole body, 0 to 200; palms, soles and lips take none.
   *
   * @minimum 0
   * @maximum 200
   */
  count: number;

  /**
   * Largest mark diameter in rest-surface millimetres, 1 to 6; diameters spread down to a third of it.
   *
   * @minimum 1
   * @maximum 6
   */
  diameterMm: number;

  /**
   * Pigment coverage from invisible (0) to a dark brown mark (1).
   *
   * @minimum 0
   * @maximum 1
   */
  contrast: number;
};
