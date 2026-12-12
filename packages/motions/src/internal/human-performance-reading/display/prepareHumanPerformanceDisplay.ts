import type {
  IAutoMovieResult,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformance,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import type { Show } from "./Show";
import { prepareHumanDisplayBatch } from "./prepareHumanDisplayBatch";
import { prepareHumanDisplayInstants } from "./prepareHumanDisplayInstants";

/*
 * What a performance is read by: a person's pose, posture and bones, a prop's
 * frame and the hands that hold it, the placed actions, a person's root on the
 * floor plan, and the refusals for what is missing.
 */
/** Bind display demands to direct performer, prop and bone ordinals. */
export function prepareHumanPerformanceDisplay(
  self: IHumanPerformanceState,
  end: number,
  demand: IAutoMovieMotionHumanPerformance.IDisplayDemand,
  show: (subject: string) => Show | undefined,
): IAutoMovieResult<
  IAutoMovieMotionHumanPerformance.IDisplayReader,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformance.IDisplayReader | null
> {
  const bound: ReturnType<typeof prepareHumanDisplayBatch> =
    prepareHumanDisplayBatch(self, end, demand, show);
  if (bound.value === null || demand.instants === undefined) return bound;
  return { ...bound, value: prepareHumanDisplayInstants(bound.value, demand.instants) };
}
