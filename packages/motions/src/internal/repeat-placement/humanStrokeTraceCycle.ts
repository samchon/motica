import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanRepeatTrace,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTracePathLength } from "../trace-timing/humanTracePathLength";
import { humanStrokeTraceLoop } from "./humanStrokeTraceLoop";
import { prepareHumanStrokeTraceTimed } from "./prepareHumanStrokeTraceTimed";

/**
 * How long one cycle of a trace stroke takes at a pace, seconds: the
 * closed path's length over the pace, never less than its time-optimal
 * timing at the hand's rate limits.
 */
export function humanStrokeTraceCycle(
  context: IAutoMovieMotionHumanActionContext,
  stroke: IAutoMovieMotionHumanRepeatTrace,
  speed: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const layout: ReturnType<typeof humanStrokeTraceLoop> = humanStrokeTraceLoop(context, stroke);
  if (!layout.success) return layout;
  const closed: IAutoMovieVector3[] = layout.value;
  return { ...layout, value: Math.max(
    humanTracePathLength(closed) / speed,
    prepareHumanStrokeTraceTimed(context)(closed).timed.end,
  ) };
}
