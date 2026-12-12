import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A near-plane measurement could not be completed. */
export interface IAutoMovieNearClipError extends IAutoMovieErrorBase<"inspection", "near-clip"> {
  /** A budget stop can be retried with a larger allowance. */
  readonly cause: "over-budget" | "unmeasured";
}
