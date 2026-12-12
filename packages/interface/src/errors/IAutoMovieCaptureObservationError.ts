import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A capture record could not supply diagnostic observations. */
export interface IAutoMovieCaptureObservationError extends IAutoMovieErrorBase<"inspection", "capture-record"> {
  /** The record is being read for recorded inspection observations. */
  readonly type: "observation";

  /** Whether the observation was absent, incomplete or unreadable. */
  readonly cause: "missing" | "unfinished" | "malformed";
}
