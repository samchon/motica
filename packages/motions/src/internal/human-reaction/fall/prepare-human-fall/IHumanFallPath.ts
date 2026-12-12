import type { IAutoMovieMotionHumanFlightFallen } from "@automovie/interface";

import type { IDescent } from "./IDescent";

/** A measured fall and its prepared reader on the exit clock. */
export interface IHumanFallPath {
  measure: IAutoMovieMotionHumanFlightFallen;
  inflated?: number;
  /** Actual opening elapsed time when descent ends during inflation. */
  opened?: number;
  /** A prepared descent prefix that stops before a confirmed landing. */
  landed?: false;
  at: IDescent["at"];
}
