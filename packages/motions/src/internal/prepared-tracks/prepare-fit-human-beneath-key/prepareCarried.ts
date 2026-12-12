import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedInput,
} from "@automovie/interface";

import { prepareExternalHumanFrame } from "../../reference-frames/prepareExternalHumanFrame";

/**
 * An input's frame as the evaluator reads it at a second.
 */
export function prepareCarried(
  context: IAutoMovieMotionHumanActionContext,
  { target, delay }: IAutoMovieMotionHumanPreparedInput,
): ReturnType<typeof prepareExternalHumanFrame>["at"] {
  const late: number = delay ?? 0;
  const frame: ReturnType<typeof prepareExternalHumanFrame>["at"] =
    prepareExternalHumanFrame(context, target).at;
  return (t: number): ReturnType<typeof frame> => frame(t - late);
}
