import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPlaceOverHead,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_TIMING_PAUSES } from "../../authored-motion-timing/HUMAN_TIMING_PAUSES";
import { humanTimingTransport } from "../../partner-contact/humanTimingTransport";
import type { IHumanOverHeadMeasure } from "./IHumanOverHeadMeasure";
import { prepareHumanNeckLoopCourse as course } from "./prepareHumanNeckLoopCourse";

/** Measure the prepared passage on the same displayed entry and recipient. */
export function measureHumanReachNeckLoop(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanPlaceOverHead.IMeasure,
): IAutoMovieResult<IHumanOverHeadMeasure, IAutoMovieMotionError, null> {
  const measured = course(context, props);
  if (!measured.success) return measured;
  const { path, lowering } = measured.value;
  const lifted: number = humanTimingTransport(path.lengths[0]!);
  const placed: number = lifted + humanTimingTransport(lowering);
  return { ...measured, value: { lifted, placed, release: placed + HUMAN_TIMING_PAUSES.brief } };
}
