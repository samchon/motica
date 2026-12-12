import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanAuthoring,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { planHumanAction } from "../action-preparation/planHumanAction";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";

/**
 * Lower a put-down plan to the placement's phases and base, the working arm
 * and hand riding a carrier the performer rides.
 */
export function custodyPutDownPlan(
  context: IAutoMovieMotionHumanActionContext,
  action: IAutoMovieMotionHumanActionPlan,
  side: AutoMovieHumanSide,
): IAutoMovieResult<IAutoMovieMotionHumanAuthoring.IPrepare, IAutoMovieMotionError, null> {
  const motion: ReturnType<typeof planHumanAction> = planHumanAction(action, context);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"placement">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "placement", length: motion.end, fixed: true, event: false },
      ],
    });
  if (!clock.success) return clock;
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
  return { ...clock, value };
}
