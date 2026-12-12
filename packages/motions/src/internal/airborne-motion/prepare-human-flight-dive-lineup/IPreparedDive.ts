import type {
  IAutoMovieMotionHumanFlight,
} from "@automovie/interface";

import type { PlaceLineup } from "./PlaceLineup";

/** A measured hands-first entry with its line-up preparer. */
export interface IPreparedDive {
  entry: IAutoMovieMotionHumanFlight.IWaterEntryPrepared;
  prepareLineup: PlaceLineup;
}
