import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanTrace,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTracePathLayout } from "../trace-timing/humanTracePathLayout";

/**
 * Where a path starts, as a frame target: the target an approach goal takes
 * before a `trace` stage, and the place an aimed approach's time is read to
 * (`AutoMovieMotionHumanReach.measure`).
 */
export function traceStart(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanTrace.IStart,
): IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> {
  const layout: ReturnType<typeof humanTracePathLayout> = humanTracePathLayout(context, props.path, props.frame);
  if (!layout.success) return layout;
  const first: IAutoMovieVector3 = layout.value[0]!;
  return { success: true, value: {
    type: "offset",
    of: props.frame,
    transform: {
      position: first,
      rotation: AutoMovieEngineQuaternion.identity(),
    },
  } };
}
