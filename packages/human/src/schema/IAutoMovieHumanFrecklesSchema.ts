import type { IAutoMovieHumanFreckles } from "@automovie/interface";

/**
 * Freckle mark input for a typia validator or schema. The density is an
 * expected count per square centimetre on the rest surface. Diameter is a
 * maximum in millimetres, and contrast is a pigment coverage fraction.
 */
export type IAutoMovieHumanFrecklesSchema = IAutoMovieHumanFreckles & {
  /**
   * Expected marks per square centimetre of rest surface where freckling is strongest (face, shoulders, upper chest and back), 0 to 40; less exposed skin takes a fraction of it.
   *
   * @minimum 0
   * @maximum 40
   */
  density: number;

  /**
   * Largest spot diameter in rest-surface millimetres, 2 to 6; diameters spread down to a third of it, and the finite mark image softens spots near its texel size.
   *
   * @minimum 2
   * @maximum 6
   */
  diameterMm: number;

  /**
   * Pigment coverage from invisible (0) to full local pigment replacement (1).
   *
   * @minimum 0
   * @maximum 1
   */
  contrast: number;
};
