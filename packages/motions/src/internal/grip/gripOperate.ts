import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanOperate,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_CHANNEL_ORDER } from "../action-channels/HUMAN_CHANNEL_ORDER";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { prepareOperatePlan } from "../arm-targeting/operate/plan";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Prepares a complete reach, operation and release with one operating hand.
 */
export function prepareGripOperate(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanOperate.IParams,
): IAutoMovieResult<IAutoMovieMotionHumanGrip.IOperation, IAutoMovieMotionError, IAutoMovieMotionHumanGrip.IOperation | null> {
  const planned: ReturnType<typeof prepareOperatePlan> = prepareOperatePlan({
    ...context,
    params: props,
  });
  if (planned.value === null) return noHumanMotionValue(planned);
  const action: IAutoMovieMotionHumanActionPlan = planned.value;
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned, context);
  if (placed.value === null) return noHumanMotionValue(placed);
  const motion: typeof placed.value = placed.value;
  const channels: IAutoMovieMotionHumanActionPlan["channels"] =
    action.channels;
  const value: IAutoMovieMotionHumanGrip.IOperation = {
    ...prepareHumanPlan(
      motion,
      context.carrier === undefined || channels === undefined
        ? undefined
        : {
            name: "operate",
            channels: HUMAN_CHANNEL_ORDER.filter(
              (channel) => channels.includes(channel),
            ),
            start: 0,
            end: motion.end,
          },
    ),
    end: motion.end,
    ...(placed.success && action.contact !== undefined ? { decisive: action.contact } : {}),
  };
  return { ...placed, value };
}
