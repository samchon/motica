import type { IAutoMovieMotionFrameSample } from "@automovie/interface";

/** A rolling phase's actual admitted clock and frame reader. */
export interface IPhysicalPropRollRead {
  readonly duration: number;
  at(seconds: number): IAutoMovieMotionFrameSample;
}
