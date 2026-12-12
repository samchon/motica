import { AutoMovieEngineMotionFrame } from "@automovie/engine";
import type { HumanFrameAtResult } from "./HumanFrameAtResult";
import type { HumanPostureAt } from "./HumanPostureAt";
import type { IEntityBinding } from "./IEntityBinding";
import type { IEntityReader } from "./IEntityReader";

/** Bind the fixed target once or use its shape to read the current values. */
export function prepareFrameTargetTransform(
  scope: IEntityBinding["scope"],
  read: IEntityReader,
): HumanFrameAtResult {
  const transform: ReturnType<typeof AutoMovieEngineMotionFrame.prepareTransform<HumanPostureAt>> =
    AutoMovieEngineMotionFrame.prepareTransform(scope, read.shape);
  if (read.fixed !== undefined) {
    const bound: ReturnType<typeof transform> = transform(read.fixed);
    return (film, input): ReturnType<HumanFrameAtResult> => ({ success: true, value: bound(film, input) });
  }
  return (film, input): ReturnType<HumanFrameAtResult> => {
    const target: ReturnType<IEntityReader["at"]> = read.at(film, input);
    if (!target.success) return target;
    return { ...target, value: transform(target.value)(film, input) };
  };
}
