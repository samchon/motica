import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanTrace,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanNumericDefault } from "../reach-placement/readHumanNumericDefault";
import { humanTraceLimits } from "../trace-placement/humanTraceLimits";
import type { IHumanTracePathTimed } from "../trace-timing/IHumanTracePathTimed";
import { humanTracePathLayout } from "../trace-timing/humanTracePathLayout";
import { humanTracePathLength } from "../trace-timing/humanTracePathLength";
import { humanTracePathTime } from "../trace-timing/humanTracePathTime";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * How many seconds a path takes, for sizing the phase {@link along} or a
 * `trace` stage runs over: its length over the tracing speed, and never less
 * than its time-optimal timing at the hand's rate limits, so a window this
 * long is never refused.
 */
export function traceLength(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanTrace.ILength,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (props.speed <= 0)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "speed",
      value: props.speed,
      reason: `a path is traced at a positive pace, and this one is ${props.speed} m/s`,
      fix: "give the pace in metres per second",
    }, context.offset);
  const layout: ReturnType<typeof humanTracePathLayout> = humanTracePathLayout(
    context,
    props.path,
    props.frame,
  );
  if (!layout.success) return layout;
  const points: IAutoMovieVector3[] = layout.value;
  const timed: IHumanTracePathTimed = humanTracePathTime(
    points,
    humanTraceLimits(context).limit,
    readHumanNumericDefault(context, "contact.touch").value,
  );
  return { success: true, value: Math.max(humanTracePathLength(points) / props.speed, timed.end) };
}
