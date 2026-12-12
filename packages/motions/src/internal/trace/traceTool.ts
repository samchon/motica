import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorHeld,
  IAutoMovieMotionHumanTrace,
  IAutoMovieMotionHumanTracePolyline,
} from "@automovie/interface";

import { prepareHumanToolTrace } from "../trace-placement/prepareHumanToolTrace";

/**
 * Trace a held tool's point along a polyline at a specified pace.
 */
export function traceTool<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<
    IAutoMovieMotionHumanTrace.IAlong<Instant>,
    "phases" | "start" | "frame" | "elbow"
  > & {
    effector: IAutoMovieMotionHumanEffectorHeld;
    path: IAutoMovieMotionHumanTracePolyline;
    speed: number;
  },
): ReturnType<typeof prepareHumanToolTrace> {
  return prepareHumanToolTrace(context, {
    effector: props.effector,
    path: props.path,
    frame: props.frame,
    start: props.phases.time(props.start),
    clock: { type: "pace", speed: props.speed, limit: props.phases.end },
    ...(props.elbow === undefined ? {} : { elbow: props.elbow }),
    command: "AutoMovieMotionHumanTrace.tool",
  });
}
