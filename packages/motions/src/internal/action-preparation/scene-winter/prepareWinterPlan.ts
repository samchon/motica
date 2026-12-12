import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanActionPlan,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import type { IHumanPlan } from "../IHumanPlan";
import { readHumanActionPlan } from "../readHumanActionPlan";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";
import { prepareHumanPlan } from "../prepareHumanPlan";

/** Prepare a winter travel plan as a one-phase action, with an optional event. */
export function prepareWinterPlan(
  context: IAutoMovieMotionHumanActionContext,
  law: Pick<IAutoMovieMotionHumanActionLaw, "interrupts" | "yields">,
  plan: IAutoMovieMotionHumanActionPlan,
  event?: { name: string; time: number },
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const placed: ReturnType<typeof readHumanActionPlan> = readHumanActionPlan(plan, context);
  if (placed.value === null) return noHumanMotionValue(placed);
  const motion: IHumanPlan = placed.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"travel">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "travel", length: motion.end, fixed: true, event: false }],
    });
  if (!clock.success) return withContactWarnings({
    ...clock, errors: placed.success ? clock.errors : [...placed.errors, ...clock.errors],
  }, placed);
  const yields: IAutoMovieMotionHumanActionPlan["yields"] = plan.yields ?? law.yields;
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: { ...clock.value, events: (): [] => [] },
    base: {
      ...placed,
      warnings: [...(placed.warnings ?? []), ...(clock.warnings ?? [])],
      value: prepareHumanPlan(
        !placed.success || event === undefined
          ? motion
          : {
              ...motion,
              events: [...motion.events, { name: event.name, time: event.time }],
            },
      ),
    },
    parts: [],
    interrupts: law.interrupts,
    ...(!placed.success || plan.contact === undefined ? {} : { decisive: plan.contact }),
    ...(yields === undefined ? {} : { yields }),
  });
}
