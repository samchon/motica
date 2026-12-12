import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionPlan,
} from "@automovie/interface";

import { WALK_LANDING_EVENT } from "../walk-step-schedule/WALK_LANDING_EVENT";
import type { IWalkTempoStrike } from "./IWalkTempoStrike";

/**
 * The heel strikes a plan names, in time order.
 *
 * They are the numbered `HeelStrike` or `ForefootStrike` events of either foot.
 *
 * @param plan The stepping plan.
 * @returns Its strikes.
 */
export function walkTempoStrikes(
  plan: Pick<IAutoMovieMotionHumanActionPlan, "end" | "events">,
): IWalkTempoStrike[] {
  return plan.events
    .filter((e: IAutoMovieMotionEvent): boolean =>
      WALK_LANDING_EVENT.test(e.name),
    )
    .map(
      (e: IAutoMovieMotionEvent): IWalkTempoStrike => ({
        time: e.time,
        side: e.name.startsWith("left") ? "left" : "right",
      }),
    )
    .sort((a: IWalkTempoStrike, b: IWalkTempoStrike): number => a.time - b.time);
}
