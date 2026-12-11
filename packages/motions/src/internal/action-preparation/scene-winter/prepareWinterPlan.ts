import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanActionPlan,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import type { IHumanPlan } from "../IHumanPlan";
import { planHumanAction } from "../planHumanAction";
import { prepareHumanPlan } from "../prepareHumanPlan";

/** Prepare a winter travel plan as a one-phase action, with an optional event. */
export function prepareWinterPlan(
  context: IAutoMovieMotionHumanActionContext,
  law: Pick<IAutoMovieMotionHumanActionLaw, "interrupts" | "yields">,
  plan: IAutoMovieMotionHumanActionPlan,
  event?: { name: string; time: number },
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const motion: IHumanPlan = planHumanAction(plan, context);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"travel">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "travel", length: motion.end, fixed: true, event: false }],
    });
  if (!clock.success) return clock;
  const yields: IAutoMovieMotionHumanActionPlan["yields"] = plan.yields ?? law.yields;
  const result: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: { ...clock.value, events: (): [] => [] },
      base: prepareHumanPlan(
        event === undefined
          ? motion
          : {
              ...motion,
              events: [...motion.events, { name: event.name, time: event.time }],
            },
      ),
      parts: [],
      interrupts: law.interrupts,
      ...(plan.contact === undefined ? {} : { decisive: plan.contact }),
      ...(yields === undefined ? {} : { yields }),
    });
  return clock.warnings === undefined
    ? result
    : { ...result, warnings: [...clock.warnings, ...(result.warnings ?? [])] };
}
