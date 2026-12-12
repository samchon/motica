import type { IAutoMovieAngleRange } from "../skeleton/IAutoMovieAngleRange";

/**
 * A circular swing cone about the joint's rest direction with a twist
 * interval, the usual ragdoll limit.
 */
export interface IAutoMovieJointLimitCone {
  /** The variant. */
  type: "cone";

  /**
   * The cone's half angle, degrees, from 0 through 180.
   *
   * @minimum 0
   * @maximum 180
   */
  swing: number;

  /** The twist about the swung direction, degrees. */
  twist: IAutoMovieAngleRange;
}
