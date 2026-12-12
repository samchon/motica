import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { joinHumanParts } from "../part-composition/joinHumanParts";
import { reachPrepareArm } from "./reachPrepareArm";

/**
 * An arm moved through its stages as one trajectory: goals reached and held,
 * strokes repeated, paths traced, then back to rest at `back`, or left at the
 * last stage when `back` is absent (a lift, a take).
 */
export function reachArm<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IArm<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const prepared: ReturnType<typeof reachPrepareArm> = reachPrepareArm(context, props);
  if (!prepared.success) return prepared;
  const { base, part }: IAutoMovieMotionHumanReach.IPreparedArm = prepared.value;
  return { ...prepared, value: joinHumanParts([...base, part]) };
}
