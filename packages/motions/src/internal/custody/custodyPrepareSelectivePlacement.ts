import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { planHumanAction } from "../action-preparation/planHumanAction";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { planSelectiveSetDown } from "../prehension/planSelectiveSetDown";

/**
 * Prepare a selected item's placement while the same hand retains a second item.
 */
export function custodyPrepareSelectivePlacement(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.ISelectivePlacement,
): IAutoMovieResult<Pick<IAutoMovieMotionHumanAuthoring.IPrepare, "phases" | "base">, IAutoMovieMotionError, null> {
  const planned: ReturnType<typeof planSelectiveSetDown> = planSelectiveSetDown(context, props);
  if (!planned.success) return planned;
  const motion: ReturnType<typeof planHumanAction> = planHumanAction(
    planned.value,
    context,
  );
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<string>, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "setDown", length: motion.end, fixed: true, event: false },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, planned);
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const value: Pick<IAutoMovieMotionHumanAuthoring.IPrepare, "phases" | "base"> = {
    phases: { ...phases, events: (): IAutoMovieMotionEvent[] => [] },
    base: prepareHumanPlan(motion),
  };
  return withContactWarnings({ ...clock, value }, planned);
}
