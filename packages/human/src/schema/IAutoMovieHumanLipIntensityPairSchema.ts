import type { IAutoMovieHumanPair } from "@automovie/interface";

/** Independent left and right intensities for one lip action. */
export interface IAutoMovieHumanLipIntensityPairSchema
  extends IAutoMovieHumanPair<number> {
  /**
   * Left intensity from rest (0) to full activation (1).
   *
   * @minimum 0
   * @maximum 1
   */
  left: number;

  /**
   * Right intensity from rest (0) to full activation (1).
   *
   * @minimum 0
   * @maximum 1
   */
  right: number;
}
