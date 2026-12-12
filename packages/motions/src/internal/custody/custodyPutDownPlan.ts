import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanAuthoring,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { readHumanActionPlan } from "../action-preparation/readHumanActionPlan";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Lower a put-down plan to the placement's phases and base, the working arm
 * and hand riding a carrier the performer rides.
 */
export function custodyPutDownPlan(
  context: IAutoMovieMotionHumanActionContext,
  action: IAutoMovieMotionHumanActionPlan,
  side: AutoMovieHumanSide,
): IAutoMovieResult<IAutoMovieMotionHumanAuthoring.IPrepare, IAutoMovieMotionError, null> {
  const placed: ReturnType<typeof readHumanActionPlan> = readHumanActionPlan(action, context);
  if (!placed.success) return { ...placed, value: null };
  const motion: typeof placed.value = placed.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"placement">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "placement", length: motion.end, fixed: true, event: false },
      ],
    });
  if (!clock.success) return withContactWarnings(clock, placed);
  const value: IAutoMovieMotionHumanAuthoring.IPrepare = {
    phases: clock.value,
    base: prepareHumanPlan(
      motion,
      context.carrier === undefined
        ? undefined
        : {
            name: "placement",
            channels: [`${side}Arm`, `${side}Hand`],
            start: 0,
            end: motion.end,
          },
    ),
    parts: [],
    decisive: "placed",
  };
  return withContactWarnings({ ...clock, value }, placed);
}
