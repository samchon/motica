import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** The route leaves no positive distance for the requested walk. */
export interface IAutoMovieNavigationWalkStationaryError
  extends IAutoMovieErrorBase<"route", "stationary"> {
  readonly severity: "error";
  readonly path: "$input.path";
  readonly value: number;
}
