import type { IAutoMovieAngleRange, IAutoMovieVector3 } from "@automovie/interface";

/**
 * A swing key's carpus or hock fold: the bent link turned to that key's share of
 * the gait's peak flexion and the two links above it closing the foot's joint
 * onto its goal, the bent link and the tip fused into one segment as ozz-animation's
 * IKTwoBoneJob closes its mid joint (744eb9d,
 * src/animation/runtime/ik_two_bone_job.cc, MIT). Where that segment cannot
 * close the triangle, the flexion eases back from the peak to where it just
 * can, so the fold never moves the foot.
 */
export interface ILeggedSwingFoldBound {
  /** The folded link's index in its chain, the next-to-last. */
  index: number;

  /** The unit flexion axis of the folded link's joint. */
  axis: IAutoMovieVector3;

  /** The fold's sign along that axis. */
  direction: 1 | -1;

  /**
   * The folded joint's clinical flexion range in degrees, which holds zero
   * and caps the fold; null when its limit declares no flexion range.
   */
  range: IAutoMovieAngleRange | null;
}
