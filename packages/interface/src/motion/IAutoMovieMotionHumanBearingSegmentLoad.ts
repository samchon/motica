import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";

/**
 * A bearing's load as a share of named segments' weight
 * (`IAutoMovieMotionHumanBearing.IBear.load`): half the head and neck for a
 * head resting on a shoulder. The load is the segments' share of body mass,
 * from the body's own mass model, times `share`.
 */
export interface IAutoMovieMotionHumanBearingSegmentLoad {
  /** The variant's tag. */
  type: "segments";

  /** The segments whose weight the part bears; at least one. */
  segments: readonly AutoMovieHumanoidBone[];

  /**
   * The share of those segments' weight borne, in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  share: number;
}
