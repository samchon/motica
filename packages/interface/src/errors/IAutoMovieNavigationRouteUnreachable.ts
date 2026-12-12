import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** The prepared navigation mesh cannot reach the requested endpoint. */
export interface IAutoMovieNavigationRouteUnreachable
  extends IAutoMovieErrorBase<"route", "unreachable"> {
  readonly end: "from" | "to";
  readonly value: IAutoMovieVector3;
}
