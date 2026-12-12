import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A placed-pixel measurement could not be completed. */
export interface IAutoMoviePlacedPixelsError extends IAutoMovieErrorBase<"inspection", "placed-pixels"> {
  /** A budget stop can be retried with a larger allowance. */
  readonly cause: "over-budget" | "unmeasured";
}
