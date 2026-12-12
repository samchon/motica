import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { prepareHumanTetherPull } from "../tethered-props/prepareHumanTetherPull";

/** Bind a declared prop's frame to the lines that can pull it. */
export function prepareHumanPerformancePropDisplay(
  self: IHumanPerformanceState,
  state: IAutoMovieMotionHumanPerformanceState.IPropState,
): IAutoMovieMotionHumanPerformanceState.IPropDisplay {
  const tied: ReturnType<typeof prepareHumanTetherPull> =
    prepareHumanTetherPull(self, state);
  return {
    frame: (t, own, path, carrierBones): IAutoMovieRigidTransform => {
      const visits = path ?? [];
      return tied.apply(
        t,
        state.frame(t, own, visits, carrierBones),
        own,
        visits,
      );
    },
  };
}
