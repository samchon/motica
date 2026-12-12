import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A physical archive could not be written or admitted. */
export type IAutoMoviePhysicalPlaybackError = IAutoMovieErrorBase<
  "physical-playback",
  "budget" | "format" | "identity" | "integrity" | "metadata" | "records"
>;
