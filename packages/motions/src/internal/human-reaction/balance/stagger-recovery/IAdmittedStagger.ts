import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IStaggerRecovery } from "../stagger-recover/IStaggerRecovery";
import type { StaggerFixedEntry } from "./StaggerFixedEntry";

/**
 * A stagger's push, its prepared entry geometry and its recovery.
 */
export interface IAdmittedStagger {
  /**
   * The push's floor direction, world, unit length.
   */
  push: IAutoMovieVector3;

  /**
   * The righting's seconds, the manner's tempo applied.
   */
  righting: number;

  /**
   * The entry geometry the recovery and its limit read.
   */
  fixed: StaggerFixedEntry;

  /**
   * The recovery's steps and trajectories, or null when no steps catch the push.
   */
  recovery: IStaggerRecovery | null;

  /**
   * The recovery this entry, push and righting lay for another centre-of-mass
   * speed, m/s, null where no steps catch it; `recovery` is its reading at the
   * stated speed. A refusal reads it to bound the push.
   */
  catches: (speed: number) => IStaggerRecovery | null;
}
