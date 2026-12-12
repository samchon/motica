import type { IAutoMovieMotionHumanStep, IAutoMovieMotionHumanStepLocomoted } from "@automovie/interface";

/** A ready lateral stance route and its landing witness. */
export interface IStepShuffleLocomotion extends IAutoMovieMotionHumanStep.IPreparedLocomotion {
  measure(): IAutoMovieMotionHumanStepLocomoted;
}
