import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanKick,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import { STRIKING_DISCIPLINE } from "./STRIKING_DISCIPLINE";
import { planKick } from "./kick/planKick";

/**
 * A kick (`IAutoMovieMotionHumanKick`): the round kick's lower shin or the
 * push kick's ball of the foot driven onto the target through a chamber, the
 * knee raised before the hips, and recoiled to the replant
 * (`AutoMovieMotionHumanWeapon.strike`), both gloves at the guard (the
 * kick-guard decision of the kickboxing research).
 *
 * Timing (Gavagan and Sayers 2017): the preparation 0.074 s and the chamber,
 * 14 % of the 1.02 s execution, reach the chamber; the extension, 11 %, the
 * contact; the recoil takes 0.65 s, each read at the performer's skill
 * (`STRIKING_RANGES`). The round kick lands at the leg's default share of its
 * peak speed (`strike.impactSpeed.leg`, 0.55), the push kick at 0.8, as it
 * drives through. A round kick entered before another round kick's chamber
 * redirects it, landing at what is left of that kick's delivery. The round
 * kick's support foot turns outward on its ball with its heel raised through
 * the delivery and returns with the recoil (`AutoMovieMotionHumanFoot.pivot`),
 * by more at elite skill (`kickPivot`, a share of the support hip's outward
 * rotation, and `kickHeel`), and the strike is fitted on the body the pivot
 * carries. A kick at no target
 * extends to a virtual opponent at the leg's range and the target's line
 * (`AutoMovieMotionHumanGuard.opponent`), publishing `extended`; a declared
 * graze or miss passes beside or outside the target, as a punch's does.
 */
export function kick(
  occurrence: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKick.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const context: typeof occurrence = {
    ...occurrence,
    discipline: STRIKING_DISCIPLINE,
  };
  const planned: ReturnType<typeof planKick> = planKick(context);
  return planned.success ? AutoMovieMotionHumanAuthoring.prepareResult(context, planned.value) : planned;
}
