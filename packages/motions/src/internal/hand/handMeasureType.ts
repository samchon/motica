import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieResult,
} from "@automovie/interface";

import { typeTextTiming } from "../device-touch/typeTextTiming";

/**
 * Read how long typing a text takes for this performer: each keystroke's
 * second since the typing starts, from the performer's skill.
 */
export function handMeasureType(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IMeasureType,
): IAutoMovieResult<IAutoMovieMotionHumanHand.ITypeMeasure, IAutoMovieMotionError, null> {
  const timing: ReturnType<typeof typeTextTiming> = typeTextTiming(
    { ...context, params: { keyboard: "", ...props } },
    [...props.text].length,
  );
  if (!timing.success) return timing;
  const { times, duration }: typeof timing.value = timing.value;
  return { ...timing, value: { times, duration } };
}
