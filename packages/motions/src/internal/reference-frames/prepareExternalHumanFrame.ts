import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IHumanFrameReader } from "./IHumanFrameReader";
import { isHumanWorldFrameTree as isWorldTree } from "./isHumanWorldFrameTree";
import { prepareFirstHumanBinding } from "./prepareFirstHumanBinding";
import { prepareHumanFrame } from "./prepareHumanFrame";

/**
 * A frame read without the action's evolving posture. Named providers are
 * first bound at a requested second, and stay bound for this reader.
 */
export function prepareExternalHumanFrame(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
  delay?: number,
): IHumanFrameReader {
  const read: () => IHumanFrameReader = prepareFirstHumanBinding(
    (): IHumanFrameReader => prepareHumanFrame(context, target, delay)(),
  );
  if (isWorldTree(target)) return read();
  return {
    pose: (t: number): IAutoMovieRigidTransform => read().pose(t),
    at: (t: number): ReturnType<IHumanFrameReader["at"]> =>
      read().at(t),
    sample: (t: number): ReturnType<IHumanFrameReader["sample"]> => read().sample(t),
  };
}
