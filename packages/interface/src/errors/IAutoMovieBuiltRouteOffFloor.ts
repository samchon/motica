import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** An end lies on no walkable surface of its space. */
export interface IAutoMovieBuiltRouteOffFloor extends IAutoMovieErrorBase<"route", "offFloor"> {
  /** Which end. */
  end: "from" | "to";

  /** The space the end was given in. */
  space: string;
}
