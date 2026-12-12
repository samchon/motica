import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** An ordinary walk reaches a crossing that requires a separate action. */
export interface IAutoMovieNavigationWalkCrossingError
  extends IAutoMovieErrorBase<"route", "crossing"> {
  readonly severity: "error";
  readonly path: "$input.links";
  readonly value: string;
}
