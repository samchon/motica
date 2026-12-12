import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A near-surface measurement could not be completed. */
export interface IAutoMovieNearSurfaceError extends IAutoMovieErrorBase<"inspection", "near-surface"> {
  /** A budget stop can be retried with a larger allowance. */
  readonly cause: "over-budget" | "unmeasured";
}
