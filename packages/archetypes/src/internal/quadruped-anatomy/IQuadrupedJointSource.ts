import type { IAutoMovieVector3 } from "@automovie/interface";

/**
 * One measured degree of freedom a quadruped bar's joint takes its range from.
 */
export interface IQuadrupedJointSource {
  /**
   * The source joint's rotation axis in the source's frame, `x` forward, `y`
   * to the animal's left and `z` up; or the bar's own clinical axis, for a
   * symmetric range whose source axes turn along a chain of vertebrae.
   */
  axis: IAutoMovieVector3 | "flexion" | "abduction" | "twist";

  /**
   * The least and greatest angle of one source joint about that axis, degrees.
   */
  range: readonly [min: number, max: number];

  /**
   * How many source joints the bar's one joint stands for: a chain's joints
   * shared among the bars that carry it.
   */
  count: number;
}
