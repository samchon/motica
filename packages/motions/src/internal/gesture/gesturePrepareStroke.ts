import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGesture,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import type { IStroke as IHumanGestureStrokeStroke } from "../human-gesture/human-gesture-stroke/IStroke";
import { prepareStroke as humanGestureStrokePrepareStroke } from "../human-gesture/human-gesture-stroke/prepareStroke";

/**
 * Measure a gesture's transport and stroke before binding its motion clock,
 * then bind it over the parts beneath it, if any.
 */
export function gesturePrepareStroke(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGesture.IParams,
): IAutoMovieResult<IAutoMovieMotionHumanGesture.IPreparedStroke, IAutoMovieMotionError, null> {
  const prepared: ReturnType<typeof humanGestureStrokePrepareStroke> = humanGestureStrokePrepareStroke({
    ...context,
    params: props,
  });
  if (!prepared.success) return prepared;
  const stroke: IHumanGestureStrokeStroke = prepared.value;
  const value: IAutoMovieMotionHumanGesture.IPreparedStroke = {
    phases: stroke.natural,
    bind(
      phases: IAutoMovieMotionHumanPhases<IAutoMovieMotionHumanGesture.Instant>,
      beneath?: readonly IAutoMovieMotionHumanPreparedPart[],
    ): ReturnType<IAutoMovieMotionHumanGesture.IPreparedStroke["bind"]> {
      const bound: ReturnType<typeof stroke.bind> = stroke.bind(phases, beneath);
      if (!bound.success) return bound;
      const plan: typeof bound.value = bound.value;
      if ("part" in plan) return { ...bound, value: plan };
      return { ...bound, value: {
        part: prepareHumanPlan(
          plan,
          plan.channels === undefined
            ? undefined
            : {
                name: "gesture",
                channels: plan.channels,
                start: 0,
                end: plan.end,
              },
        ),
        ...(plan.balanceWindow === undefined
          ? {}
          : { balanceWindow: plan.balanceWindow }),
      } };
    },
  };
  return { ...prepared, value };
}
