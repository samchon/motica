import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
} from "@automovie/interface";

import type { IHumanFrameReader } from "./IHumanFrameReader";
import { prepareExternalHumanFrame } from "./prepareExternalHumanFrame";

/** Prepare a reference-frame read, preserving a fixed world's authored transform. */
export function prepareReferenceFrameAt(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanFrame.IAt, "target" | "delay">,
): IHumanFrameReader["at"] {
  const target: IAutoMovieMotionFrameTarget = props.target;
  if (target.type === "world")
    return (): ReturnType<IHumanFrameReader["at"]> => ({ success: true, value: target.transform });
  return prepareExternalHumanFrame(context, target, props.delay).at;
}
