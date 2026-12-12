import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanRepeatTrace,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTracePathLayout } from "../trace-timing/humanTracePathLayout";

/**
 * A trace stroke's path in its frame, closed: its first point repeated at its
 * end unless the path already returns there (a circle does).
 */
export function humanStrokeTraceLoop(
  context: IAutoMovieMotionHumanActionContext,
  stroke: IAutoMovieMotionHumanRepeatTrace,
): IAutoMovieResult<IAutoMovieVector3[], IAutoMovieMotionError, null> {
  const layout: ReturnType<typeof humanTracePathLayout> = humanTracePathLayout(
    context,
    stroke.path,
    stroke.frame,
  );
  if (!layout.success) return layout;
  const laid: IAutoMovieVector3[] = layout.value;
  const closed: IAutoMovieVector3[] = AutoMovieEngineVector3.distance(laid.at(-1)!, laid[0]!) === 0
    ? laid
    : [...laid, { ...laid[0]! }];
  return { ...layout, value: closed };
}
