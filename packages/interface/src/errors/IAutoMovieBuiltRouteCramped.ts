import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** An end lies on a floor but closer than the radius to one of its edges. */
export interface IAutoMovieBuiltRouteCramped extends IAutoMovieErrorBase<"route", "cramped"> {
  /** Which end. */
  end: "from" | "to";

  /** The space the end was given in. */
  space: string;

  /**
   * The end's largest distance in metres to the nearest edge, over the
   * walkable surfaces holding it.
   */
  clearance: number;
}
