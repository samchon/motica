import { QUADRUPED_LEADED_GAITS } from "./QUADRUPED_LEADED_GAITS";
import type { IQuadrupedStridePlanEvent } from "./IQuadrupedStridePlanEvent";
import type { IQuadrupedStridePlanPlan } from "./IQuadrupedStridePlanPlan";
import type { IQuadrupedStridePlanStride } from "./IQuadrupedStridePlanStride";
import { QUADRUPED_STRIDE_PLAN_LIMBS } from "./QUADRUPED_STRIDE_PLAN_LIMBS";

/**
 * The ride's stride events: every hoof landing, `<limb>On`, and each change
 * of gait or lead, `gait:<from>-<to>` and `lead:<from>-<to>`, at the left
 * fore's landing that starts the stride where it takes effect, which a shift
 * at a change (`gaitChangeShift`) may move off the stride's integer phase.
 * @param plan The built stride plan.
 * @param standing Whether the ride departs from standing, so the hooves'
 * phase-zero landings are the neutral stance and not events.
 * @param slide Film second hind landings stop being events because an arena
 * slide holds the hinds down; Infinity without one.
 * @returns The events in limb then stride order.
 */
export function eventsQuadrupedStridePlan(
  plan: IQuadrupedStridePlanPlan,
  standing: boolean,
  slide: number,
): IQuadrupedStridePlanEvent[] {
  const result: IQuadrupedStridePlanEvent[] = [];
  for (const limb of QUADRUPED_STRIDE_PLAN_LIMBS)
    for (let m: number = 0; plan.landing(limb, m) <= plan.total; m++) {
      const phase: number = plan.landing(limb, m);
      if (phase === 0 && standing) continue;
      const seconds: number = plan.secondsAt(phase);
      if (!limb.endsWith("Hind") || seconds < slide)
        result.push({ time: seconds, label: `${limb}On` });
    }
  for (let n: number = 1; n <= plan.total; n++) {
    const was: IQuadrupedStridePlanStride = plan.strideOf(n);
    const will: IQuadrupedStridePlanStride = plan.strideOf(n + 1);
    if (was.gait !== will.gait)
      result.push({
        time: plan.secondsAt(plan.landing("leftFore", n)),
        label: `gait:${was.gait}-${will.gait}`,
      });
    else if (
      was.lead !== will.lead &&
      QUADRUPED_LEADED_GAITS.includes(will.gait)
    )
      result.push({
        time: plan.secondsAt(plan.landing("leftFore", n)),
        label: `lead:${was.lead}-${will.lead}`,
      });
  }
  return result;
}
