import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A frame-edge measurement could not be completed. */
export interface IAutoMovieFrameEdgeError extends IAutoMovieErrorBase<"inspection", "frame-edge"> {
  /** A budget stop can be retried with a larger allowance. */
  readonly cause: "over-budget" | "unmeasured";
}
