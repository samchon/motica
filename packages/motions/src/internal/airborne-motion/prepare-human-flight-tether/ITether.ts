import type {
  IAutoMovieMotionHumanFlightTethered,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { IElastic as IPrepareHumanFlightTetherElastic } from "./IElastic";
import type { ISpan as IPrepareHumanFlightTetherSpan } from "./ISpan";
import type { IState as IPrepareHumanFlightTetherState } from "./IState";

/** The prepared tethered fall: free fall, elastic spans and recapture. */
export interface ITether {
  measure: IAutoMovieMotionHumanFlightTethered;
  entry: IAutoMovieMotionHumanPosture;
  level: number;
  free: IPrepareHumanFlightTetherSpan["read"];
  first: IPrepareHumanFlightTetherElastic;
  elastic: (state: IPrepareHumanFlightTetherState) => IPrepareHumanFlightTetherElastic;
  recapture: (state: IPrepareHumanFlightTetherState) => number;
  undamped: boolean;
  /** Last admissible elapsed second before an authored trajectory passes the floor. */
  limit?: number;
}
