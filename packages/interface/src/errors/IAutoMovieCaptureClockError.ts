import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A retained capture clock could not be established. */
export interface IAutoMovieCaptureClockError extends IAutoMovieErrorBase<"inspection", "capture-record"> {
  /** The record is being read for its native presentation clock. */
  readonly type: "clock";
}
