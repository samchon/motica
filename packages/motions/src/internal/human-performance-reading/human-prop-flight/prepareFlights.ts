import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPropFlight,
} from "@automovie/interface";

import { findHumanProp } from "../../action-placement/index";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";

/** Read the visible flight history, including a provisional prefix during placement. */
export function prepareFlights(
  self: IHumanPerformanceState,
  subject: string,
): IAutoMovieMotionHumanPerformanceState.IPropState["flights"] {
  const state: IAutoMovieMotionHumanPerformanceState.IPropState | undefined =
    findHumanProp(self, subject);
  if (state === undefined)
    return (): readonly IAutoMovieMotionHumanPropFlight.IFlight[] => [];
  return (through?: number): readonly IAutoMovieMotionHumanPropFlight.IFlight[] =>
    state.flights(through);
}
