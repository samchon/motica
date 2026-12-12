import type {
  IAutoMovieMotionHumanPrecisionDeck,
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalSimulation,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
} from "@automovie/interface";

import { bakeDeck } from "../../nonhuman-transport/bakeDeck";

/**
 * Bake a released ball on its playing surface and what it does to loose
 * targets: a bowling ball on the lane and its pins, a cue ball and its object
 * balls, a putt on the green.
 *
 * Findings report unsupported intervals, release times and rigid profiles.
 */
export function bake(
  input: IAutoMovieMotionHumanPrecisionDeck,
): Promise<IAutoMovieResult<
  IAutoMovieMotionHumanPrecisionDeck.IResult,
  IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError,
  IAutoMoviePhysicalSimulation.IPrefix | null
>> {
  return bakeDeck(input);
}
