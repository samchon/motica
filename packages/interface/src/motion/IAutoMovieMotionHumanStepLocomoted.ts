import type { IAutoMovieMotionHumanStep } from "./IAutoMovieMotionHumanStep";

/** A locomotion's measure (`AutoMovieMotionHumanStep.measureLocomote`). */
export interface IAutoMovieMotionHumanStepLocomoted {
  /** Seconds from the first foot's leaving to the last one's landing. */
  duration: number;

  /** Every landing in time order, seconds from the start. */
  footfalls: readonly IAutoMovieMotionHumanStep.ILocomoteFootfall[];
}
