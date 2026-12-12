import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A requested retained frame was unavailable. */
export type IAutoMovieRetainedFrameError = IAutoMovieErrorBase<"inspection", "retained-frame">;
