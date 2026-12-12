import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieResult,
} from "@automovie/interface";

import { slideSeconds } from "../foot-support/shift/slideSeconds";
import { travel as shiftTravel } from "../foot-support/shift/travel";
import { UNWEIGHT as SHIFT_UNWEIGHT } from "../foot-support/shift/UNWEIGHT";

/**
 * Read how long a seated scoot's slide takes and where its seat events fall.
 */
export function baseMeasureScoot(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IMeasureScoot,
): IAutoMovieResult<IAutoMovieMotionHumanBase.IScootMeasure, IAutoMovieMotionError, null> {
  const admitted: ReturnType<typeof shiftTravel> = shiftTravel(context.body.measure.thigh, props.by);
  if (!admitted.success) return admitted;
  return { success: true, value: {
    slide: slideSeconds(admitted.value),
    seatOff: SHIFT_UNWEIGHT,
    seatContact: 1 - SHIFT_UNWEIGHT,
  } };
}
