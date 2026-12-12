import type { IAutoMovieHumanMouth } from "@automovie/interface";

/**
 * Closed-mouth measurements for typia validation, in millimetres. Supply the
 * distance between the mouth corners and the upper and lower vermilion heights
 * measured from the closed lip seam.
 */
export type IAutoMovieHumanMouthSchema = IAutoMovieHumanMouth & {
  /**
   * Cheilion to cheilion.
   *
   * @minimum 15
   * @maximum 90
   */
  width: number;

  /**
   * Labiale superius to stomion.
   *
   * @minimum 1
   * @maximum 25
   */
  upperVermilionHeight: number;

  /**
   * Stomion to labiale inferius.
   *
   * @minimum 1
   * @maximum 25
   */
  lowerVermilionHeight: number;
};
