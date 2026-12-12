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
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { readHumanActionPlan } from "../action-preparation/readHumanActionPlan";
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
  const placed: ReturnType<typeof readHumanActionPlan> = withContactWarnings(
    readHumanActionPlan(planned.value, context), planned,
  );
  if (!placed.success) return { ...placed, value: null };
  const motion: typeof placed.value = placed.value;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<string>, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "setDown", length: motion.end, fixed: true, event: false },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, placed);
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const value: Pick<IAutoMovieMotionHumanAuthoring.IPrepare, "phases" | "base"> = {
    phases: { ...phases, events: (): IAutoMovieMotionEvent[] => [] },
    base: prepareHumanPlan(motion),
  };
  return withContactWarnings({ ...clock, value }, placed);
}
