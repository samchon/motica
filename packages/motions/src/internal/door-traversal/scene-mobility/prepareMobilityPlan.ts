import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type { IAutoMovieResult, IAutoMovieMotionError } from "@automovie/interface";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,

} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";
import { planHumanAction } from "../../action-preparation/planHumanAction";
import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";

/** Keep each mobility plan's clock, events and contacts in its prepared body. */
export function prepareMobilityPlan<P extends object>(
  context: IAutoMovieMotionHumanActionContext<P>,
  action: Pick<IAutoMovieMotionHumanActionLaw<P>, "interrupts" | "yields">,
  result: IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  if (result.value === null) return noHumanMotionValue(result);
  const plan: IAutoMovieMotionHumanActionPlan = result.value;
  const motion: ReturnType<typeof planHumanAction> = planHumanAction(
    plan,
    context,
  );
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<"travel" | "start" | "end">, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "travel", length: motion.end, fixed: true, event: false },
      ],
    });
  if (!timing.success) return withContactWarnings({
    ...timing, errors: result.success ? timing.errors : [...result.errors, ...timing.errors],
  }, result);
  const phases: IAutoMovieMotionHumanPhases<"travel" | "start" | "end"> = timing.value;
  const yields: IAutoMovieMotionHumanActionLaw<P>["yields"] = plan.yields ?? action.yields;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: { ...phases, events: (): [] => [] },
    base: { ...result, value: prepareHumanPlan(motion) },
    parts: [],
    interrupts: action.interrupts,
    ...(yields === undefined ? {} : { yields }),
    ...(!result.success || plan.contact === undefined ? {} : { decisive: plan.contact }),
  }), timing);
}
