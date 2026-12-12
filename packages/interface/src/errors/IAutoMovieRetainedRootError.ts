import type { IAutoMovieRetainedWorldRootComparison } from "../render/IAutoMovieRetainedWorldRootComparison";
import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** Two retained root witnesses could not be compared. */
export interface IAutoMovieRetainedRootError extends IAutoMovieErrorBase<"inspection", "retained-root"> {
  /** The exact side and cause when the comparison can identify them. */
  readonly detail: IAutoMovieRetainedWorldRootComparison.IRefusal;
}
