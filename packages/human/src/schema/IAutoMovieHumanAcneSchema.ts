import type { IAutoMovieHumanAcne } from "@automovie/interface";

/**
 * Acne mark input for a typia validator or schema. Density specifies expected
 * facial spots per square centimetre. The diameter is a maximum in
 * rest-surface millimetres and severity describes normalized redness.
 */
export type IAutoMovieHumanAcneSchema = IAutoMovieHumanAcne & {
  /**
   * Expected spots per square centimetre of rest surface on the face, 0 to 10.
   *
   * @minimum 0
   * @maximum 10
   */
  density: number;

  /**
   * Maximum inflamed spot diameter in rest-surface millimetres, 3 to 10.
   *
   * @minimum 3
   * @maximum 10
   */
  diameterMm: number;

  /**
   * Redness coverage in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  severity: number;
};
