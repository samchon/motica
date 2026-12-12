import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionManner,
  IAutoMovieResult,
} from "@automovie/interface";

import { MOTION_MANNER_NEUTRAL } from "./MOTION_MANNER_NEUTRAL";
import { resolveMotionManner } from "./resolveMotionManner";

/** Read the seeded manner and the action's moving time scale. */
export function readMotionManner(
  context: Pick<IAutoMovieMotionHumanActionContext, "skill" | "random" | "tempo">,
  manner: IAutoMovieMotionManner | undefined,
): IAutoMovieResult<IAutoMovieMotionManner.IModifiers, IAutoMovieMotionError, null> {
  const own: ReturnType<typeof resolveMotionManner> =
    manner === undefined
      ? { success: true, value: MOTION_MANNER_NEUTRAL }
      : resolveMotionManner(manner, context.random("manner"), context.skill.axes);
  if (!own.success) return own;
  const scale: number = context.tempo ?? 1;
  return scale === 1 ? own : { ...own, value: { ...own.value, tempo: own.value.tempo * scale } };
}
