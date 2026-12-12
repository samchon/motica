import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import type { IWalkTempoClock } from "./IWalkTempoClock";
import type { IWalkTempoStrike } from "./IWalkTempoStrike";
import { makeWalkTempoClock as makeClock } from "./makeWalkTempoClock";

/**
 * Prepare the entrained clock before playback or footprint placement.
 *
 * The first strike retains its original time. Each subsequent step takes the
 * interval between its supplied strikes, with a rate of one at either
 * boundary so velocities agree across steps.
 *
 * @param context The occurrence and its film-clock origin.
 * @param planned The nominal sequence of heel strikes.
 * @param times Their entrained film-local seconds. If an endpoint has no
 *   given time, keep the planned step.
 * @returns Both maps of the clock, or nothing for fewer than two strikes.
 * A declined interval keeps its nominal duration in the fallback.
 */
export function walkTempoEntrainment(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  planned: readonly IWalkTempoStrike[],
  times: readonly number[],
): IAutoMovieResult<IWalkTempoClock | undefined, IAutoMovieMotionError> {
  const errors: IAutoMovieMotionError[] = [];
  const value: IWalkTempoClock | undefined = makeClock(planned, (index: number, interval: number): number => {
    const given: number | undefined = times[index + 1];
    const before: number | undefined = times[index];
    if (given === undefined || before === undefined) return interval;
    const lasts: number = given - before;
    if (lasts <= 0 || lasts >= 2 * interval) {
      errors.push(...humanValidationFailure(context, [{
        kind: "parameter",
        axis: `cadence.strikes[${index + 1}]`,
        value: lasts,
        feasible: { kind: "range", minimum: 0, maximum: 2 * interval, open: "both", unit: "s" },
        reason: `an entrained step of ${lasts.toFixed(3)} s cannot carry its planned ${interval.toFixed(3)} s without stopping or reversing`,
        fix: "place the strike within twice the nominal interval after the preceding strike",
      }], given).errors);
      return interval;
    }
    return lasts;
  });
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
