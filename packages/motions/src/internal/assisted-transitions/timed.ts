import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCarriedLift,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { Instant } from "./Instant";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * The carry's phases inside its seconds: the lift (`take` when unstated), the
 * hold, and the set-down (none when unstated), each kept as stated.
 */
export function timed(
  context: IAutoMovieMotionHumanActionContext,
  params: { hold?: number } & IAutoMovieMotionHumanCarriedLift.IParams,
  take: number,
): IAutoMovieResult<IAutoMovieMotionHumanPhases<Instant>, IAutoMovieMotionError, null> {
  const hold: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", params.hold ?? 2,
    { kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum" });
  if (!hold.success) return hold;
  const rising: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("lift", params.lift ?? take,
    { kind: "range", minimum: 0, maximum: null, unit: "s" });
  if (!rising.success) return rising;
  const lower: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("setDown", params.setDown ?? 0,
    { kind: "range", minimum: 0, maximum: null, unit: "s" });
  if (!lower.success) return lower;
  const duration: number = hold.value;
  const lift: number = rising.value;
  const setDown: number = lower.value;
  if (lift + setDown >= duration)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "lift",
      value: lift,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: Math.max(0, duration - setDown),
        unit: "s",
        open: "maximum",
      },
      reason: `the lift (${lift} s) and the set-down (${setDown} s) leave nothing of the carry's ${duration} s to hold`,
      fix: "shorten the lift or the set-down, or lengthen the carry",
    }]);
  return AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "lift", length: lift, fixed: true },
      { name: "held", length: duration - lift - setDown, fixed: true },
      { name: "setDown", length: setDown, fixed: true },
    ],
  });
}
