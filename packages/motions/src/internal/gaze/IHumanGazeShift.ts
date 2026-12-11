import type {
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * A gaze shift as the owner plans it: its measure and its split.
 */
export interface IHumanGazeShift {
  /** The underlying posture on which this turn was measured. */
  posture: IAutoMovieMotionHumanPosture;
  /** The target in world metres at the measurement instant. */
  point: IAutoMovieVector3;
  measured: IAutoMovieMotionHumanLook.IMeasured;
  split: IAutoMovieMotionHumanGaze.ISplit;
}
