import type { IAutoMovieHumanEar } from "@automovie/interface";

/**
 * One external ear's measurements for typia validation, in millimetres.
 * Measure length along the auricle, breadth across that axis and protrusion
 * from the scalp at tragus height.
 */
export type IAutoMovieHumanEarSchema = IAutoMovieHumanEar & {
  /**
   * Ear length: superaurale, the highest point of the helix, to subaurale, the lowest point of the lobule, millimetres. This line is the auricle's long axis.
   *
   * @minimum 15
   * @maximum 110
   */
  length: number;

  /**
   * Ear breadth: otobasion superius, where the helix leaves the scalp, to the most posterior point of the helix, perpendicular to the long axis, millimetres.
   *
   * @minimum 10
   * @maximum 70
   */
  breadth: number;

  /**
   * Protrusion: distance of the helix rim from the scalp behind it at the level of the tragus, millimetres.
   *
   * @minimum 0
   * @maximum 50
   */
  protrusion: number;
};
