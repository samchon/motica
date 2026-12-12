import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieMotionPropLaunch,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { seat as humanPerformanceHoldSeat } from "../../human-contact-windows/human-performance-hold/seat";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";

/** Register the grips of one flight before preparing the next launch. */
export function prepareFlightGripSeats(
  self: IHumanPerformanceState,
  subject: string,
  grips: readonly IAutoMovieMotionHumanPerformanceState.IGrip[],
): ((flight: IAutoMovieMotionHumanPropFlight.IFlight) => void) | undefined {
  const catching: Map<
    IAutoMovieMotionPropLaunch,
    IAutoMovieMotionHumanPerformanceState.IGrip[]
  > = new Map();
  for (const grip of grips) {
    const launch: IAutoMovieMotionPropLaunch | undefined =
      grip.caught?.launch ?? grip.rebound;
    if (launch === undefined || grip.offset !== undefined) continue;
    const pending: IAutoMovieMotionHumanPerformanceState.IGrip[] =
      catching.get(launch) ?? [];
    pending.push(grip);
    catching.set(launch, pending);
  }
  if (catching.size === 0) return undefined;
  return (flight: IAutoMovieMotionHumanPropFlight.IFlight): void => {
    let endpoint: IAutoMovieRigidTransform | undefined;
    for (const grip of catching.get(flight.published) ?? [])
      if (grip.start === flight.supersededAt &&
          (grip.caught === undefined || grip.start === flight.capturedAt)) {
        endpoint ??= flight.frame(grip.start);
        grip.offset = humanPerformanceHoldSeat(self, subject, grips, grip, endpoint);
      }
  };
}
