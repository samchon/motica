import { type AutoMovieEngineRigidCarrierSample } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * A planted mount foot kept in the named stirrup's full material frame.
 */
export interface IPlaceRideFeetRetained {
  /**
   * The rider's foot that bears.
   */
  side: AutoMovieHumanSide;

  /**
   * The named stirrup on the carrier.
   */
  id: string;

  /**
   * The held foot point, named or relative to its ankle in metres.
   */
  socket: "ball" | IAutoMovieVector3;

  /**
   * Carry the entering goal in the stirrup at the film second.
   */
  at(
    t: number,
    sample?: AutoMovieEngineRigidCarrierSample.IRead,
  ): IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, IAutoMovieHumanLimbGoal | null>;
}
