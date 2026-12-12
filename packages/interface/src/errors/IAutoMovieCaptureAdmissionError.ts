import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A requested capture could not be planned from its available source. */
export interface IAutoMovieCaptureAdmissionError
  extends IAutoMovieErrorBase<"inspection", "capture-admission"> {
  /** The part of the capture plan that rejected the input. */
  readonly type: "source" | "clock" | "selection" | "buildup" | "layout";
}
