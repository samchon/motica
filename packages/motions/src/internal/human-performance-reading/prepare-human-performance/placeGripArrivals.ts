import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { solveHumanHoldArrival } from "../../human-contact-windows/solveHumanHoldArrival";
import { recordHumanRefusal } from "../../human-refusal-diagnostics/recordHumanRefusal";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { isHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

/** Place each exact set-down at the socket the receiving grip declares. */
export function placeGripArrivals(
  self: IHumanPerformanceState,
  prop: string,
  grips: readonly IAutoMovieMotionHumanPerformanceState.IGrip[],
): void {
  for (const grip of grips) {
    try {
      const arrives: IAutoMovieRigidTransform | undefined = solveHumanHoldArrival({
        state: self,
        prop,
        grips,
        grip,
        time: grip.end,
        path: [],
      });
      if (arrives !== undefined) grip.arrives = arrives;
    } catch (error) {
      if (!(isHumanMotionAbort(error))) throw error;
      recordHumanRefusal(self, error.locate({ performer: grip.subject, act: "", instance: 0 }), grip.end);
    }
  }
}
