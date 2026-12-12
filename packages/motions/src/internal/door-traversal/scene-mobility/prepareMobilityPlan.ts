import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";
import { placeHumanActionResult } from "../../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";

/** Keep each mobility plan's clock, events and contacts in its prepared body. */
export function prepareMobilityPlan<P extends object>(
  context: IAutoMovieMotionHumanActionContext<P>,
  action: Pick<IAutoMovieMotionHumanActionLaw<P>, "interrupts" | "yields">,
  result: IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  if (result.value === null) return noHumanMotionValue(result);
  const plan: IAutoMovieMotionHumanActionPlan = result.value;
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(result, context);
  if (placed.value === null) return noHumanMotionValue(placed);
  const motion: typeof placed.value = placed.value;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<"travel" | "start" | "end">, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "travel", length: motion.end, fixed: true, event: false },
      ],
    });
  if (!timing.success) return withContactWarnings({
    ...timing, errors: placed.success ? timing.errors : [...placed.errors, ...timing.errors],
  }, placed);
  const phases: IAutoMovieMotionHumanPhases<"travel" | "start" | "end"> = timing.value;
  const yields: IAutoMovieMotionHumanActionLaw<P>["yields"] = plan.yields ?? action.yields;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: { ...phases, events: (): [] => [] },
    base: { ...placed, value: prepareHumanPlan(motion) },
    parts: [],
    interrupts: action.interrupts,
    ...(yields === undefined ? {} : { yields }),
    ...(!placed.success || plan.contact === undefined ? {} : { decisive: plan.contact }),
  }), timing);
}
