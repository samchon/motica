import type {
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanManoeuvre,
} from "@automovie/interface";

import { count as humanFormationCount } from "../ensemble/human-formation/count";
import { plan as humanManoeuvrePlan } from "../locomotion/human-manoeuvre/plan";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Plan each member's move from one formation to another.
 */
export function groupManoeuvre(
  ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble,
  props: IAutoMovieMotionHumanManoeuvre,
): IAutoMovieMotionHumanManoeuvre.IResult {
  const count: number = ensemble.members.length;
  for (const axis of ["from", "to"] as const) {
    const slots: number = humanFormationCount(props[axis]);
    if (slots !== count)
      return refuseHumanMotion({
        kind: "parameter",
        axis,
        value: slots,
        feasible: { kind: "range", minimum: count, maximum: count, unit: "slots" },
        reason: "each member needs one slot in both formations",
        fix: "give a slot for each member",
      }, props.time);
  }
  return humanManoeuvrePlan(ensemble, props);
}
