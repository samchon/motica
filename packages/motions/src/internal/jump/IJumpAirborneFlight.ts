import type {
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanFlightTurns,
} from "@automovie/interface";

/** The turns authored by a planned jump. */
export interface IJumpAirborneFlight
  extends Omit<IAutoMovieMotionHumanFlight, "momentum"> {
  /** The requested turns in the jump's take-off frame. */
  momentum: IAutoMovieMotionHumanFlightTurns;
}
