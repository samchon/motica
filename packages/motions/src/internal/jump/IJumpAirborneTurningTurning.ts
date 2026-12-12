import type {
  IAutoMovieHumanPostureRotation,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IJumpAirborneFlight } from "./IJumpAirborneFlight";
import type { IJumpAirborneTurningReaders } from "./IJumpAirborneTurningReaders";

/*
 * The turning a flight's plan members carry.
 */

/**
 * A flight's declared turns and the rotation the flight pass hands back.
 */
export interface IJumpAirborneTurningTurning {
  /**
   * Takeoff in action-local seconds, reconstructed from the authored flight
   * share and duration.
   */
  start: number;
  /**
   * Touchdown in action-local seconds, reconstructed from the authored flight
   * share and duration.
   */
  end: number;

  /**
   * The plan's flight, none for a flight with no turns.
   */
  flight: IJumpAirborneFlight | undefined;

  /**
   * The readers with the rotation the flight pass hands back, or the
   * finding that prevents the turned landing.
   */
  turned(
    turn: (t: number, centre?: IAutoMovieVector3) => IAutoMovieHumanPostureRotation,
  ): IAutoMovieResult<IJumpAirborneTurningReaders, IAutoMovieMotionError, null>;
}
